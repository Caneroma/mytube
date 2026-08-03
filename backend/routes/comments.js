import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { postComment, getComments, deleteComment, editComment, toggleOwnerHeart } from '../controllers/commentController.js';

const router = express.Router();

router.get('/:videoId', getComments);
router.post('/:videoId', authMiddleware, postComment);
router.post('/heart/:commentId', authMiddleware, toggleOwnerHeart);
router.delete('/:commentId', authMiddleware, deleteComment);
router.put('/:commentId', authMiddleware, editComment);

export default router;
