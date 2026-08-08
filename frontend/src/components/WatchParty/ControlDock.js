import React, { useState } from 'react';
import {
  Mic, MicOff, Video, VideoOff, Monitor, Smile,
  MessageSquare, Users, Disc, Share2, Check, PhoneOff,
} from 'lucide-react';

export default function ControlDock({
  isMuted, isVideoOff, isScreenSharing,
  isRecording, recordedTime, isHost, participantCount = 1,
  activeTab, hasUnreadMessages = false,
  onToggleMute, onToggleVideo, onToggleScreenShare,
  onSendReaction, onToggleRecording, onSelectTab, onLeaveCall,
}) {
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const emojis = ['👍', '❤️', '🔥', '👏', '🎉', '😂', '😮'];

  const formatTime = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  const handleCopyLink = () => {
    if (typeof window === 'undefined') return;
    navigator.clipboard.writeText(window.location.href);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const btn = (active, danger) =>
    `flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 transition-all duration-150 border shrink-0 ${
      danger
        ? 'bg-red-600 border-red-600 text-white hover:bg-red-700 shadow-md'
        : active
        ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-primary)] shadow-md'
        : 'bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] border-[var(--border-color)] text-[var(--text-primary)] shadow-sm'
    }`;

  return (
    <div
      className="flex flex-row md:flex-col items-center bg-[var(--card-bg)] backdrop-blur-xl border border-[var(--border-color)] shadow-2xl p-1.5 sm:p-2 space-x-1.5 md:space-x-0 space-y-0 md:space-y-2 rounded-full md:rounded-2xl select-none max-w-[95vw] md:max-h-[85vh] overflow-x-auto md:overflow-y-auto transition-all duration-200 scrollbar-none"
    >
      {/* ── MIC ── */}
      <button
        onClick={onToggleMute}
        className={btn(false, isMuted) + ' rounded-full md:rounded-xl'}
        title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
      >
        {isMuted ? <MicOff className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" /> : <Mic className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />}
      </button>

      {/* ── CAMERA ── */}
      <button
        onClick={onToggleVideo}
        className={btn(false, isVideoOff) + ' rounded-full md:rounded-xl'}
        title={isVideoOff ? 'Turn Camera On' : 'Turn Camera Off'}
      >
        {isVideoOff ? <VideoOff className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" /> : <Video className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />}
      </button>

      {/* ── SCREEN SHARE ── */}
      <button
        onClick={onToggleScreenShare}
        className={btn(isScreenSharing) + ' rounded-full md:rounded-xl'}
        title={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
      >
        <Monitor className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />
      </button>

      {/* ── EMOJI REACTION PICKER ── */}
      <div className="relative">
        <button
          onClick={() => setShowEmojiPicker((p) => !p)}
          className={btn(showEmojiPicker) + ' rounded-full md:rounded-xl'}
          title="React with Emoji"
        >
          <Smile className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />
        </button>

        {showEmojiPicker && (
          <div
            className="absolute bottom-12 md:bottom-auto md:left-14 md:top-0 left-1/2 -translate-x-1/2 md:translate-x-0 bg-[var(--card-bg)] backdrop-blur-xl border border-[var(--border-color)] shadow-2xl flex items-center p-1.5 sm:p-2 space-x-1 rounded-xl sm:rounded-2xl z-50 animate-fade-in"
          >
            {emojis.map((e) => (
              <button
                key={e}
                onClick={() => {
                  onSendReaction(e);
                  setShowEmojiPicker(false);
                }}
                className="w-7 h-7 sm:w-8 sm:h-8 hover:bg-[var(--bg-secondary)] text-base sm:text-lg flex items-center justify-center transition-transform hover:scale-125 rounded-lg sm:rounded-xl"
              >
                {e}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="w-px md:w-6 h-5 md:h-px bg-[var(--border-color)] shrink-0" />

      {/* ── RECORDING (Host only) ── */}
      {isHost && (
        <button
          onClick={onToggleRecording}
          className={`flex flex-col items-center justify-center w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 border text-[9px] sm:text-[10px] font-bold tracking-wide transition-all rounded-full md:rounded-xl shrink-0 ${
            isRecording
              ? 'bg-red-50 dark:bg-red-950/50 border-red-300 dark:border-red-600 text-red-700 dark:text-red-400 shadow-sm'
              : 'bg-[var(--bg-secondary)] border-[var(--border-color)] text-[var(--text-primary)] hover:border-red-600 hover:text-red-600 shadow-sm'
          }`}
          title={isRecording ? 'Stop Recording' : 'Start Session Recording'}
        >
          <Disc className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isRecording ? 'text-red-600 animate-spin' : ''}`} />
          <span className="font-mono text-[8px] sm:text-[9px] mt-0.5">{isRecording ? formatTime(recordedTime) : 'REC'}</span>
        </button>
      )}

      {/* ── COPY LINK ── */}
      <button
        onClick={handleCopyLink}
        className={btn(copiedLink) + ' rounded-full md:rounded-xl relative'}
        title="Copy Party Invitation Link"
      >
        {copiedLink ? <Check className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5 text-green-600" /> : <Share2 className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />}
        {copiedLink && (
          <span
            className="absolute bottom-12 md:bottom-auto md:left-14 md:top-1 left-1/2 -translate-x-1/2 md:translate-x-0 bg-[var(--text-primary)] text-[var(--bg-primary)] text-[10px] font-bold px-2 py-1 whitespace-nowrap rounded-lg shadow-md"
          >
            Copied!
          </span>
        )}
      </button>

      {/* ── MEMBERS DRAWER ── */}
      <button
        onClick={() => onSelectTab('people')}
        className={`relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 border transition-all rounded-full md:rounded-xl shrink-0 ${
          activeTab === 'people'
            ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-primary)] shadow-md'
            : 'bg-[var(--bg-secondary)] border-[var(--border-color)] text-[var(--text-primary)] hover:border-red-600 hover:text-red-600 shadow-sm'
        }`}
        title="Members List"
      >
        <Users className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />
        {participantCount > 1 && (
          <span
            className="absolute -top-1 -right-1 bg-red-600 text-white text-[8px] sm:text-[9px] font-bold min-w-[14px] sm:min-w-[16px] h-[14px] sm:h-[16px] flex items-center justify-center rounded-full border border-[var(--bg-primary)]"
          >
            {participantCount}
          </span>
        )}
      </button>

      {/* ── CHAT DRAWER ── */}
      <button
        onClick={() => onSelectTab('chat')}
        className={`relative flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 border transition-all rounded-full md:rounded-xl shrink-0 ${
          activeTab === 'chat'
            ? 'bg-[var(--text-primary)] border-[var(--text-primary)] text-[var(--bg-primary)] shadow-md'
            : 'bg-[var(--bg-secondary)] border-[var(--border-color)] text-[var(--text-primary)] hover:border-red-600 hover:text-red-600 shadow-sm'
        }`}
        title="Room Chat"
      >
        <MessageSquare className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />
        {hasUnreadMessages && activeTab !== 'chat' && (
          <span
            className="absolute -top-1 -right-1 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-red-600 rounded-full border border-[var(--bg-primary)] animate-pulse"
          />
        )}
      </button>

      <div className="w-px md:w-6 h-5 md:h-px bg-[var(--border-color)] shrink-0" />

      {/* ── LEAVE PARTY ── */}
      <button
        onClick={onLeaveCall}
        className="flex items-center justify-center w-8 h-8 sm:w-9 sm:h-9 md:w-10 md:h-10 bg-red-600 hover:bg-red-700 text-white border border-red-600 shadow-md transition-all rounded-full md:rounded-xl shrink-0"
        title="Leave Watch Party"
      >
        <PhoneOff className="w-4 h-4 sm:w-4 sm:h-4 md:w-5 md:h-5" />
      </button>
    </div>
  );
}
