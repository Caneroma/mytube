import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { toggleLike, getLikedVideos, checkLike } from '../controllers/likeController.js';

const router = express.Router();

router.post('/:videoId', authMiddleware, toggleLike);
router.get('/user/:userId', getLikedVideos);
router.get('/check/:videoId', authMiddleware, checkLike);

export default router;
