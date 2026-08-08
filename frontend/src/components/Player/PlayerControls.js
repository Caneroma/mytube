import React, { useState } from 'react';
import {
  Play, Pause, RotateCcw, RotateCw, Volume2, VolumeX, Maximize, Minimize, Settings
} from 'lucide-react';

export default function PlayerControls({
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  playbackRate,
  isFullscreen,
  watchPartyProps,
  onPlayPause,
  onRewind,
  onSkip,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onRateChange,
  onToggleFullscreen,
}) {
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);

  const formatTime = (seconds) => {
    if (!seconds || isNaN(seconds)) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const isWatchParty = watchPartyProps?.isWatchParty;
  const isHost = watchPartyProps?.isHost ?? true;
  const canControlPlayback = !isWatchParty || isHost;

  const speeds = [0.5, 0.75, 1, 1.25, 1.5, 2];

  return (
    <div className="absolute bottom-0 left-0 right-0 z-30 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 text-white transition-opacity duration-300">
      {/* Time Scrub Bar */}
      <div className="flex items-center gap-2 mb-2 group/scrub">
        <input
          type="range"
          min="0"
          max={duration || 100}
          step="0.1"
          value={currentTime || 0}
          disabled={!canControlPlayback}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="w-full h-1 group-hover/scrub:h-1.5 appearance-none bg-white/30 rounded cursor-pointer accent-red-600 focus:outline-none transition-all"
          style={{
            background: `linear-gradient(to right, #dc2626 ${
              ((currentTime || 0) / (duration || 1)) * 100
            }%, rgba(255,255,255,0.3) ${((currentTime || 0) / (duration || 1)) * 100}%)`,
          }}
        />
      </div>

      {/* Control Actions Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Play / Pause */}
          <button
            onClick={onPlayPause}
            disabled={!canControlPlayback}
            className={`p-1.5 rounded-full transition-colors ${
              canControlPlayback ? 'hover:bg-white/20 active:scale-95' : 'opacity-50 cursor-not-allowed'
            }`}
            title={canControlPlayback ? (isPlaying ? 'Pause (K)' : 'Play (K)') : 'Playback controlled by Host'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          {/* -10s Rewind */}
          <button
            onClick={onRewind}
            disabled={!canControlPlayback}
            className="p-1.5 hover:bg-white/20 rounded-full transition-colors hidden sm:flex items-center justify-center"
            title="Rewind 10s (J)"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          {/* +10s Skip */}
          <button
            onClick={onSkip}
            disabled={!canControlPlayback}
            className="p-1.5 hover:bg-white/20 rounded-full transition-colors hidden sm:flex items-center justify-center"
            title="Forward 10s (L)"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          {/* Volume Control */}
          <div className="flex items-center gap-1.5 group/vol">
            <button
              onClick={onToggleMute}
              className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
              title={isMuted ? 'Unmute (M)' : 'Mute (M)'}
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="w-5 h-5" />
              ) : (
                <Volume2 className="w-5 h-5" />
              )}
            </button>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={isMuted ? 0 : volume}
              onChange={(e) => onVolumeChange(Number(e.target.value))}
              className="w-14 sm:w-20 h-1 appearance-none bg-white/30 rounded cursor-pointer accent-red-600"
            />
          </div>

          {/* Time Display */}
          <span className="text-xs font-mono text-gray-200 select-none ml-1">
            {formatTime(currentTime)} / {formatTime(duration)}
          </span>
        </div>

        {/* Right Section: Speed & Fullscreen */}
        <div className="flex items-center gap-2 relative">
          {/* Playback Speed Menu */}
          <div className="relative">
            <button
              onClick={() => setShowSpeedMenu((p) => !p)}
              className="p-1.5 hover:bg-white/20 rounded-full text-xs font-medium transition-colors flex items-center gap-1"
              title="Playback Speed"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">{playbackRate}x</span>
            </button>

            {showSpeedMenu && (
              <div className="absolute bottom-10 right-0 bg-black/90 backdrop-blur-md border border-white/20 rounded-xl py-1 w-28 text-xs z-50 shadow-xl">
                <div className="px-3 py-1 font-semibold text-gray-400 border-b border-white/10">Speed</div>
                {speeds.map((spd) => (
                  <button
                    key={spd}
                    onClick={() => {
                      onRateChange(spd);
                      setShowSpeedMenu(false);
                    }}
                    className={`w-full px-3 py-1.5 text-left hover:bg-white/20 transition-colors flex items-center justify-between ${
                      playbackRate === spd ? 'text-red-500 font-bold' : 'text-gray-200'
                    }`}
                  >
                    <span>{spd}x</span>
                    {playbackRate === spd && <span>✓</span>}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Fullscreen Toggle */}
          <button
            onClick={onToggleFullscreen}
            className="p-1.5 hover:bg-white/20 rounded-full transition-colors"
            title={isFullscreen ? 'Exit Fullscreen (F)' : 'Fullscreen (F)'}
          >
            {isFullscreen ? <Minimize className="w-5 h-5" /> : <Maximize className="w-5 h-5" />}
          </button>
        </div>
      </div>
    </div>
  );
}
