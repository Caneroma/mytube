import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { createOrder, verifyPayment, getMyPlan } from '../controllers/planController.js';

const router = express.Router();

router.post('/create-order', authMiddleware, createOrder);
router.post('/verify-payment', authMiddleware, verifyPayment);
router.get('/my-plan', authMiddleware, getMyPlan);

export default router;
