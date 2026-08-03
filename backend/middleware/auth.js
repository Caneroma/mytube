import { verifyToken } from '../lib/firebase-admin.js';

const authMiddleware = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = await verifyToken(token);
    // Firebase JWT payload uses user_id or sub for the Firebase UID
    req.firebaseUid = decoded.uid || decoded.user_id || decoded.sub;

    if (!req.firebaseUid) {
      return res.status(401).json({ error: 'Invalid token: UID missing' });
    }

    next();
  } catch (error) {
    console.error('authMiddleware verification error:', error.message);
    return res.status(401).json({ error: 'Unauthorized' });
  }
};

export default authMiddleware;
