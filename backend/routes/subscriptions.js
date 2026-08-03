import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { toggleSubscribe, getSubscriberCount, checkSubscribed, getMySubscribedChannels } from '../controllers/subscriptionController.js';

const router = express.Router();

router.get('/mine', authMiddleware, getMySubscribedChannels);
router.post('/:channelId', authMiddleware, toggleSubscribe);
router.get('/count/:channelId', getSubscriberCount);
router.get('/check/:channelId', authMiddleware, checkSubscribed);

export default router;
