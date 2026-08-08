import React, { useState } from 'react';
import Head from 'next/head';
import Layout from '../components/Layout';
import InvoiceModal from '../components/InvoiceModal';
import { PLANS } from '../lib/subscriptionPlans';
import { useUser } from '../lib/AuthContext';
import axiosInstance from '../lib/axiosInstance';
import { Check, Zap, Shield, Crown, Sparkles } from 'lucide-react';

export default function PricingPage() {
  const { user, updateSubscriptionPlan, openAuthModal } = useUser();
  const [loadingPlan, setLoadingPlan] = useState(null);
  const [invoiceData, setInvoiceData] = useState(null);

  React.useEffect(() => {
    if (!user) {
      openAuthModal();
    }
  }, [user]);

  const currentPlan = user?.subscription_plan || 'free';

  const planFeatures = {
    free: [
      'Standard video streaming',
      '1 Video download per day',
      'Community Watch Parties',
      'Standard support',
    ],
    bronze: [
      'Full HD 1080p streaming',
      '5 Video downloads per day',
      'Watch Party room host controls',
      'Ad-free experience',
    ],
    silver: [
      '4K Ultra HD video playback',
      '15 Video downloads per day',
      'Unlimited Watch Party session recording',
      'Priority customer support',
    ],
    gold: [
      '4K HDR + High Framerate streaming',
      'Unlimited video downloads',
      'Dedicated Watch Party WebRTC servers',
      'VIP Supporter badge on comments',
    ],
  };

  const planIcons = {
    free: <Zap className="w-6 h-6 text-gray-500" />,
    bronze: <Shield className="w-6 h-6 text-amber-600" />,
    silver: <Sparkles className="w-6 h-6 text-slate-400" />,
    gold: <Crown className="w-6 h-6 text-yellow-500" />,
  };

  const PLAN_RANKS = { free: 0, bronze: 1, silver: 2, gold: 3 };

  const handleUpgrade = async (planKey) => {
    if (!user) {
      openAuthModal();
      return;
    }

    // Free tier downgrade short-circuit (avoid ₹0 Razorpay order error)
    if (planKey === 'free') {
      try {
        setLoadingPlan('free');
        const verifyRes = await axiosInstance.post('/api/plans/verify-payment', {
          razorpay_order_id: `free_downgrade_${Date.now()}`,
          razorpay_payment_id: `free_${Date.now()}`,
          razorpay_signature: 'free_downgrade',
          plan: 'free',
        });
        if (verifyRes.data?.success) {
          updateSubscriptionPlan('free');
          alert('Your plan has been updated to Free Tier.');
        }
      } catch (err) {
        console.error('Free downgrade error:', err);
        alert('Failed to process plan downgrade.');
      } finally {
        setLoadingPlan(null);
      }
      return;
    }

    try {
      setLoadingPlan(planKey);
      const res = await axiosInstance.post('/api/plans/create-order', { plan: planKey });
      const { order_id, amount, currency, key_id } = res.data;

      if (typeof window !== 'undefined' && window.Razorpay) {
        const options = {
          key: key_id,
          amount,
          currency,
          name: 'MyTube',
          description: `${PLANS[planKey].label} Plan Upgrade`,
          order_id,
          handler: async (response) => {
            try {
              const verifyRes = await axiosInstance.post('/api/plans/verify-payment', {
                razorpay_order_id: response.razorpay_order_id || order_id,
                razorpay_payment_id: response.razorpay_payment_id || `pay_${Date.now()}`,
                razorpay_signature: response.razorpay_signature,
                plan: planKey,
              });

              if (verifyRes.data?.success) {
                updateSubscriptionPlan(planKey);
                setInvoiceData(verifyRes.data.invoice);
              }
            } catch (err) {
              console.error('Payment verification error:', err);
              alert('Payment verification failed. Please try again.');
            }
          },
          prefill: {
            name: user.name || '',
            email: user.email || '',
            contact: user.phone || '9999999999',
          },
          theme: {
            color: '#dc2626',
          },
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
      }
    } catch (err) {
      console.error('Failed to initiate plan upgrade:', err);
      alert(err.response?.data?.error || 'Failed to process plan upgrade.');
    } finally {
      setLoadingPlan(null);
    }
  };

  return (
    <Layout>
      <Head>
        <title>Subscription Plans - MyTube</title>
      </Head>

      <div className="w-full py-8 px-4">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-[var(--text-primary)] sm:text-4xl">
            Choose the Perfect Plan for You
          </h1>
          <p className="mt-3 text-base text-[var(--text-secondary)]">
            Unlock higher daily download limits, 4K streaming quality, and exclusive Watch Party features.
          </p>
        </div>

        {/* 4-Column Responsive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {Object.keys(PLANS).map((planKey) => {
            const plan = PLANS[planKey];
            const isCurrent = currentPlan === planKey;
            const currentRank = PLAN_RANKS[currentPlan] ?? 0;
            const targetRank = PLAN_RANKS[planKey] ?? 0;
            const isDowngrade = targetRank < currentRank;

            return (
              <div
                key={planKey}
                className={`relative flex flex-col justify-between p-6 bg-[var(--card-bg)] border rounded-3xl transition-all duration-200 ${
                  isCurrent
                    ? 'border-red-600 shadow-xl ring-2 ring-red-600/30'
                    : 'border-[var(--border-color)] hover:shadow-lg'
                }`}
              >
                {isCurrent && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-red-600 text-white text-[11px] font-bold px-3 py-1 rounded-full uppercase tracking-wider shadow">
                    Current Plan
                  </span>
                )}

                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-[var(--bg-secondary)] rounded-2xl">
                      {planIcons[planKey]}
                    </div>
                    <span className="text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider">
                      {plan.downloadLimit === Infinity ? 'Unlimited' : `${plan.downloadLimit}/day`}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold text-[var(--text-primary)] uppercase tracking-wide">
                    {plan.label}
                  </h3>
                  <div className="mt-2 flex items-baseline">
                    <span className="text-3xl font-extrabold text-[var(--text-primary)]">
                      {plan.priceLabel}
                    </span>
                  </div>

                  <ul className="mt-6 space-y-3 text-sm text-[var(--text-primary)] opacity-90">
                    {planFeatures[planKey].map((feat, idx) => (
                      <li key={idx} className="flex items-center gap-2">
                        <Check className="w-4 h-4 text-green-500 shrink-0" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  {isCurrent ? (
                    <button
                      disabled
                      className="w-full bg-[var(--bg-secondary)] text-[var(--text-secondary)] font-medium py-3 rounded-full text-sm border border-[var(--border-color)] cursor-default"
                    >
                      Active Tier
                    </button>
                  ) : (
                    <button
                      onClick={() => handleUpgrade(planKey)}
                      disabled={loadingPlan === planKey}
                      className={`w-full font-semibold py-3 rounded-full text-sm transition-colors shadow-sm disabled:opacity-50 ${
                        isDowngrade
                          ? 'bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] text-[var(--text-primary)] border border-[var(--border-color)]'
                          : 'bg-red-600 hover:bg-red-700 text-white'
                      }`}
                    >
                      {loadingPlan === planKey ? 'Processing...' : isDowngrade ? 'Downgrade' : 'Upgrade Plan'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {invoiceData && (
        <InvoiceModal invoice={invoiceData} onClose={() => setInvoiceData(null)} />
      )}
    </Layout>
  );
}
