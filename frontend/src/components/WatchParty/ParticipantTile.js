import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Volume2, VolumeX, Maximize2, Minimize2 } from 'lucide-react';

const VOL_STORAGE_KEY = 'watch_party_user_volumes';

export default function ParticipantTile({
  participant,
  stream,
  isLocal = false,
  isActiveSpeaker = false,
  reactions = [],
  isFocused = false,
  onFocusStream,
}) {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const userId = participant?.socketId || participant?.id;

  const [volume, setVolume] = useState(() => {
    if (typeof window === 'undefined' || !userId) return 100;
    try {
      const saved = localStorage.getItem(VOL_STORAGE_KEY);
      if (saved) {
        const p = JSON.parse(saved);
        if (p[userId] !== undefined) return Number(p[userId]);
      }
    } catch {}
    return 100;
  });

  const [localMuted, setLocalMuted] = useState(false);

  const name = participant?.name || (isLocal ? 'You' : 'Guest');
  const avatarUrl = participant?.avatarUrl;
  const isMuted = participant?.isMuted;
  const isVideoOff = participant?.isVideoOff ?? true;
  const isScreenSharing = Boolean(participant?.isScreenSharing);

  const hasLiveVideoTrack = Boolean(
    stream?.getVideoTracks?.()?.length > 0 &&
      stream.getVideoTracks()[0].readyState === 'live'
  );

  const showAsVideoTile = isScreenSharing || (!isVideoOff && hasLiveVideoTrack);

  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch(() => {});
    }
  }, [stream, showAsVideoTile, isScreenSharing]);

  useEffect(() => {
    if (!audioRef.current || isLocal || !stream) return;
    if (audioRef.current.srcObject !== stream) audioRef.current.srcObject = stream;
    audioRef.current.volume = localMuted ? 0 : volume / 100;

    const playAudio = () => {
      if (audioRef.current) {
        audioRef.current.play().catch((e) => {
          if (e.name !== 'AbortError') console.warn('[Audio play warning]:', e.message);
        });
      }
    };

    playAudio();

    const unlock = () => {
      playAudio();
      window.removeEventListener('click', unlock);
      window.removeEventListener('keydown', unlock);
    };

    window.addEventListener('click', unlock);
    window.addEventListener('keydown', unlock);

    return () => {
      window.removeEventListener('click', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [stream, isLocal, volume, localMuted]);

  const applyVolume = (val) => {
    const v = Math.max(0, Math.min(100, val));
    setVolume(v);
    if (audioRef.current) audioRef.current.volume = localMuted ? 0 : v / 100;
    try {
      const saved = localStorage.getItem(VOL_STORAGE_KEY);
      const p = saved ? JSON.parse(saved) : {};
      p[userId] = v;
      localStorage.setItem(VOL_STORAGE_KEY, JSON.stringify(p));
    } catch {}
  };

  const toggleLocalMute = () => {
    const next = !localMuted;
    setLocalMuted(next);
    if (audioRef.current) audioRef.current.volume = next ? 0 : volume / 100;
  };

  const isMicSpeaking = isActiveSpeaker && !isScreenSharing;

  const speakingStyle = isMicSpeaking
    ? {
        border: '2px solid #22c55e',
        boxShadow: '0 0 18px rgba(34, 197, 94, 0.85), inset 0 0 8px rgba(34, 197, 94, 0.25)',
      }
    : {};

  return (
    <div className="w-full">
      {!isLocal && <audio ref={audioRef} autoPlay playsInline />}

      {showAsVideoTile ? (
        /* ── ENLARGED VIDEO TILE IN MEMBERS LIST / GRID ── */
        <div
          onClick={(e) => {
            if (e.target.closest('button, input, select, a')) return;
            if (onFocusStream) onFocusStream(userId);
          }}
          className={`relative group w-full aspect-video overflow-hidden bg-black transition-all duration-200 cursor-pointer ${
            isMicSpeaking ? 'ring-2 ring-emerald-500 shadow-[0_0_20px_rgba(34,197,94,0.8)]' : ''
          }`}
          style={{ borderRadius: 6, ...speakingStyle }}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover pointer-events-none"
          />

          {/* Hover Maximize Arrows Overlay */}
          <div className="absolute inset-0 bg-black/30 group-hover:bg-transparent transition-colors z-10 flex items-center justify-center pointer-events-none">
            <Maximize2 size={26} className="text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-md" />
          </div>

          {/* Bottom Bar: Name on LEFT with Fading Black Background */}
          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-3 py-2 bg-gradient-to-t from-black/95 via-black/60 to-transparent z-20">
            <span className="text-white text-xs font-semibold truncate pr-2 drop-shadow">
              {name}
              {isLocal && <span className="text-red-400 ml-1.5 font-bold text-[11px]">(You)</span>}
            </span>

            <div className="flex items-center space-x-1.5 shrink-0 pointer-events-auto">
              {!isLocal && (
                <button
                  onClick={toggleLocalMute}
                  className={`p-1 rounded-lg transition-all ${
                    localMuted
                      ? 'bg-red-600 text-white'
                      : 'bg-black/70 hover:bg-black text-white/90 border border-white/20'
                  }`}
                  title={localMuted ? 'Unmute Participant Audio' : 'Mute Participant Audio'}
                >
                  {localMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                </button>
              )}

              <div
                className={`flex items-center justify-center w-5 h-5 rounded-full ${
                  isMuted ? 'bg-red-600 text-white' : 'bg-emerald-500/20 text-emerald-400'
                }`}
              >
                {isMuted ? <MicOff size={11} /> : <Mic size={11} />}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ── COMPACT MEMBER ROW ── */
        <div
          onClick={(e) => {
            if (e.target.closest('button, input, select, a')) return;
            if (onFocusStream) onFocusStream(userId);
          }}
          className={`group w-full h-11 flex items-center justify-between px-3 bg-[var(--card-bg)] border transition-all duration-200 cursor-pointer hover:border-red-500/50 ${
            isMicSpeaking ? 'ring-2 ring-emerald-500 border-emerald-500 shadow-[0_0_15px_rgba(34,197,94,0.6)]' : 'border-[var(--border-color)]'
          }`}
          style={{ borderRadius: 8, ...speakingStyle }}
        >
          <div className="flex items-center space-x-2.5 min-w-0">
            <div
              className={`w-2 h-2 rounded-full shrink-0 transition-colors ${
                isMicSpeaking ? 'bg-emerald-500 animate-ping' : 'bg-[var(--border-color)]'
              }`}
            />

            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={name}
                className="w-6 h-6 object-cover shrink-0 border border-[var(--border-color)]"
                style={{ borderRadius: 6 }}
              />
            ) : (
              <div
                className="w-6 h-6 bg-[var(--bg-secondary)] text-[var(--text-primary)] font-bold text-[10px] flex items-center justify-center border border-[var(--border-color)] shrink-0"
                style={{ borderRadius: 6 }}
              >
                {name.charAt(0).toUpperCase()}
              </div>
            )}

            <span className="text-xs font-medium text-[var(--text-primary)] truncate">{name}</span>
            {isLocal && <span className="text-[10px] text-red-600 font-bold shrink-0">YOU</span>}
          </div>

          <div className="flex items-center space-x-1.5 shrink-0">
            {!isLocal && (
              <button
                onClick={toggleLocalMute}
                className={`p-1 rounded-lg transition-colors ${
                  localMuted
                    ? 'bg-red-600 text-white'
                    : 'bg-[var(--bg-secondary)] hover:bg-[var(--border-color)] text-[var(--text-primary)] border border-[var(--border-color)]'
                }`}
                title={localMuted ? 'Unmute Participant Audio' : 'Mute Participant Audio'}
              >
                {localMuted ? <VolumeX size={12} /> : <Volume2 size={12} />}
              </button>
            )}

            <div
              className={`p-1 rounded-full ${
                isMuted ? 'bg-red-600 text-white' : 'bg-emerald-500/20 text-emerald-600'
              }`}
            >
              {isMuted ? <MicOff size={11} /> : <Mic size={11} />}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
