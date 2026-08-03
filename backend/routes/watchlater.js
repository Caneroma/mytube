import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { toggleWatchLater, getWatchLaterVideos, checkWatchLater } from '../controllers/watchlaterController.js';

const router = express.Router();

router.post('/:videoId', authMiddleware, toggleWatchLater);
router.get('/user/:userId', getWatchLaterVideos);
router.get('/check/:videoId', authMiddleware, checkWatchLater);

export default router;
