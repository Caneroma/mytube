import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { supabase } from './supabaseClient';

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
const REACTION_TTL = 5000; // ms before emoji disappears

export function useWatchPartySignaling(roomId, currentUser) {
  const [participants, setParticipants] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [socketId, setSocketId] = useState(null);

  const socketRef = useRef(null);
  const supabaseChannelRef = useRef(null);
  const socketIdRef = useRef(null); // always-current ref for use inside callbacks

  const onSignalRef = useRef(null);
  const onVideoSyncRef = useRef(null);
  const onVideoChangeRef = useRef(null);

  const registerSignalHandler = useCallback((fn) => { onSignalRef.current = fn; }, []);
  const registerVideoSyncHandler = useCallback((fn) => { onVideoSyncRef.current = fn; }, []);
  const registerVideoChangeHandler = useCallback((fn) => { onVideoChangeRef.current = fn; }, []);

  useEffect(() => {
    if (!roomId) return;

    // ── Socket.io primary engine ──────────────────────────────────────────────
    const socket = io(BACKEND_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setIsSubscribed(true);
      setSocketId(socket.id);
      socketIdRef.current = socket.id;

      socket.emit('join-room', {
        roomId,
        user: {
          uid: currentUser?.uid || currentUser?.id,
          name: currentUser?.name || currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Guest',
          avatar_url: currentUser?.avatar_url || currentUser?.photoURL || '',
          isMuted: true,
          isVideoOff: false,
        },
      });
    });

    socket.on('room-participants', (list) => {
      setParticipants(list || []);
    });

    socket.on('webrtc-signal', (payload) => {
      onSignalRef.current?.(payload);
    });

    socket.on('video-sync', (payload) => {
      onVideoSyncRef.current?.(payload);
    });

    socket.on('video-change', (payload) => {
      onVideoChangeRef.current?.(payload);
    });

    socket.on('chat-message', (payload) => {
      setChatMessages((prev) => [...prev, payload]);
    });

    socket.on('floating-reaction', (payload) => {
      const id = Date.now() + Math.random();
      const entry = { ...payload, id };
      setReactions((prev) => [...prev, entry]);
      // Auto-remove after 5 seconds
      setTimeout(() => {
        setReactions((prev) => prev.filter((r) => r.id !== id));
      }, REACTION_TTL);
    });

    // Function to lazily initialize Supabase Realtime fallback if Socket.io fails
    const initSupabaseFallback = () => {
      if (supabaseChannelRef.current) return;
      const channelName = `watch-party-${roomId}`;
      const userKey = currentUser?.uid || currentUser?.id || `user-${Math.random().toString(36).slice(2, 9)}`;

      console.warn('[Signaling] Socket.io unavailable. Initializing Supabase Realtime fallback channel...');
      const supabaseChannel = supabase.channel(channelName, {
        config: {
          broadcast: { self: true, ack: false },
          presence: { key: userKey },
        },
      });
      supabaseChannelRef.current = supabaseChannel;

      supabaseChannel.on('presence', { event: 'sync' }, () => {
        if (!socket.connected) {
          const state = supabaseChannel.presenceState();
          const activeUsers = Object.values(state).flatMap((arr) => arr);
          setParticipants(activeUsers);
        }
      });

      supabaseChannel.on('broadcast', { event: 'webrtc-signal' }, ({ payload }) => {
        if (!socket.connected) onSignalRef.current?.(payload);
      });

      supabaseChannel.on('broadcast', { event: 'video-sync' }, ({ payload }) => {
        if (!socket.connected) onVideoSyncRef.current?.(payload);
      });

      supabaseChannel.on('broadcast', { event: 'video-change' }, ({ payload }) => {
        if (!socket.connected) onVideoChangeRef.current?.(payload);
      });

      supabaseChannel.on('broadcast', { event: 'chat-message' }, ({ payload }) => {
        if (!socket.connected) setChatMessages((prev) => [...prev, payload]);
      });

      supabaseChannel.on('broadcast', { event: 'floating-reaction' }, ({ payload }) => {
        if (!socket.connected) {
          const id = Date.now() + Math.random();
          const entry = { ...payload, id };
          setReactions((prev) => [...prev, entry]);
          setTimeout(() => {
            setReactions((prev) => prev.filter((r) => r.id !== id));
          }, REACTION_TTL);
        }
      });

      supabaseChannel.subscribe(async (status) => {
        if (status === 'SUBSCRIBED' && !socket.connected) {
          setIsSubscribed(true);
          await supabaseChannel.track({
            id: userKey,
            name: currentUser?.name || currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Guest',
            avatarUrl: currentUser?.avatar_url || currentUser?.photoURL || '',
            isMuted: true,
            isVideoOff: false,
            isScreenSharing: false,
            handRaised: false,
            joinedAt: new Date().toISOString(),
          });
        }
      });
    };

    socket.on('connect_error', () => {
      console.warn('[Signaling] Socket.io connection error');
      initSupabaseFallback();
    });

    socket.on('reconnect_failed', () => {
      console.warn('[Signaling] Socket.io reconnection failed');
      initSupabaseFallback();
    });

    return () => {
      socket.disconnect();
      if (supabaseChannelRef.current) {
        supabaseChannelRef.current.unsubscribe();
      }
      socketRef.current = null;
      supabaseChannelRef.current = null;
      socketIdRef.current = null;
    };
  }, [roomId, currentUser]);

  // ── Unified Signaling Methods ─────────────────────────────────────────────

  const sendSignal = useCallback((targetId, signalType, data) => {
    const payload = {
      senderId: socketIdRef.current || currentUser?.uid || currentUser?.id,
      targetId,
      signalType,
      data,
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('webrtc-signal', payload);
    } else if (supabaseChannelRef.current) {
      supabaseChannelRef.current.send({ type: 'broadcast', event: 'webrtc-signal', payload });
    }
  }, [currentUser]);

  const sendVideoSync = useCallback((action, currentTime, isHost = false) => {
    const payload = {
      senderId: socketIdRef.current || currentUser?.uid,
      senderName: currentUser?.name || currentUser?.displayName || 'Host',
      action,
      currentTime,
      isHost,
      timestamp: Date.now(),
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('video-sync', payload);
    } else if (supabaseChannelRef.current) {
      supabaseChannelRef.current.send({ type: 'broadcast', event: 'video-sync', payload });
    }
  }, [currentUser]);

  const sendVideoChange = useCallback((videoId, videoData) => {
    const payload = {
      senderId: socketIdRef.current || currentUser?.uid,
      senderName: currentUser?.name || currentUser?.displayName || 'Host',
      videoId,
      videoData,
      timestamp: Date.now(),
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('video-change', payload);
    } else if (supabaseChannelRef.current) {
      supabaseChannelRef.current.send({ type: 'broadcast', event: 'video-change', payload });
    }
  }, [currentUser]);

  const sendChatMessage = useCallback((text) => {
    if (!text.trim()) return;
    const msg = {
      id: Date.now() + Math.random(),
      senderId: socketIdRef.current || currentUser?.uid || currentUser?.id || 'guest',
      senderName: currentUser?.name || currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Guest',
      avatarUrl: currentUser?.avatar_url || currentUser?.photoURL || '',
      text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('chat-message', msg);
    } else if (supabaseChannelRef.current) {
      supabaseChannelRef.current.send({ type: 'broadcast', event: 'chat-message', payload: msg });
      setChatMessages((prev) => [...prev, msg]);
    }
  }, [currentUser]);

  const sendReaction = useCallback((emoji) => {
    const payload = {
      senderId: socketIdRef.current || currentUser?.uid || currentUser?.id,
      senderName: currentUser?.name || currentUser?.displayName || 'Participant',
      emoji,
    };
    if (socketRef.current?.connected) {
      socketRef.current.emit('floating-reaction', payload);
    } else if (supabaseChannelRef.current) {
      supabaseChannelRef.current.send({ type: 'broadcast', event: 'floating-reaction', payload });
      // Also handle locally for Supabase mode
      const id = Date.now() + Math.random();
      const entry = { ...payload, id };
      setReactions((prev) => [...prev, entry]);
      setTimeout(() => setReactions((prev) => prev.filter((r) => r.id !== id)), REACTION_TTL);
    }
  }, [currentUser]);

  const updateUserStatus = useCallback((statusUpdates) => {
    if (socketRef.current?.connected) {
      socketRef.current.emit('user-status-update', statusUpdates);
    } else if (supabaseChannelRef.current) {
      const userKey = currentUser?.uid || currentUser?.id;
      if (!userKey) return;
      const currentTrack = supabaseChannelRef.current.presenceState()?.[userKey]?.[0] || {};
      supabaseChannelRef.current.track({ ...currentTrack, ...statusUpdates });
    }
  }, [currentUser]);

  return {
    participants,
    chatMessages,
    reactions,
    isSubscribed,
    socketId,
    socketIdRef, // expose ref so useWebRTC can read live value
    sendSignal,
    sendVideoSync,
    sendVideoChange,
    sendChatMessage,
    sendReaction,
    updateUserStatus,
    registerSignalHandler,
    registerVideoSyncHandler,
    registerVideoChangeHandler,
  };
}
