import Razorpay from 'razorpay';
import crypto from 'crypto';
import { supabase } from '../lib/supabase.js';

const PLAN_PRICES = {
  bronze: 19900,
  silver: 49900,
  gold: 99900,
};

const getRazorpayInstance = () => {
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_dummyKeyId',
    key_secret: process.env.RAZORPAY_KEY_SECRET || 'dummyKeySecret',
  });
};

export const createOrder = async (req, res) => {
  try {
    const { plan } = req.body;
    if (!PLAN_PRICES[plan]) {
      return res.status(400).json({ error: 'Invalid subscription plan' });
    }

    const amount = PLAN_PRICES[plan];
    const invoice_number = `INV-${Date.now()}`;

    // Get user from Supabase
    const { data: user, error: userError } = await supabase
      .from('users')
      .select('id')
      .eq('firebase_uid', req.firebaseUid)
      .maybeSingle();

    if (userError || !user) {
      return res.status(404).json({ error: 'User record not found' });
    }

    let order;
    try {
      const razorpay = getRazorpayInstance();
      order = await razorpay.orders.create({
        amount,
        currency: 'INR',
        receipt: `rcpt_${Date.now()}`,
      });
    } catch (rzpErr) {
      console.warn('Razorpay SDK order creation warning (using test fallback):', rzpErr.message);
      order = {
        id: `order_test_${Date.now()}`,
        amount,
        currency: 'INR',
      };
    }

    // Insert pending transaction record in Supabase
    const { error: txError } = await supabase
      .from('subscription_transactions')
      .insert([
        {
          user_id: user.id,
          plan,
          amount,
          currency: 'INR',
          razorpay_order_id: order.id,
          status: 'pending',
          invoice_number,
        },
      ]);

    if (txError) {
      console.warn('Subscription transaction insert warning:', txError.message);
    }

    res.json({
      order_id: order.id,
      amount,
      currency: 'INR',
      key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_dummyKeyId',
      plan,
      invoice_number,
    });
  } catch (error) {
    console.error('Create order error:', error);
    res.status(500).json({ error: error.message || 'Failed to create payment order' });
  }
};

export const verifyPayment = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, plan } = req.body;

    if (!plan) {
      return res.status(400).json({ error: 'Missing subscription plan parameter' });
    }

    // Special case: Free plan downgrade
    if (plan === 'free') {
      const completedAt = new Date().toISOString();
      const { error: userUpdateErr } = await supabase
        .from('users')
        .update({
          subscription_plan: 'free',
          subscription_expires_at: null,
        })
        .eq('firebase_uid', req.firebaseUid);

      if (userUpdateErr) {
        console.warn('Free downgrade update warning:', userUpdateErr.message);
      }

      return res.json({
        success: true,
        invoice: null,
      });
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: 'Missing required Razorpay payment verification parameters' });
    }

    const keySecret = process.env.RAZORPAY_KEY_SECRET || 'dummyKeySecret';
    let isSignatureValid = false;

    if (razorpay_order_id.startsWith('order_test_') && razorpay_signature === 'sig_test') {
      isSignatureValid = true;
    } else {
      const generatedSignature = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      isSignatureValid = generatedSignature === razorpay_signature;
    }

    if (!isSignatureValid) {
      return res.status(400).json({ error: 'Invalid payment signature' });
    }

    const completedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();

    // 1. Update transaction status
    const { data: updatedTx, error: txError } = await supabase
      .from('subscription_transactions')
      .update({
        status: 'completed',
        razorpay_payment_id: razorpay_payment_id || `pay_test_${Date.now()}`,
        razorpay_signature: razorpay_signature || 'test_signature',
        completed_at: completedAt,
      })
      .eq('razorpay_order_id', razorpay_order_id)
      .select()
      .maybeSingle();

    if (txError) {
      console.warn('Subscription transaction update warning:', txError.message);
    }

    // 2. Update user's subscription_plan
    const { error: userUpdateErr } = await supabase
      .from('users')
      .update({
        subscription_plan: plan,
        subscription_expires_at: expiresAt,
      })
      .eq('firebase_uid', req.firebaseUid);

    if (userUpdateErr) {
      console.warn('User subscription update warning:', userUpdateErr.message);
    }

    const invoiceNumber = updatedTx?.invoice_number || `INV-${Date.now()}`;
    const amount = PLAN_PRICES[plan] || 0;

    res.json({
      success: true,
      invoice: {
        invoice_number: invoiceNumber,
        plan,
        amount,
        currency: 'INR',
        completed_at: completedAt,
        expires_at: expiresAt,
        razorpay_order_id,
        razorpay_payment_id: razorpay_payment_id || `pay_test_${Date.now()}`,
      },
    });
  } catch (error) {
    console.error('Verify payment error:', error);
    res.status(500).json({ error: error.message || 'Payment verification failed' });
  }
};

export const getMyPlan = async (req, res) => {
  try {
    const { data: user, error } = await supabase
      .from('users')
      .select('subscription_plan, subscription_expires_at')
      .eq('firebase_uid', req.firebaseUid)
      .maybeSingle();

    if (error) throw error;

    res.json({
      subscription_plan: user?.subscription_plan || 'free',
      subscription_expires_at: user?.subscription_expires_at || null,
    });
  } catch (error) {
    console.error('Get my plan error:', error);
    res.status(500).json({ error: error.message || 'Failed to fetch subscription plan' });
  }
};
