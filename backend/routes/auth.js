import express from 'express';
import authMiddleware from '../middleware/auth.js';
import { register, getMe, updateChannel, updateThemePreference } from '../controllers/authController.js';

const router = express.Router();

router.post('/register', authMiddleware, register);
router.get('/me', authMiddleware, getMe);
router.put('/me/channel', authMiddleware, updateChannel);
router.put('/me/theme', authMiddleware, updateThemePreference);

export default router;

