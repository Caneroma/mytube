import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import http from 'http';
import { fileURLToPath } from 'url';
import { ENV } from './lib/env.js';

import authRoutes from './routes/auth.js';
import videoRoutes from './routes/videos.js';
import likeRoutes from './routes/likes.js';
import watchlaterRoutes from './routes/watchlater.js';
import historyRoutes from './routes/history.js';
import commentRoutes from './routes/comments.js';
import userRoutes from './routes/users.js';
import subscriptionRoutes from './routes/subscriptions.js';
import watchPartyRoutes from './routes/watchParty.js';
import planRoutes from './routes/plans.js';
import downloadRoutes from './routes/downloads.js';
import { setupSocketIO } from './socket.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = ENV.PORT;

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like Postman/server-to-server) or matching localhost/CLIENT_URL
    if (!origin || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:') || (process.env.CLIENT_URL && origin === process.env.CLIENT_URL)) {
      callback(null, true);
    } else {
      callback(null, true);
    }
  },
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve uploaded videos and thumbnails with byte-range headers for video streaming
app.use('/uploads', express.static(path.join(__dirname, 'uploads'), {
  acceptRanges: true,
  setHeaders: (res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
  }
}));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/likes', likeRoutes);
app.use('/api/watchlater', watchlaterRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/users', userRoutes);
app.use('/api/subscriptions', subscriptionRoutes);
app.use('/api/watch-parties', watchPartyRoutes);
app.use('/api/plans', planRoutes);
app.use('/api/downloads', downloadRoutes);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  const status = err.status || err.statusCode || 500;
  res.status(status).json({ error: err.message || 'Internal Server Error' });
});

// Create HTTP server & attach Socket.io
const server = http.createServer(app);
setupSocketIO(server);

server.listen(PORT, () => {
  console.log(`MyTube backend & Socket.io running on http://localhost:${PORT}`);
});

