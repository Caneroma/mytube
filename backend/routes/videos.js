import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { uploadVideoAndThumbnail } from '../middleware/upload.js';
import { getAllVideos, getVideoById, uploadVideo, getChannelVideos, searchVideos, deleteVideo } from '../controllers/videoController.js';

const router = express.Router();

router.get('/', getAllVideos);
router.get('/search', searchVideos);
router.get('/channel/:userId', getChannelVideos);
router.get('/:id', getVideoById);
router.post('/', authMiddleware, uploadVideoAndThumbnail, uploadVideo);
router.delete('/:id', authMiddleware, deleteVideo);

export default router;
