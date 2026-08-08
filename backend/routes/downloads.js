import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { requestDownload, getMyDownloads, getQuotaStatus } from '../controllers/downloadController.js';

const router = express.Router();

// Named routes MUST precede dynamic :videoId parameter route
router.get('/quota', authMiddleware, getQuotaStatus);
router.get('/history', authMiddleware, getMyDownloads);
router.post('/:videoId', authMiddleware, requestDownload);

export default router;
