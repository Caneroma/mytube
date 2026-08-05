import { Server } from 'socket.io';

export function setupSocketIO(server) {
  const io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  // Track room participants in memory: { [roomId]: { [socketId]: userData } }
  const roomState = {};

  io.on('connection', (socket) => {
    console.log(`[Socket.io] Client connected: ${socket.id}`);

    // Join Watch Party Room
    socket.on('join-room', ({ roomId, user }) => {
      if (!roomId) return;

      socket.join(roomId);
      socket.roomId = roomId;

      if (!roomState[roomId]) {
        roomState[roomId] = {};
      }

      const userData = {
        id: user?.uid || user?.id || socket.id,
        socketId: socket.id,
        name: user?.name || user?.displayName || user?.email?.split('@')[0] || `Guest-${socket.id.substring(0, 4)}`,
        avatarUrl: user?.avatar_url || user?.photoURL || '',
        isMuted: user?.isMuted !== undefined ? user.isMuted : true,
        isVideoOff: user?.isVideoOff !== undefined ? user.isVideoOff : true,
        isScreenSharing: false,

        handRaised: false,
        joinedAt: new Date().toISOString(),
      };

      roomState[roomId][socket.id] = userData;
      socket.userData = userData;

      // Broadcast updated participant list to everyone in the room
      const participants = Object.values(roomState[roomId]);
      io.to(roomId).emit('room-participants', participants);
      console.log(`[Socket.io] User ${userData.name} (${socket.id}) joined room ${roomId}. Total: ${participants.length}`);
    });

    // WebRTC Signal Relay
    socket.on('webrtc-signal', ({ targetId, signalType, data }) => {
      const roomId = socket.roomId;
      if (!roomId) return;

      // Find socketId matching target user id or send to specific socket
      const roomUsers = roomState[roomId] || {};
      let targetSocketId = targetId;

      // If targetId is a user UUID/UID rather than a socket.id, find matching socket
      if (!io.sockets.sockets.has(targetId)) {
        const found = Object.values(roomUsers).find((u) => u.id === targetId || u.socketId === targetId);
        if (found) targetSocketId = found.socketId;
      }

      if (targetSocketId && io.sockets.sockets.has(targetSocketId)) {
        io.to(targetSocketId).emit('webrtc-signal', {
          senderId: socket.userData?.id || socket.id,
          senderSocketId: socket.id,
          targetId,
          signalType,
          data,
        });
      } else {
        // Fallback: broadcast to room except sender
        socket.to(roomId).emit('webrtc-signal', {
          senderId: socket.userData?.id || socket.id,
          senderSocketId: socket.id,
          targetId,
          signalType,
          data,
        });
      }
    });

    // Video Playback Sync (Host -> Guests)
    socket.on('video-sync', (payload) => {
      if (socket.roomId) {
        socket.to(socket.roomId).emit('video-sync', payload);
      }
    });

    // Video Change Event (Host -> All Room Participants)
    socket.on('video-change', (payload) => {
      if (socket.roomId) {
        io.to(socket.roomId).emit('video-change', payload);
      }
    });

    // Chat Messages
    socket.on('chat-message', (payload) => {
      if (socket.roomId) {
        io.to(socket.roomId).emit('chat-message', payload);
      }
    });

    // Floating Reactions
    socket.on('floating-reaction', (payload) => {
      if (socket.roomId) {
        io.to(socket.roomId).emit('floating-reaction', payload);
      }
    });

    // User Status Update (Mute / Camera / Hand Raise)
    socket.on('user-status-update', (statusUpdates) => {
      const roomId = socket.roomId;
      if (roomId && roomState[roomId] && roomState[roomId][socket.id]) {
        roomState[roomId][socket.id] = {
          ...roomState[roomId][socket.id],
          ...statusUpdates,
        };
        const participants = Object.values(roomState[roomId]);
        io.to(roomId).emit('room-participants', participants);
      }
    });

    // Disconnect
    socket.on('disconnect', () => {
      const roomId = socket.roomId;
      if (roomId && roomState[roomId]) {
        delete roomState[roomId][socket.id];
        const remaining = Object.values(roomState[roomId]);
        if (remaining.length === 0) {
          delete roomState[roomId];
        } else {
          io.to(roomId).emit('room-participants', remaining);
        }
      }
      console.log(`[Socket.io] Client disconnected: ${socket.id}`);
    });
  });

  return io;
}
