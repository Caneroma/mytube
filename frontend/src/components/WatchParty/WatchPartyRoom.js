import React, { useState, useEffect, useRef, useCallback } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Users, MessageSquare, ChevronRight, Tv, Search } from 'lucide-react';
import VideoCallGrid from './VideoCallGrid';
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

  const [activeDrawer, setActiveDrawer] = useState('people');

  // null = watching main video; string = socketId/userId of peer being watched
  const [focusedStreamPeerId, setFocusedStreamPeerId] = useState(null);

  // Restore persisted video volume on mount
  const VIDEO_VOL_KEY = 'watch_party_video_volume';
  useEffect(() => {
    const saved = typeof window !== 'undefined' ? Number(localStorage.getItem(VIDEO_VOL_KEY) ?? 100) : 100;
    if (playerRef.current) playerRef.current.volume = saved / 100;
  }, []);

  const handleVideoVolumeChange = useCallback((val) => {
    if (playerRef.current) playerRef.current.volume = val / 100;
  }, []);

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

  // Mouse inactivity
  const handleUserActivity = () => {
    setShowOverlays(true);
    clearTimeout(mouseTimerRef.current);
    mouseTimerRef.current = setTimeout(() => {
      if (!activeDrawerRef.current) setShowOverlays(false);
    }, 3500);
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
      <div className="flex-1 h-full relative bg-black flex items-center justify-center min-w-0">

        {/* ─ Main movie player — controls restricted to Host only, hidden when focused on stream ─ */}
        <video
          ref={playerRef}
          src={videoUrl || undefined}
          controls={isHost}
          playsInline
          preload="auto"
          onLoadedMetadata={(e) => {
            try {
              const saved = localStorage.getItem('mytube_video_volume') ?? localStorage.getItem(VIDEO_VOL_KEY);
              if (saved !== null) e.target.volume = Math.max(0, Math.min(100, Number(saved))) / 100;
            } catch {}
          }}
          onPlay={(e) => {
            try {
              const saved = localStorage.getItem('mytube_video_volume') ?? localStorage.getItem(VIDEO_VOL_KEY);
              if (saved !== null) e.target.volume = Math.max(0, Math.min(100, Number(saved))) / 100;
            } catch {}
            if (isHost) handleHostPlay();
          }}
          onPause={() => {
            if (isHost) handleHostPause();
          }}
          onSeeked={() => {
            if (isHost) handleHostSeek();
          }}
          onVolumeChange={(e) => {
            try {
              if (!e.target.muted) {
                const vol = Math.round(e.target.volume * 100);
                localStorage.setItem('mytube_video_volume', vol);
                localStorage.setItem(VIDEO_VOL_KEY, vol);
              }
            } catch {}
          }}
          className="w-full h-full object-contain absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: isFocused ? 0 : 1,
            pointerEvents: isFocused || !isHost ? 'none' : 'auto',
            zIndex: isFocused ? 0 : 1,
          }}
        />

        {/* ─ Focused stream video — always in DOM, hidden when not watching stream ─ */}
        <video
          ref={focusStreamRef}
          autoPlay
          playsInline
          muted={isFocusingLocal} // mute local preview, not remote
          className="w-full h-full object-contain absolute inset-0 transition-opacity duration-300"
          style={{ opacity: isFocused ? 1 : 0, pointerEvents: isFocused ? 'auto' : 'none', zIndex: isFocused ? 1 : 0 }}
        />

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

        {/* Control Dock */}
        <div
          className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 transition-all duration-300"
          style={{
            opacity: showOverlays || activeDrawer ? 1 : 0,
            transform: `translateX(-50%) translateY(${showOverlays || activeDrawer ? 0 : 24}px)`,
            pointerEvents: showOverlays || activeDrawer ? 'auto' : 'none',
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
            onVideoVolumeChange={handleVideoVolumeChange}
            onChangeVideo={() => setIsChangeVideoOpen(true)}
          />
        </div>
      </div>

      {/* ── RIGHT DRAWER SIDEBAR ── */}
      <div
        className={`h-full bg-white z-40 flex flex-col border-l border-gray-200 shadow-2xl transition-all duration-300 ${
          activeDrawer ? 'w-80 sm:w-96' : 'w-0 border-l-0 overflow-hidden'
        }`}
      >
        {activeDrawer && (
          <>
            <div className="flex items-center border-b border-gray-100 shrink-0" style={{ height: 44 }}>
              <button
                onClick={() => setActiveDrawer('people')}
                className={`flex-1 h-full flex items-center justify-center space-x-1.5 text-[11px] font-bold tracking-wide transition-colors border-b-2 ${
                  activeDrawer === 'people'
                    ? 'border-red-600 text-red-600'
                    : 'border-transparent text-gray-400 hover:text-gray-700'
                }`}
              >
                <Users size={13} />
                <span>MEMBERS</span>
              </button>

              <button
                onClick={() => { setActiveDrawer('chat'); setHasUnreadMessages(false); }}
                className={`relative flex-1 h-full flex items-center justify-center space-x-1.5 text-[11px] font-bold tracking-wide transition-colors border-b-2 ${
                  activeDrawer === 'chat'
                    ? 'border-red-600 text-red-600'
                    : 'border-transparent text-gray-400 hover:text-gray-700'
                }`}
              >
                <MessageSquare size={13} />
                <span>CHAT</span>
                {hasUnreadMessages && activeDrawer !== 'chat' && (
                  <span className="absolute top-2.5 right-6 w-2 h-2 bg-red-600 rounded-full" />
                )}
              </button>

              <button
                onClick={() => setActiveDrawer(null)}
                className="w-10 h-full flex items-center justify-center text-gray-400 hover:text-gray-700 border-b-2 border-transparent transition-colors"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <div className="flex-1 min-h-0 overflow-hidden">
              {activeDrawer === 'people' && (
                <div className="h-full p-3">
                  <VideoCallGrid
                    participants={participants}
                    currentUser={user}
                    socketId={socketId}
                    localStream={localStream}
                    screenStream={screenStream}
                    remoteStreams={remoteStreams}
                    isMuted={isMuted}
                    isVideoOff={isVideoOff}
                    isScreenSharing={isScreenSharing}
                    activeSpeakerId={activeSpeakerId}
                    reactions={reactions}
                    focusedStreamPeerId={focusedStreamPeerId}
                    onFocusStream={handleFocusStream}
                  />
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
