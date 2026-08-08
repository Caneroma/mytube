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
          className={`relative group w-full aspect-video overflow-hidden bg-black transition-all duration-200 ${
            isMicSpeaking ? 'ring-2 ring-emerald-500 shadow-[0_0_20px_rgba(34,197,94,0.8)]' : ''
          }`}
          style={{ borderRadius: 6, ...speakingStyle }}
        >
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          {/* Top Badges */}
          <div className="absolute top-2 left-2 flex items-center space-x-1.5 z-10">
            {isMicSpeaking && (
              <div
                className="bg-emerald-500 text-white px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase shadow flex items-center space-x-1 animate-pulse"
                style={{ borderRadius: 3 }}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-white" />
                <span>Speaking</span>
              </div>
            )}
            {isScreenSharing && (
              <div
                className="bg-red-600 text-white px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase shadow"
                style={{ borderRadius: 2 }}
              >
                Screen Share
              </div>
            )}
          </div>

          {/* Top Right Focus / Maximize Stream Button */}
          {onFocusStream && (
            <button
              onClick={() => onFocusStream(userId)}
              className={`absolute top-2 right-2 px-2.5 py-1 text-[10px] font-bold tracking-wide transition-all shadow flex items-center space-x-1 border z-20 ${
                isFocused
                  ? 'bg-red-600 border-red-600 text-white shadow-lg'
                  : 'bg-black/75 hover:bg-black border-white/20 text-white hover:border-red-600'
              }`}
              style={{ borderRadius: 6 }}
              title={isFocused ? 'Minimize Stream / Return to Grid' : 'Maximize Stream'}
            >
              {isFocused ? <Minimize2 size={11} /> : <Maximize2 size={11} />}
              <span>{isFocused ? 'Minimize' : 'Maximize'}</span>
            </button>
          )}

          {/* Bottom Bar: Name on LEFT, Quick Mute + Mic Status on RIGHT */}
          <div className="absolute bottom-0 left-0 right-0 flex items-center justify-between px-2.5 py-1.5 bg-gradient-to-t from-black/80 to-transparent z-10">
            <span className="text-white text-[11px] font-semibold truncate pr-1">
              {name}
              {isLocal && <span className="text-red-400 ml-1 font-bold">YOU</span>}
            </span>

            <div className="flex items-center space-x-1.5 shrink-0">
              {!isLocal && (
                <button
                  onClick={toggleLocalMute}
                  className={`p-1 rounded transition-all ${
                    localMuted
                      ? 'bg-red-600 text-white'
                      : 'bg-black/60 hover:bg-black/90 text-white/90 border border-white/20'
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
          className={`group w-full h-11 flex items-center justify-between px-3 bg-[var(--card-bg)] border transition-all duration-200 ${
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
