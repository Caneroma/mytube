import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Users, MessageSquare, ChevronRight, Tv, Search, Maximize2, Minimize2, Volume2, VolumeX, Play, Pause } from 'lucide-react';
import ParticipantTile from './ParticipantTile';
import ControlDock from './ControlDock';
import ChatPanel from './ChatPanel';
import ChangeVideoModal from './ChangeVideoModal';
import axiosInstance from '../../lib/axiosInstance';

import { useWatchPartySignaling } from '../../lib/useWatchPartySignaling';
import { useWebRTC } from '../../lib/useWebRTC';
import { useSessionRecorder } from '../../lib/useSessionRecorder';
import { useUser } from '../../lib/AuthContext';

export default function WatchPartyRoom({ sessionData, videoData }) {
  const router = useRouter();
  const { user } = useUser();

  // Keep BOTH video elements always in DOM — swap visibility via CSS
  // This prevents remount/reload of the main video when switching views
  const playerRef         = useRef(null); // main video (movie)
  const focusStreamRef    = useRef(null); // focused participant stream
  const mainCanvasRef     = useRef(null); // main canvas container for custom UI fullscreen

  const [activeDrawer, setActiveDrawer] = useState(null);

  // null = watching main video; string = socketId/userId of peer being watched
  const [focusedStreamPeerId, setFocusedStreamPeerId] = useState(null);  // Persistent & Resizable Drawer Width
  const DRAWER_WIDTH_KEY = 'watch_party_drawer_width';
  const [drawerWidth, setDrawerWidth] = useState(() => {
    if (typeof window === 'undefined') return 360;
    try {
      const saved = localStorage.getItem(DRAWER_WIDTH_KEY);
      return saved ? Math.max(260, Math.min(650, Number(saved))) : 360;
    } catch { return 360; }
  });
  const [isResizing, setIsResizing] = useState(false);
  const isResizingRef = useRef(false);
  const drawerWidthRef = useRef(drawerWidth);
  useEffect(() => { drawerWidthRef.current = drawerWidth; }, [drawerWidth]);

  const handleMouseDownResize = (e) => {
    e.preventDefault();
    isResizingRef.current = true;
    setIsResizing(true);
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    let rafId = null;

    const handleMouseMove = (moveEvent) => {
      if (!isResizingRef.current) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        // Allow width to shrink down to 100px during drag for snap-to-close visual feedback
        const newWidth = Math.max(100, Math.min(680, window.innerWidth - moveEvent.clientX));
        setDrawerWidth(newWidth);
      });
    };

    const handleMouseUp = () => {
      isResizingRef.current = false;
      setIsResizing(false);
      if (rafId) cancelAnimationFrame(rafId);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);

      const finalWidth = drawerWidthRef.current;
      // Auto-close threshold: if dragged narrower than 180px, snap close!
      if (finalWidth < 180) {
        setActiveDrawer(null);
        try {
          const saved = localStorage.getItem(DRAWER_WIDTH_KEY);
          if (!saved || Number(saved) < 220) {
            localStorage.setItem(DRAWER_WIDTH_KEY, 360);
          }
        } catch {}
      } else {
        try {
          localStorage.setItem(DRAWER_WIDTH_KEY, finalWidth);
        } catch {}
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
  };

  // Per-stream persistent volume levels
  const MAIN_VOL_KEY = 'watch_party_main_video_vol';
  const FOCUS_VOL_KEY = 'watch_party_focused_stream_vol';

  const [mainVideoVol, setMainVideoVol] = useState(() => {
    if (typeof window === 'undefined') return 100;
    try {
      const saved = localStorage.getItem(MAIN_VOL_KEY) ?? localStorage.getItem('watch_party_video_volume');
      return saved !== null ? Number(saved) : 100;
    } catch { return 100; }
  });

  const [focusedStreamVol, setFocusedStreamVol] = useState(() => {
    if (typeof window === 'undefined') return 100;
    try {
      const saved = localStorage.getItem(FOCUS_VOL_KEY);
      return saved !== null ? Number(saved) : 100;
    } catch { return 100; }
  });

  // Custom Media Player State
  const [playerCurrentTime, setPlayerCurrentTime] = useState(0);
  const [playerDuration, setPlayerDuration]       = useState(0);
  const [isPlaying, setIsPlaying]                 = useState(false);

  const formatVideoTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const handleTogglePlayPause = () => {
    if (!isHost || !playerRef.current) return;
    if (playerRef.current.paused) {
      playerRef.current.play().catch(console.error);
    } else {
      playerRef.current.pause();
    }
  };

  const handleSeekChange = (newTime) => {
    if (!isHost || !playerRef.current) return;
    playerRef.current.currentTime = newTime;
    setPlayerCurrentTime(newTime);
    handleHostSeek();
  };

  const [hasUnreadMessages, setHasUnreadMessages] = useState(false);
  const previousMessageCountRef = useRef(0);
  const [showOverlays, setShowOverlays] = useState(true);
  const activeDrawerRef = useRef(activeDrawer);
  const mouseTimerRef   = useRef(null);
  const calledPeers     = useRef(new Set());

  useEffect(() => {
    activeDrawerRef.current = activeDrawer;
    if (activeDrawer === 'chat') setHasUnreadMessages(false);
  }, [activeDrawer]);

  const [currentVideoData, setCurrentVideoData] = useState(videoData);
  useEffect(() => { if (videoData) setCurrentVideoData(videoData); }, [videoData]);

  const [isChangeVideoOpen, setIsChangeVideoOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  const hostId = sessionData?.host_id;
  const isHost = !hostId || hostId === (user?.uid || user?.id);

  // ── Signaling ────────────────────────────────────────────────────────────────
  const {
    participants,
    chatMessages,
    reactions,
    socketId,
    socketIdRef,
    sendSignal,
    sendVideoSync,
    sendVideoChange,
    sendChatMessage,
    sendReaction,
    updateUserStatus,
    registerSignalHandler,
    registerVideoSyncHandler,
    registerVideoChangeHandler,
  } = useWatchPartySignaling(sessionData?.id, user);

  // Real-time video change listener for all room participants
  useEffect(() => {
    registerVideoChangeHandler(({ videoData: newVideo }) => {
      if (newVideo) {
        console.log('[WatchParty] Video updated in room:', newVideo.title);
        setCurrentVideoData(newVideo);
        if (playerRef.current) {
          playerRef.current.currentTime = 0;
          playerRef.current.play().catch(() => {});
        }
        setFocusedStreamPeerId(null);
        setToastMessage(`Party video updated to "${newVideo.title}"`);
        setTimeout(() => setToastMessage(null), 4500);
      }
    });
  }, [registerVideoChangeHandler]);

  const handleSelectNewVideo = async (newVideo) => {
    try {
      setCurrentVideoData(newVideo);
      if (playerRef.current) {
        playerRef.current.currentTime = 0;
        playerRef.current.play().catch(() => {});
      }
      sendVideoChange(newVideo.id, newVideo);

      if (sessionData?.id) {
        axiosInstance.put(`/api/watch-parties/${sessionData.id}/video`, { videoId: newVideo.id }).catch(() => {});
      }
      setToastMessage(`Updated party video to "${newVideo.title}"`);
      setTimeout(() => setToastMessage(null), 4500);
    } catch (err) {
      console.warn('[WatchParty] Failed to update party video:', err);
    }
  };

  // ── WebRTC ───────────────────────────────────────────────────────────────────
  const {
    localStream,
    screenStream,
    remoteStreams,
    isMuted,
    isVideoOff,
    isScreenSharing,
    activeSpeakerId,
    toggleMute,
    toggleVideo,
    toggleScreenShare,
    initCallWithPeer,
  } = useWebRTC(sessionData?.id, user, sendSignal, registerSignalHandler, socketIdRef);

  // Initiate call with new participants
  useEffect(() => {
    if (!socketId || !participants.length || !localStream) return;
    participants.forEach((p) => {
      const peerId = p.socketId;
      if (!peerId || peerId === socketId) return;
      if (calledPeers.current.has(peerId)) return;
      calledPeers.current.add(peerId);
      initCallWithPeer(peerId);
    });
  }, [participants, socketId, localStream, initCallWithPeer]);

  // Unread messages
  useEffect(() => {
    if (chatMessages.length > previousMessageCountRef.current) {
      if (activeDrawerRef.current !== 'chat') setHasUnreadMessages(true);
    }
    previousMessageCountRef.current = chatMessages.length;
  }, [chatMessages.length]);

  // Recording
  const { isRecording, recordedTime, toggleRecording } = useSessionRecorder();

  // Mouse inactivity & left screen edge proximity detection
  const [isNearLeftEdge, setIsNearLeftEdge] = useState(false);

  const handleUserActivity = (e) => {
    setShowOverlays(true);
    if (e && typeof e.clientX === 'number') {
      setIsNearLeftEdge(e.clientX <= 140);
    }
    clearTimeout(mouseTimerRef.current);
    mouseTimerRef.current = setTimeout(() => {
      if (!activeDrawerRef.current) setShowOverlays(false);
      setIsNearLeftEdge(false);
    }, 2000);
  };

  useEffect(() => {
    window.addEventListener('mousemove', handleUserActivity);
    window.addEventListener('touchstart', handleUserActivity);
    handleUserActivity();
    return () => {
      window.removeEventListener('mousemove', handleUserActivity);
      window.removeEventListener('touchstart', handleUserActivity);
      clearTimeout(mouseTimerRef.current);
    };
  }, []);

  // Video sync with drift correction & host heartbeat
  useEffect(() => {
    registerVideoSyncHandler(({ action, currentTime }) => {
      const player = playerRef.current;
      if (!player) return;
      if (action === 'play') {
        if (Math.abs(player.currentTime - currentTime) > 0.5) player.currentTime = currentTime;
        player.play().catch(console.error);
      } else if (action === 'pause') {
        if (Math.abs(player.currentTime - currentTime) > 0.5) player.currentTime = currentTime;
        player.pause();
      } else if (action === 'seek') {
        player.currentTime = currentTime;
      } else if (action === 'ping') {
        // Auto-correct guest playback drift if > 1.5s out of sync with host
        if (Math.abs(player.currentTime - currentTime) > 1.5) {
          console.log(`[VideoSync] Correcting playback drift (${player.currentTime.toFixed(1)}s -> ${currentTime.toFixed(1)}s)`);
          player.currentTime = currentTime;
        }
      }
    });
  }, [registerVideoSyncHandler]);

  // Periodic host sync pulse every 5 seconds to keep all guests in tight sync
  useEffect(() => {
    if (!isHost) return;
    const interval = setInterval(() => {
      if (playerRef.current && !playerRef.current.paused) {
        sendVideoSync('ping', playerRef.current.currentTime, true);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [isHost, sendVideoSync]);

  const lastSeekRef = useRef(0);
  const handleHostPlay  = () => { if (isHost && playerRef.current) sendVideoSync('play',  playerRef.current.currentTime, true); };
  const handleHostPause = () => { if (isHost && playerRef.current) sendVideoSync('pause', playerRef.current.currentTime, true); };
  const handleHostSeek  = () => {
    if (isHost && playerRef.current) {
      const now = Date.now();
      if (now - lastSeekRef.current > 300) {
        lastSeekRef.current = now;
        sendVideoSync('seek', playerRef.current.currentTime, true);
      }
    }
  };

  // Sync presence status
  useEffect(() => {
    updateUserStatus({ isMuted, isVideoOff, isScreenSharing });
  }, [isMuted, isVideoOff, isScreenSharing, updateUserStatus]);

  // ── Focused Stream Resolution ─────────────────────────────────────────────────
  const isFocusingLocal = focusedStreamPeerId === socketId ||
    focusedStreamPeerId === (user?.uid || user?.id);

  const matchingFocusedPeer = participants.find(
    (p) => p.socketId === focusedStreamPeerId || p.id === focusedStreamPeerId
  );

  const focusedStream = focusedStreamPeerId
    ? isFocusingLocal
      ? (isScreenSharing ? screenStream || localStream : localStream)
      : (remoteStreams[focusedStreamPeerId] ||
         (matchingFocusedPeer?.socketId ? remoteStreams[matchingFocusedPeer.socketId] : null) ||
         (matchingFocusedPeer?.id ? remoteStreams[matchingFocusedPeer.id] : null) ||
         null)
    : null;

  const focusedPeerInfo = matchingFocusedPeer;

  // Attach focused stream to dedicated <video> element whenever it changes
  useEffect(() => {
    if (focusStreamRef.current) {
      if (focusedStream) {
        focusStreamRef.current.srcObject = null;
        focusStreamRef.current.srcObject = focusedStream;
        focusStreamRef.current.play().catch((err) => {
          console.warn('[Room] Focus stream play warning:', err.message);
        });
      } else {
        focusStreamRef.current.srcObject = null;
      }
    }
  }, [focusedStream]);

  // AUTO-CLEAR: if the focused peer stops screen sharing or leaves, automatically return all viewers to main video
  useEffect(() => {
    if (!focusedStreamPeerId) return;

    // Check if the focused participant is still screen sharing
    const isPeerScreenSharing = isFocusingLocal
      ? isScreenSharing
      : Boolean(focusedPeerInfo?.isScreenSharing);

    if (!isPeerScreenSharing) {
      console.log('[Room] Focused streamer stopped sharing — returning to main video');
      setFocusedStreamPeerId(null);
    }
  }, [focusedStreamPeerId, isFocusingLocal, isScreenSharing, focusedPeerInfo?.isScreenSharing]);

  // Active video streams in the room (screen shares or cameras)
  const activeStreams = React.useMemo(() => {
    const localUserId = user?.uid || user?.id;
    const seen = new Map();
    participants.forEach((p) => {
      const key = p.socketId || p.id;
      if (key && !seen.has(key)) seen.set(key, p);
    });

    const list = [];
    Array.from(seen.values()).forEach((p) => {
      const isMe = (socketId && p.socketId === socketId) || (localUserId && p.id === localUserId);
      const isSharing = isMe ? isScreenSharing : p.isScreenSharing;
      const isCamOn = isMe ? !isVideoOff : !p.isVideoOff;
      const stream = isMe
        ? (isSharing ? screenStream || localStream : localStream)
        : (remoteStreams[p.socketId] || remoteStreams[p.id] || null);

      const hasVideoTrack = Boolean(stream?.getVideoTracks?.()?.length > 0 && stream.getVideoTracks()[0].readyState === 'live');

      if (isSharing || (isCamOn && hasVideoTrack)) {
        list.push({
          key: p.socketId || p.id,
          participant: {
            ...p,
            isMuted: isMe ? isMuted : p.isMuted,
            isVideoOff: isMe ? isVideoOff : p.isVideoOff,
            isScreenSharing: isSharing,
          },
          stream,
          isLocal: isMe,
        });
      }
    });
    return list;
  }, [participants, user, socketId, isScreenSharing, isVideoOff, screenStream, localStream, remoteStreams, isMuted]);

  const isGridView = activeStreams.length > 0 && focusedStreamPeerId === null;

  // Handle focus toggle from member tile
  const handleFocusStream = (peerId) => {
    setFocusedStreamPeerId((prev) => (prev === peerId ? null : peerId));
  };

  // Back to main video
  const handleBackToVideo = () => {
    if (focusStreamRef.current) focusStreamRef.current.srcObject = null;
    setFocusedStreamPeerId(null);
  };

  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const activeVideo = currentVideoData || videoData;
  const videoUrl = activeVideo?.filepath
    ? (activeVideo.filepath.startsWith('http') ? activeVideo.filepath : `${API}/${activeVideo.filepath}`)
    : null;

  const handleSelectTab = (tab) => {
    setActiveDrawer((prev) => prev === tab ? null : tab);
    if (tab === 'chat') setHasUnreadMessages(false);
  };

  const isFocused = Boolean(focusedStreamPeerId && focusedStream);

  const handleCanvasClick = (e) => {
    if (!isHost || isFocused || !playerRef.current) return;
    if (e.target.closest('button, input, select, textarea, a, .pointer-events-auto')) return;
    if (playerRef.current.paused) {
      playerRef.current.play().catch(console.error);
    } else {
      playerRef.current.pause();
    }
  };

  return (
    <div
      onMouseMove={handleUserActivity}
      className="h-screen w-screen bg-black overflow-hidden flex flex-row relative select-none"
      style={{ fontFamily: "'Inter', -apple-system, sans-serif" }}
    >
      <Head>
        <title>Watch Party — {activeVideo?.title || 'MyTube'}</title>
      </Head>

      {/* ── MAIN VIDEO CANVAS ── */}
      <div
        ref={mainCanvasRef}
        onClick={handleCanvasClick}
        className={`flex-1 h-full relative bg-black flex items-center justify-center min-w-0 ${
          isHost && !isFocused ? 'cursor-pointer' : ''
        }`}
      >
        {isGridView ? (
          /* ── CO-WATCHING SPLIT GRID VIEW (MYTUBE VIDEO + ACTIVE SCREEN SHARES/CAMERAS) ── */
          <div className="w-full h-full p-4 sm:p-6 flex flex-col md:flex-row items-center justify-center gap-4 sm:gap-6 bg-black/90 overflow-y-auto z-10 max-w-7xl mx-auto">
            {/* Tile 1: MyTube Video Player Card */}
            <div className="relative aspect-video w-full max-w-[48%] max-h-[72vh] bg-black rounded-2xl overflow-hidden border border-white/20 shadow-2xl flex items-center justify-center group shrink-0">
              <video
                ref={playerRef}
                src={videoUrl || undefined}
                controls={false}
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => {
                  if (e.target.duration) setPlayerDuration(e.target.duration);
                  if (playerRef.current) playerRef.current.volume = mainVideoVol / 100;
                }}
                onTimeUpdate={(e) => setPlayerCurrentTime(e.target.currentTime)}
                onPlay={() => { setIsPlaying(true); if (isHost) handleHostPlay(); }}
                onPause={() => { setIsPlaying(false); if (isHost) handleHostPause(); }}
                onSeeked={() => { if (isHost) handleHostSeek(); }}
                className="w-full h-full object-contain"
              />

              {/* Top Right Maximize Button for MyTube Video */}
              <button
                onClick={(e) => { e.stopPropagation(); setFocusedStreamPeerId('main-video'); }}
                className="absolute top-3 right-3 z-30 px-2.5 py-1 rounded-lg bg-black/80 hover:bg-black text-white border border-white/20 shadow opacity-0 group-hover:opacity-100 transition-all flex items-center space-x-1"
                title="Maximize Main Video"
              >
                <Maximize2 size={12} />
                <span className="text-[10px] font-bold uppercase tracking-wider">Maximize</span>
              </button>

              {/* Custom Control Bar at bottom of MyTube Video Card */}
              {videoUrl && (
                <div className="absolute bottom-3 left-3 right-3 z-30 pointer-events-auto flex items-center space-x-2 bg-black/85 backdrop-blur-md border border-white/20 px-3 py-1.5 rounded-xl text-white shadow-2xl">
                  <button
                    onClick={handleTogglePlayPause}
                    disabled={!isHost}
                    className={`p-1 rounded-lg transition-all shrink-0 flex items-center justify-center ${
                      isHost ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer active:scale-95' : 'bg-white/10 text-white/50 cursor-not-allowed'
                    }`}
                  >
                    {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" className="ml-0.5" />}
                  </button>
                  <div className="font-mono text-[11px] font-semibold text-white/80 shrink-0 select-none">
                    <span>{formatVideoTime(playerCurrentTime)}</span>
                    <span className="text-white/40 mx-1">/</span>
                    <span className="text-white/60">{formatVideoTime(playerDuration)}</span>
                  </div>
                  <div className="w-px h-4 bg-white/20 shrink-0" />
                  <div className="flex-1 relative flex items-center group/slider">
                    <input
                      type="range"
                      min="0"
                      max={playerDuration || 100}
                      step="0.1"
                      value={playerCurrentTime}
                      disabled={!isHost}
                      onChange={(e) => handleSeekChange(Number(e.target.value))}
                      className="w-full h-1 appearance-none bg-white/20 rounded cursor-pointer accent-red-600 focus:outline-none"
                      style={{
                        background: `linear-gradient(to right, #dc2626 ${(playerCurrentTime / (playerDuration || 1)) * 100}%, rgba(255,255,255,0.3) ${(playerCurrentTime / (playerDuration || 1)) * 100}%)`,
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Tiles 2+: Active Participant Screen Shares / Cameras */}
            {activeStreams.map((tile) => (
              <div key={tile.key} className="relative aspect-video w-full max-w-[48%] max-h-[72vh] bg-black rounded-2xl overflow-hidden border border-white/20 shadow-2xl shrink-0">
                <ParticipantTile
                  participant={tile.participant}
                  stream={tile.stream}
                  isLocal={tile.isLocal}
                  isActiveSpeaker={activeSpeakerId === tile.key}
                  reactions={reactions}
                  isFocused={false}
                  onFocusStream={() => setFocusedStreamPeerId(tile.key)}
                />
              </div>
            ))}
          </div>
        ) : (
          /* ── SINGLE / FOCUSED STREAM VIEW ── */
          <>
            {/* If focused on main-video or single mode */}
            {(!focusedStreamPeerId || focusedStreamPeerId === 'main-video') && (
              <video
                ref={playerRef}
                src={videoUrl || undefined}
                controls={false}
                playsInline
                preload="auto"
                onLoadedMetadata={(e) => {
                  if (e.target.duration) setPlayerDuration(e.target.duration);
                  if (playerRef.current) playerRef.current.volume = mainVideoVol / 100;
                }}
                onTimeUpdate={(e) => setPlayerCurrentTime(e.target.currentTime)}
                onPlay={() => { setIsPlaying(true); if (isHost) handleHostPlay(); }}
                onPause={() => { setIsPlaying(false); if (isHost) handleHostPause(); }}
                onSeeked={() => { if (isHost) handleHostSeek(); }}
                className="w-full h-full object-contain absolute inset-0"
              />
            )}

            {/* If focused on a participant screen share stream */}
            {focusedStreamPeerId && focusedStreamPeerId !== 'main-video' && (
              <video
                ref={focusStreamRef}
                autoPlay
                playsInline
                muted={isFocusingLocal}
                className="w-full h-full object-contain absolute inset-0 z-10"
              />
            )}

            {/* Custom Control Bar for main video focus */}
            {(!focusedStreamPeerId || focusedStreamPeerId === 'main-video') && videoUrl && (
              <div
                className="absolute bottom-4 left-16 sm:left-24 right-48 sm:right-64 z-30 pointer-events-auto flex items-center space-x-2 bg-black/75 backdrop-blur-md border border-white/20 px-3 py-1.5 rounded-xl text-white shadow-2xl transition-all duration-300"
                style={{
                  opacity: showOverlays || activeDrawer ? 1 : 0,
                  transform: `translateY(${showOverlays || activeDrawer ? 0 : 16}px)`,
                  pointerEvents: showOverlays || activeDrawer ? 'auto' : 'none',
                }}
              >
                <button
                  onClick={handleTogglePlayPause}
                  disabled={!isHost}
                  className={`p-1 rounded-lg transition-all shadow-md shrink-0 flex items-center justify-center ${
                    isHost ? 'bg-red-600 hover:bg-red-700 text-white cursor-pointer active:scale-95' : 'bg-white/10 text-white/50 cursor-not-allowed'
                  }`}
                  title={isHost ? (isPlaying ? 'Pause Video' : 'Play Video') : 'Playback controlled by Host'}
                >
                  {isPlaying ? <Pause size={13} fill="currentColor" /> : <Play size={13} fill="currentColor" className="ml-0.5" />}
                </button>
                <div className="font-mono text-[11px] font-semibold text-white/80 shrink-0 select-none">
                  <span>{formatVideoTime(playerCurrentTime)}</span>
                  <span className="text-white/40 mx-1">/</span>
                  <span className="text-white/60">{formatVideoTime(playerDuration)}</span>
                </div>
                <div className="w-px h-4 bg-white/20 shrink-0" />
                <div className="flex-1 relative flex items-center group">
                  <input
                    type="range"
                    min="0"
                    max={playerDuration || 100}
                    step="0.1"
                    value={playerCurrentTime}
                    disabled={!isHost}
                    onChange={(e) => handleSeekChange(Number(e.target.value))}
                    className="w-full h-1 appearance-none bg-white/20 rounded cursor-pointer accent-red-600 focus:outline-none transition-all group-hover:h-1.5"
                    style={{
                      background: `linear-gradient(to right, #dc2626 ${(playerCurrentTime / (playerDuration || 1)) * 100}%, rgba(255,255,255,0.3) ${(playerCurrentTime / (playerDuration || 1)) * 100}%)`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Bottom-Right Stream Controls (Volume + Minimize + Fullscreen) */}
            <div className="absolute bottom-4 right-4 z-30 pointer-events-auto flex items-center space-x-2 bg-black/80 backdrop-blur-md border border-white/20 px-3 py-1.5 rounded-xl text-white shadow-2xl">
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => {
                    if (focusedStreamPeerId && focusedStreamPeerId !== 'main-video') {
                      const next = focusedStreamVol === 0 ? 80 : 0;
                      setFocusedStreamVol(next);
                      if (focusStreamRef.current) focusStreamRef.current.volume = next / 100;
                    } else {
                      const next = mainVideoVol === 0 ? 80 : 0;
                      setMainVideoVol(next);
                      if (playerRef.current) playerRef.current.volume = next / 100;
                    }
                  }}
                  className="text-white/80 hover:text-white transition-colors"
                  title="Mute/Unmute Stream"
                >
                  {(focusedStreamPeerId && focusedStreamPeerId !== 'main-video' ? focusedStreamVol : mainVideoVol) === 0 ? (
                    <VolumeX size={15} />
                  ) : (
                    <Volume2 size={15} />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={focusedStreamPeerId && focusedStreamPeerId !== 'main-video' ? focusedStreamVol : mainVideoVol}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (focusedStreamPeerId && focusedStreamPeerId !== 'main-video') {
                      setFocusedStreamVol(val);
                      if (focusStreamRef.current) focusStreamRef.current.volume = val / 100;
                      try { localStorage.setItem(FOCUS_VOL_KEY, val); } catch {}
                    } else {
                      setMainVideoVol(val);
                      if (playerRef.current) playerRef.current.volume = val / 100;
                      try { localStorage.setItem(MAIN_VOL_KEY, val); } catch {}
                    }
                  }}
                  className="w-16 h-1 appearance-none cursor-pointer accent-red-600 bg-white/30 rounded"
                />
                <span className="font-mono text-[10px] text-white/80 w-6 text-right">
                  {focusedStreamPeerId && focusedStreamPeerId !== 'main-video' ? focusedStreamVol : mainVideoVol}%
                </span>
              </div>

              <div className="w-px h-4 bg-white/20" />

              {/* Minimize / Exit Focused Stream View Button */}
              {focusedStreamPeerId && (
                <button
                  onClick={handleBackToVideo}
                  className="text-white/80 hover:text-white hover:text-red-400 transition-colors p-1 flex items-center space-x-1"
                  title="Minimize Stream / Return to Grid View"
                >
                  <Minimize2 size={15} />
                  <span className="text-[10px] font-bold uppercase tracking-wider">Minimize</span>
                </button>
              )}

              {/* Fullscreen Button */}
              <button
                onClick={() => {
                  const target = mainCanvasRef.current || playerRef.current;
                  if (target) {
                    if (document.fullscreenElement) {
                      document.exitFullscreen().catch(() => {});
                    } else {
                      target.requestFullscreen().catch(() => {});
                    }
                  }
                }}
                className="text-white/80 hover:text-white transition-colors p-1"
                title="Toggle Native OS Fullscreen"
              >
                <Maximize2 size={15} />
              </button>
            </div>
          </>
        )}

        {/* No video fallback */}
        {!videoUrl && !isFocused && (
          <div className="absolute text-gray-500 text-sm tracking-wide z-10">
            Loading video stream…
          </div>
        )}

        {/* Emoji Reactions */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
          {reactions.map((r) => (
            <div
              key={r.id}
              className="absolute text-4xl animate-bounce"
              style={{ top: `${30 + Math.random() * 40}%`, left: `${20 + Math.random() * 55}%` }}
            >
              {r.emoji}
            </div>
          ))}
        </div>

        {/* ── TOP BAR OVERLAY WITH SLEEK HOST VIDEO SEARCH ── */}
        <div
          className="absolute top-0 left-0 right-0 z-30 pointer-events-none transition-all duration-300"
          style={{
            opacity: showOverlays || activeDrawer ? 1 : 0,
            transform: showOverlays || activeDrawer ? 'translateY(0)' : 'translateY(-100%)',
          }}
        >
          <div className="flex items-center justify-between px-5 py-3 bg-gradient-to-b from-black/90 via-black/40 to-transparent gap-4">
            {/* Left: Video Title */}
            {isFocused ? (
              <div className="flex items-center space-x-3 pointer-events-auto shrink-0">
                <div className="w-2 h-2 bg-red-600 animate-pulse rounded-full" />
                <span className="text-white text-xs font-bold truncate max-w-[180px] sm:max-w-xs">
                  Watching {focusedPeerInfo?.name || 'Participant'}&apos;s Stream
                </span>
                <button
                  onClick={handleBackToVideo}
                  className="bg-red-600 hover:bg-red-700 text-white px-3 py-1 text-xs font-bold flex items-center space-x-1.5 border border-red-600 shadow transition-colors"
                  style={{ borderRadius: 4 }}
                >
                  <Tv size={13} />
                  <span>Back to Main Video</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-2.5 shrink-0">
                <div className="w-2 h-2 bg-red-600 animate-pulse rounded-full" />
                <h1 className="text-white text-xs sm:text-sm font-bold tracking-tight truncate max-w-[160px] sm:max-w-xs">
                  {activeVideo?.title || 'Watch Party'}
                </h1>
              </div>
            )}

            {/* Center: Sleek Host Video Search Bar */}
            {isHost && (
              <div
                onClick={() => setIsChangeVideoOpen(true)}
                className="pointer-events-auto flex items-center space-x-2.5 bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/20 hover:border-red-500/60 px-4 py-2 rounded-full text-white/80 hover:text-white shadow-2xl cursor-pointer transition-all duration-200 group w-64 sm:w-80 md:w-96 shrink"
              >
                <Search size={14} className="text-gray-400 group-hover:text-red-500 transition-colors shrink-0" />
                <span className="text-xs font-medium text-gray-300 group-hover:text-white truncate">
                  Search video to play in party...
                </span>
              </div>
            )}

            {/* Right: Members Count */}
            {!activeDrawer && (
              <button
                onClick={() => setActiveDrawer('people')}
                className="pointer-events-auto flex items-center space-x-2 text-white text-[11px] font-bold tracking-wide border border-white/20 bg-black/50 px-3 py-1.5 hover:bg-black/70 transition-colors shrink-0"
                style={{ borderRadius: 4 }}
              >
                <Users size={13} className="text-red-400" />
                <span>{Math.max(1, participants.length)} in room</span>
              </button>
            )}
          </div>
        </div>

        {/* Left Floating Control Dock — Only visible when hovering near left edge of screen */}
        <div
          className="fixed top-0 bottom-0 left-2 sm:left-4 z-50 flex items-center justify-start pointer-events-none"
          onMouseEnter={() => setIsNearLeftEdge(true)}
        >
          <div
            className="pointer-events-auto transition-all duration-300 max-h-[88vh] flex flex-col justify-center origin-left scale-90 sm:scale-100"
            style={{
              opacity: isNearLeftEdge ? 1 : 0,
              transform: `translateX(${isNearLeftEdge ? '0px' : '-24px'})`,
              pointerEvents: isNearLeftEdge ? 'auto' : 'none',
            }}
          >
            <ControlDock
              isMuted={isMuted}
              isVideoOff={isVideoOff}
              isScreenSharing={isScreenSharing}
              isRecording={isRecording}
              recordedTime={recordedTime}
              isHost={isHost}
              participantCount={Math.max(1, participants.length)}
              activeTab={activeDrawer}
              hasUnreadMessages={hasUnreadMessages}
              onToggleMute={toggleMute}
              onToggleVideo={toggleVideo}
              onToggleScreenShare={toggleScreenShare}
              onSendReaction={sendReaction}
              onToggleRecording={() => toggleRecording(localStream || screenStream, Object.values(remoteStreams))}
              onSelectTab={handleSelectTab}
              onLeaveCall={() => router.push(videoData?.id ? `/watch/${videoData.id}` : '/')}
            />
          </div>
        </div>
      </div>

      {/* ── RIGHT DRAWER SIDEBAR (PERSISTENT & RESIZABLE — GLASSMORPHISM THEME) ── */}
      <div
        className={`h-full bg-black/85 backdrop-blur-2xl text-white z-40 flex flex-col border-l border-white/20 shadow-[0_0_50px_rgba(0,0,0,0.9)] ${
          isResizing ? 'transition-none' : 'transition-all duration-300'
        } relative ${
          activeDrawer ? '' : 'w-0 border-l-0 overflow-hidden'
        }`}
        style={{ width: activeDrawer ? drawerWidth : 0 }}
      >
        {/* Left Drag Resizing Handle */}
        {activeDrawer && (
          <div
            onMouseDown={handleMouseDownResize}
            className="absolute top-0 bottom-0 -left-1 w-2.5 cursor-col-resize hover:bg-red-600/60 transition-colors z-50 group flex items-center justify-center"
            title="Drag to resize sidebar"
          >
            <div className="w-1 h-8 bg-white/30 group-hover:bg-red-600 rounded-full transition-colors shadow" />
          </div>
        )}
        {activeDrawer && (
          <>
            {/* Drawer Header Tabs */}
            <div className="flex items-center border-b border-white/15 bg-black/60 shrink-0" style={{ height: 46 }}>
              <button
                onClick={() => setActiveDrawer('people')}
                className={`flex-1 h-full flex items-center justify-center space-x-2 text-[11px] font-bold tracking-wider transition-all border-b-2 ${
                  activeDrawer === 'people'
                    ? 'border-red-600 text-red-500 bg-white/5'
                    : 'border-transparent text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <Users size={14} />
                <span>MEMBERS</span>
              </button>

              <button
                onClick={() => { setActiveDrawer('chat'); setHasUnreadMessages(false); }}
                className={`relative flex-1 h-full flex items-center justify-center space-x-2 text-[11px] font-bold tracking-wider transition-all border-b-2 ${
                  activeDrawer === 'chat'
                    ? 'border-red-600 text-red-500 bg-white/5'
                    : 'border-transparent text-white/60 hover:text-white hover:bg-white/5'
                }`}
              >
                <MessageSquare size={14} />
                <span>CHAT</span>
                {hasUnreadMessages && activeDrawer !== 'chat' && (
                  <span className="absolute top-3 right-5 w-2 h-2 bg-red-600 rounded-full animate-pulse shadow-sm" />
                )}
              </button>

              <button
                onClick={() => setActiveDrawer(null)}
                className="w-10 h-full flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors"
                title="Close Sidebar"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 min-h-0 overflow-hidden bg-black/40">
              {activeDrawer === 'people' && (
                <div className="h-full p-3 flex flex-col min-h-0">
                  <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                    {(() => {
                      const localUserId = user?.uid || user?.id;
                      const seen = new Map();
                      participants.forEach((p) => {
                        const key = p.socketId || p.id;
                        if (key && !seen.has(key)) seen.set(key, p);
                      });

                      const tiles = Array.from(seen.values()).map((p) => {
                        const isMe = (socketId && p.socketId === socketId) || (localUserId && p.id === localUserId);
                        const participant = {
                          ...p,
                          isMuted: isMe ? isMuted : p.isMuted,
                          isVideoOff: isMe ? isVideoOff : p.isVideoOff,
                          isScreenSharing: isMe ? isScreenSharing : p.isScreenSharing,
                        };
                        const stream = isMe
                          ? isScreenSharing ? screenStream || localStream : localStream
                          : remoteStreams[p.socketId] || remoteStreams[p.id] || null;

                        return { key: p.socketId || p.id, participant, stream, isLocal: isMe };
                      });

                      if (tiles.length === 0) {
                        tiles.push({
                          key: localUserId || 'local',
                          participant: { id: localUserId, name: user?.name || 'You', isMuted, isVideoOff, isScreenSharing },
                          stream: isScreenSharing ? screenStream || localStream : localStream,
                          isLocal: true,
                        });
                      }

                      return tiles.map((tile) => {
                        const isSpeaking = activeSpeakerId === 'local'
                          ? tile.isLocal
                          : activeSpeakerId === tile.key ||
                            activeSpeakerId === tile.participant?.socketId ||
                            activeSpeakerId === tile.participant?.id;

                        return (
                          <ParticipantTile
                            key={tile.key}
                            participant={tile.participant}
                            stream={tile.stream}
                            isLocal={tile.isLocal}
                            isActiveSpeaker={Boolean(isSpeaking)}
                            reactions={reactions}
                            isFocused={focusedStreamPeerId === tile.key}
                            onFocusStream={handleFocusStream}
                          />
                        );
                      });
                    })()}
                  </div>
                </div>
              )}
              {activeDrawer === 'chat' && (
                <ChatPanel messages={chatMessages} onSendMessage={sendChatMessage} />
              )}
            </div>
          </>
        )}
      </div>

      {/* Floating Toast Alert for Room Video Updates */}
      {toastMessage && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 bg-black/80 text-white text-xs font-semibold px-4 py-2.5 rounded-full border border-white/20 shadow-2xl backdrop-blur-xl flex items-center space-x-2 animate-bounce">
          <Tv size={14} className="text-red-600 shrink-0" />
          <span className="truncate max-w-sm">{toastMessage}</span>
        </div>
      )}

      {/* Host Change Video Search Modal */}
      <ChangeVideoModal
        isOpen={isChangeVideoOpen}
        onClose={() => setIsChangeVideoOpen(false)}
        currentVideoId={activeVideo?.id}
        onSelectVideo={handleSelectNewVideo}
      />
    </div>
  );
}
