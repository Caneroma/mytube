import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { addToHistory, getHistory, clearHistory } from '../controllers/historyController.js';

const router = express.Router();

router.delete('/', authMiddleware, clearHistory);
router.post('/:videoId', authMiddleware, addToHistory);
router.get('/user/:userId', authMiddleware, getHistory);

export default router;
