import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Users, MessageSquare, ChevronRight, Tv, Search, Maximize2, Minimize2, Volume2, VolumeX, Play, Pause } from 'lucide-react';
import ParticipantTile from './ParticipantTile';
import ControlDock from './ControlDock';
import ChatPanel from './ChatPanel';
import ChangeVideoModal from './ChangeVideoModal';
import CustomVideoPlayer from '../Player/CustomVideoPlayer';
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

  // AUTO-CLEAR: if the focused participant leaves or stops streaming, return to main party video
  useEffect(() => {
    if (!focusedStreamPeerId || focusedStreamPeerId === 'main-video') return;

    const isPeerPresent = isFocusingLocal
      ? Boolean(localStream || screenStream)
      : Boolean(matchingFocusedPeer && (remoteStreams[matchingFocusedPeer.socketId] || remoteStreams[matchingFocusedPeer.id] || remoteStreams[focusedStreamPeerId]));

    if (!isPeerPresent) {
      console.log('[Room] Focused participant left or stopped streaming — returning to main party video');
      setFocusedStreamPeerId(null);
    }
  }, [focusedStreamPeerId, isFocusingLocal, localStream, screenStream, remoteStreams, matchingFocusedPeer]);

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

  const [viewMode, setViewMode] = useState('video'); // 'video' | 'grid' | 'focus'

  // Handle focus toggle from member tile
  const handleFocusStream = (peerId) => {
    if (!peerId || peerId === 'main-video') {
      setFocusedStreamPeerId(null);
      setViewMode('video');
      return;
    }
    setFocusedStreamPeerId(peerId);
    setViewMode('focus');
  };

  // Back to main party video
  const handleBackToVideo = () => {
    if (focusStreamRef.current) focusStreamRef.current.srcObject = null;
    setFocusedStreamPeerId(null);
    setViewMode('video');
  };

  // Switch to grid view
  const handleSwitchToGrid = () => {
    if (focusStreamRef.current) focusStreamRef.current.srcObject = null;
    setFocusedStreamPeerId(null);
    setViewMode('grid');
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
    if (viewMode === 'grid') return; // Grid view click handling handled per tile
    if (!isHost || isFocused || !playerRef.current) return;
    if (e.target.closest('button, input, select, textarea, a, .pointer-events-auto')) return;
    if (playerRef.current.paused) {
      playerRef.current.play().catch(console.error);
      handleHostPlay();
    } else {
      playerRef.current.pause();
      handleHostPause();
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
          isHost && viewMode === 'video' && !isFocused ? 'cursor-pointer' : ''
        }`}
      >
        {viewMode === 'grid' ? (
          /* ── GRID VIEW (MYTUBE VIDEO + PARTICIPANT STREAMS) ── */
          <div className="w-full h-full p-4 sm:p-6 flex flex-col md:flex-row items-center justify-center gap-4 sm:gap-6 bg-black/95 overflow-y-auto z-10 max-w-7xl mx-auto">
            {/* Tile 1: Main Party Video Player Card (Controls disabled in grid view) */}
            <div
              onClick={() => {
                setFocusedStreamPeerId('main-video');
                setViewMode('video');
              }}
              className="relative aspect-video w-full max-w-[48%] max-h-[72vh] bg-black rounded-2xl overflow-hidden border-2 border-red-600/40 hover:border-red-600 shadow-2xl flex items-center justify-center group shrink-0 cursor-pointer transition-all hover:scale-[1.01]"
              title="Click to maximize Main Video"
            >
              <CustomVideoPlayer
                ref={playerRef}
                src={videoUrl || undefined}
                poster={activeVideo?.thumbnail_path ? (activeVideo.thumbnail_path.startsWith('http') ? activeVideo.thumbnail_path : `${API}/${activeVideo.thumbnail_path}`) : null}
                watchPartyProps={{
                  isWatchParty: true,
                  isHost: false, // Disabled controls while minimized in Grid View
                  onPlay: handleHostPlay,
                  onPause: handleHostPause,
                  onSeek: handleHostSeek,
                }}
              />

              {/* Only Main Video gets Party Video badge */}
              <div className="absolute top-3 left-3 z-30 px-2.5 py-1 rounded-lg bg-red-600 text-white font-bold text-[10px] uppercase tracking-wider shadow">
                Party Video
              </div>

              {/* Maximize Arrows Overlay on Hover */}
              <div className="absolute inset-0 bg-black/30 group-hover:bg-transparent transition-colors z-20 flex items-center justify-center">
                <Maximize2 size={28} className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
              </div>
            </div>

            {/* Tiles 2+: Participant Camera / Screen Share Streams */}
            {activeStreams.map((tile) => (
              <div key={tile.key} className="relative aspect-video w-full max-w-[48%] max-h-[72vh] bg-black rounded-2xl overflow-hidden border border-white/20 hover:border-blue-500 shadow-2xl shrink-0 transition-all hover:scale-[1.01]">
                <ParticipantTile
                  participant={tile.participant}
                  stream={tile.stream}
                  isLocal={tile.isLocal}
                  isActiveSpeaker={activeSpeakerId === tile.key}
                  reactions={reactions}
                  isFocused={false}
                  onFocusStream={() => {
                    setFocusedStreamPeerId(tile.key);
                    setViewMode('focus');
                  }}
                />
              </div>
            ))}
          </div>
        ) : (
          /* ── FULL SCREEN VIEW (MAIN VIDEO OR PARTICIPANT STREAM) ── */
          <div
            onClick={(e) => {
              if (e.target.closest('button, input, select, textarea, a, .pointer-events-auto')) return;
              if (activeStreams.length > 0) handleSwitchToGrid();
            }}
            className="w-full h-full relative flex items-center justify-center"
          >
            {/* Main Video View */}
            {(!focusedStreamPeerId || focusedStreamPeerId === 'main-video') && (
              <CustomVideoPlayer
                ref={playerRef}
                src={videoUrl || undefined}
                poster={activeVideo?.thumbnail_path ? (activeVideo.thumbnail_path.startsWith('http') ? activeVideo.thumbnail_path : `${API}/${activeVideo.thumbnail_path}`) : null}
                watchPartyProps={{
                  isWatchParty: true,
                  isHost,
                  onPlay: handleHostPlay,
                  onPause: handleHostPause,
                  onSeek: handleHostSeek,
                }}
                className="w-full h-full object-contain absolute inset-0"
              />
            )}

            {/* Focused Participant Stream View */}
            {focusedStreamPeerId && focusedStreamPeerId !== 'main-video' && (
              <video
                ref={focusStreamRef}
                autoPlay
                playsInline
                muted={isFocusingLocal}
                className="w-full h-full object-contain absolute inset-0 z-10 cursor-pointer"
                title="Click anywhere to return to Grid View"
              />
            )}
          </div>
        )}

        {/* No video fallback */}
        {!videoUrl && !isFocused && (
          <div className="absolute text-gray-500 text-sm tracking-wide z-10">
            Loading video stream…
          </div>
        )}



        {/* ── TOP BAR OVERLAY WITH UNIVERSAL STREAM SWITCHER PILLS ── */}
        <div
          className="absolute top-0 left-0 right-0 z-30 pointer-events-none transition-all duration-300"
          style={{
            opacity: showOverlays || activeDrawer ? 1 : 0,
            transform: showOverlays || activeDrawer ? 'translateY(0)' : 'translateY(-100%)',
          }}
        >
          <div className="flex items-center justify-between px-5 py-3 bg-gradient-to-b from-black/90 via-black/40 to-transparent gap-4">
            {/* Left: Universal View Switcher Pills */}
            <div className="flex items-center space-x-2 pointer-events-auto shrink-0">
              {/* Party Video Button */}
              <button
                onClick={handleBackToVideo}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center space-x-1.5 border shadow ${
                  viewMode === 'video' || (!isFocused && viewMode !== 'grid')
                    ? 'bg-red-600 text-white border-red-600 shadow-lg'
                    : 'bg-black/60 text-white/80 hover:text-white border-white/20 hover:border-red-600'
                }`}
                title="Switch to Party Video"
              >
                <Tv size={13} />
                <span>Party Video</span>
              </button>

              {/* Grid View Button */}
              {activeStreams.length > 0 && (
                <button
                  onClick={handleSwitchToGrid}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all flex items-center space-x-1.5 border shadow ${
                    viewMode === 'grid'
                      ? 'bg-blue-600 text-white border-blue-600 shadow-lg'
                      : 'bg-black/60 text-white/80 hover:text-white border-white/20 hover:border-blue-600'
                  }`}
                  title="Switch to Participant Video Grid"
                >
                  <Users size={13} />
                  <span>Grid ({activeStreams.length})</span>
                </button>
              )}

              {/* Focused Stream Indicator Pill */}
              {isFocused && (
                <div className="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-full border border-emerald-500 shadow flex items-center space-x-1 animate-pulse">
                  <div className="w-1.5 h-1.5 bg-white rounded-full" />
                  <span className="truncate max-w-[120px] sm:max-w-xs">{focusedPeerInfo?.name || 'Participant'}</span>
                </div>
              )}
            </div>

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

        {/* Floating Control Dock — Left edge on desktop, bottom floating capsule on mobile */}
        <div
          className="fixed bottom-16 md:bottom-0 md:top-0 left-1/2 -translate-x-1/2 md:left-4 md:translate-x-0 z-50 flex items-center justify-center pointer-events-none transition-all duration-300"
          onMouseEnter={() => setIsNearLeftEdge(true)}
        >
          <div
            className="pointer-events-auto transition-all duration-300 max-h-[88vh] flex flex-col justify-center origin-bottom md:origin-left scale-95 md:scale-100"
            style={{
              opacity: showOverlays || isNearLeftEdge || activeDrawer ? 1 : 0,
              transform: `translateY(${showOverlays || isNearLeftEdge || activeDrawer ? '0px' : '20px'})`,
              pointerEvents: showOverlays || isNearLeftEdge || activeDrawer ? 'auto' : 'none',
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
              onToggleRecording={() => {
                const primaryVideo = playerRef.current || focusStreamRef.current || screenStream || localStream;
                const audioStreamsToMix = [localStream, screenStream, ...Object.values(remoteStreams)].filter(Boolean);
                toggleRecording(primaryVideo, audioStreamsToMix);
              }}
              onSelectTab={handleSelectTab}
              onLeaveCall={() => router.push(videoData?.id ? `/watch/${videoData.id}` : '/')}
            />
          </div>
        </div>
      </div>

      {/* ── RIGHT DRAWER SIDEBAR / MOBILE BOTTOM SHEET ── */}
      <div
        className={`fixed md:relative bottom-0 left-0 right-0 md:left-auto md:right-auto md:top-0 h-[65vh] md:h-full bg-[var(--card-bg)] text-[var(--text-primary)] z-40 flex flex-col rounded-t-3xl md:rounded-none border-t md:border-t-0 md:border-l border-[var(--border-color)] shadow-2xl ${
          isResizing ? 'transition-none' : 'transition-all duration-300'
        } ${
          activeDrawer ? 'block' : 'hidden md:flex md:w-0 md:border-l-0 overflow-hidden'
        }`}
        style={{ width: typeof window !== 'undefined' && window.innerWidth < 768 ? '100%' : (activeDrawer ? drawerWidth : 0) }}
      >
        {/* Mobile Pull Handle Pill */}
        <div className="w-12 h-1 bg-[var(--border-color)] rounded-full mx-auto my-1.5 md:hidden" />

        {/* Left Drag Resizing Handle (Desktop Only) */}
        {activeDrawer && (
          <div
            onMouseDown={handleMouseDownResize}
            className="hidden md:flex absolute top-0 bottom-0 -left-1 w-2.5 cursor-col-resize hover:bg-red-600/60 transition-colors z-50 group items-center justify-center"
            title="Drag to resize sidebar"
          >
            <div className="w-1 h-8 bg-[var(--border-color)] group-hover:bg-red-600 rounded-full transition-colors shadow" />
          </div>
        )}
        {activeDrawer && (
          <>
            {/* Drawer Header Tabs */}
            <div className="flex items-center border-b border-[var(--border-color)] bg-[var(--bg-secondary)] shrink-0" style={{ height: 46 }}>
              <button
                onClick={() => setActiveDrawer('people')}
                className={`flex-1 h-full flex items-center justify-center space-x-2 text-[11px] font-bold tracking-wider transition-all border-b-2 ${
                  activeDrawer === 'people'
                    ? 'border-red-600 text-red-600 bg-[var(--card-bg)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
                }`}
              >
                <Users size={14} />
                <span>MEMBERS</span>
              </button>

              <button
                onClick={() => { setActiveDrawer('chat'); setHasUnreadMessages(false); }}
                className={`relative flex-1 h-full flex items-center justify-center space-x-2 text-[11px] font-bold tracking-wider transition-all border-b-2 ${
                  activeDrawer === 'chat'
                    ? 'border-red-600 text-red-600 bg-[var(--card-bg)]'
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)]'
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
                className="w-10 h-full flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] transition-colors"
                title="Close Sidebar"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {/* Drawer Content */}
            <div className="flex-1 min-h-0 overflow-hidden bg-[var(--card-bg)]">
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
