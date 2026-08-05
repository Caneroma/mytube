import express from 'express';
import authMiddleware from '../middleware/auth.js';
import {
  createWatchParty,
  getWatchPartyById,
  getWatchPartyByCode,
  updateWatchPartyVideo,
} from '../controllers/watchPartyController.js';

const router = express.Router();

// Allow optional auth for creation if token present, or enforce auth Middleware
router.post('/', authMiddleware, createWatchParty);
router.get('/code/:inviteCode', getWatchPartyByCode);
router.get('/:id', getWatchPartyById);
router.put('/:id/video', updateWatchPartyVideo);

export default router;
