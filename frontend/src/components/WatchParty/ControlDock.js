import React, { useState } from 'react';
import {
  Mic, MicOff, Video, VideoOff, Monitor, Smile,
  MessageSquare, Users, Disc, Share2, Check, PhoneOff,
  Volume2, VolumeX, Film,
} from 'lucide-react';

const VIDEO_VOL_KEY = 'watch_party_video_volume';

export default function ControlDock({
  isMuted, isVideoOff, isScreenSharing,
  isRecording, recordedTime, isHost, participantCount = 1,
  activeTab, hasUnreadMessages = false,
  onToggleMute, onToggleVideo, onToggleScreenShare,
  onSendReaction, onToggleRecording, onSelectTab, onLeaveCall,
  onVideoVolumeChange, onChangeVideo,
}) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showVolSlider, setShowVolSlider] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [videoVolume, setVideoVolume] = useState(() => {
    if (typeof window === 'undefined') return 100;
    try {
      const saved = localStorage.getItem('mytube_video_volume') ?? localStorage.getItem(VIDEO_VOL_KEY);
      return saved !== null ? Number(saved) : 100;
    } catch { return 100; }
  });

  const emojis = ['👍', '❤️', '🔥', '👏', '🎉', '😂', '😮'];

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  const handleCopyLink = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleVideoVolume = (val) => {
    setVideoVolume(val);
    try {
      localStorage.setItem('mytube_video_volume', val);
      localStorage.setItem(VIDEO_VOL_KEY, val);
    } catch {}
    onVideoVolumeChange?.(val);
  };

  const isVideoMuted = videoVolume === 0;
  const toggleVideoMute = () => handleVideoVolume(isVideoMuted ? 80 : 0);

  // ── Shared button style helpers ──────────────────────────────────────────────
  const btn = (active, danger) =>
    `flex items-center justify-center w-9 h-9 transition-colors duration-150 border ${
      danger
        ? 'bg-red-600 border-red-600 text-white hover:bg-red-700'
        : active
        ? 'bg-gray-900 border-gray-900 text-white'
        : 'bg-white border-gray-200 text-gray-600 hover:border-gray-400 hover:text-gray-900'
    }`;

  return (
    /* ── DOCK CONTAINER: sharp rectangle ── */
    <div
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 flex items-center bg-white border border-gray-200 shadow-xl"
      style={{ borderRadius: 8, padding: '6px 10px', gap: 6 }}
    >
      {/* ── VIDEO VOLUME ── */}
      <div className="relative">
        <button
          onClick={() => setShowVolSlider((p) => !p)}
          className={btn(showVolSlider) + ' rounded'}
          title="Video Volume"
          style={{ borderRadius: 4 }}
        >
          {isVideoMuted ? <VolumeX size={16} className="text-red-600" /> : <Volume2 size={16} />}
        </button>

        {showVolSlider && (
          <div
            className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-white border border-gray-200 shadow-lg px-4 py-3 flex flex-col space-y-2"
            style={{ borderRadius: 6, minWidth: 160 }}
          >
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">
              Video Volume
            </span>
            <div className="flex items-center space-x-2">
              <button
                onClick={toggleVideoMute}
                className="text-gray-500 hover:text-red-600 transition-colors shrink-0"
              >
                {isVideoMuted ? <VolumeX size={14} /> : <Volume2 size={14} />}
              </button>
              <input
                type="range"
                min="0"
                max="100"
                value={videoVolume}
                onChange={(e) => handleVideoVolume(Number(e.target.value))}
                className="flex-1 h-0.5 appearance-none cursor-pointer accent-red-600 bg-gray-200"
              />
              <span className="font-mono text-[11px] text-gray-600 w-8 text-right">
                {videoVolume}%
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="w-px h-5 bg-gray-200" />

      {/* ── MIC ── */}
      <button
        onClick={onToggleMute}
        className={btn(false, isMuted) + ' rounded'}
        style={{ borderRadius: 4 }}
        title={isMuted ? 'Unmute' : 'Mute'}
      >
        {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
      </button>

      {/* ── CAMERA ── */}
      <button
        onClick={onToggleVideo}
        className={btn(false, isVideoOff) + ' rounded'}
        style={{ borderRadius: 4 }}
        title={isVideoOff ? 'Camera On' : 'Camera Off'}
      >
        {isVideoOff ? <VideoOff size={16} /> : <Video size={16} />}
      </button>

      {/* ── SCREEN SHARE ── */}
      <button
        onClick={onToggleScreenShare}
        className={btn(isScreenSharing) + ' rounded'}
        style={{ borderRadius: 4 }}
        title={isScreenSharing ? 'Stop Sharing' : 'Share Screen'}
      >
        <Monitor size={16} />
      </button>

      {/* ── EMOJI PICKER ── */}
      <div className="relative">
        <button
          onClick={() => setShowEmojiPicker((p) => !p)}
          className={btn(showEmojiPicker) + ' rounded'}
          style={{ borderRadius: 4 }}
          title="React"
        >
          <Smile size={16} />
        </button>

        {showEmojiPicker && (
          <div
            className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-white border border-gray-200 shadow-lg flex items-center p-1.5 space-x-0.5"
            style={{ borderRadius: 6 }}
          >
            {emojis.map((e) => (
              <button
                key={e}
                onClick={() => {
                  onSendReaction(e);
                  setShowEmojiPicker(false);
                }}
                className="w-8 h-8 hover:bg-gray-100 text-lg flex items-center justify-center transition-transform hover:scale-125"
                style={{ borderRadius: 4 }}
              >
                {e}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="w-px h-5 bg-gray-200" />

      {/* ── RECORDING (host only) ── */}
      {isHost && (
        <button
          onClick={onToggleRecording}
          className={`flex items-center space-x-1.5 h-9 px-3 border text-xs font-bold tracking-wide transition-colors ${
            isRecording
              ? 'bg-red-50 border-red-300 text-red-700'
              : 'bg-white border-gray-200 text-gray-600 hover:border-gray-400'
          }`}
          style={{ borderRadius: 4 }}
        >
          <Disc size={13} className={isRecording ? 'text-red-600 animate-spin' : ''} />
          <span className="font-mono">{isRecording ? formatTime(recordedTime) : 'REC'}</span>
        </button>
      )}

      {/* ── COPY LINK ── */}
      <button
        onClick={handleCopyLink}
        className={btn(copiedLink) + ' rounded relative'}
        style={{ borderRadius: 4 }}
        title="Copy Party Link"
      >
        {copiedLink ? <Check size={16} className="text-green-600" /> : <Share2 size={16} />}
        {copiedLink && (
          <span
            className="absolute -top-9 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-[10px] font-bold px-2 py-1 whitespace-nowrap"
            style={{ borderRadius: 3 }}
          >
            Copied!
          </span>
        )}
      </button>

      {/* ── MEMBERS ── */}
      <button
        onClick={() => onSelectTab('people')}
        className={`relative flex items-center justify-center w-9 h-9 border transition-colors ${
          activeTab === 'people'
            ? 'bg-gray-900 border-gray-900 text-white'
            : 'bg-white border-gray-200 text-gray-600 hover:border-gray-400'
        }`}
        style={{ borderRadius: 4 }}
        title="Members"
      >
        <Users size={16} />
        {participantCount > 1 && (
          <span
            className="absolute -top-1.5 -right-1.5 bg-red-600 text-white text-[9px] font-bold min-w-[15px] h-[15px] flex items-center justify-center border border-white"
            style={{ borderRadius: 10 }}
          >
            {participantCount}
          </span>
        )}
      </button>

      {/* ── CHAT ── */}
      <button
        onClick={() => onSelectTab('chat')}
        className={`relative flex items-center justify-center w-9 h-9 border transition-colors ${
          activeTab === 'chat'
            ? 'bg-gray-900 border-gray-900 text-white'
            : 'bg-white border-gray-200 text-gray-600 hover:border-gray-400'
        }`}
        style={{ borderRadius: 4 }}
        title="Chat"
      >
        <MessageSquare size={16} />
        {hasUnreadMessages && activeTab !== 'chat' && (
          <span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-red-600 border border-white"
            style={{ borderRadius: 10 }}
          />
        )}
      </button>

      {/* Divider */}
      <div className="w-px h-5 bg-gray-200" />

      {/* ── LEAVE ── */}
      <button
        onClick={onLeaveCall}
        className="flex items-center space-x-1.5 h-9 px-3 bg-red-600 hover:bg-red-700 text-white text-xs font-bold border border-red-600 transition-colors"
        style={{ borderRadius: 4 }}
        title="Leave"
      >
        <PhoneOff size={14} />
        <span>Leave</span>
      </button>
    </div>
  );
}
