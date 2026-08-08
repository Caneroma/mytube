import React, {
  useState, useEffect, useRef, useImperativeHandle, forwardRef, useCallback
} from 'react';
import PlayerControls from './PlayerControls';
import UpNextOverlay from './UpNextOverlay';
import { usePlayerGestures } from '../../lib/usePlayerGestures';
import { Play, Pause } from 'lucide-react';

const CustomVideoPlayer = forwardRef(function CustomVideoPlayer(props, ref) {
  const {
    src,
    poster,
    autoPlay = false,
    onEnded,
    nextVideo,
    watchPartyProps,
    className = '',
  } = props;

  const videoRef = useRef(null);
  const containerRef = useRef(null);

  // Expose the raw video DOM node and helper methods to forwarded ref
  useImperativeHandle(ref, () => ({
    get current() { return videoRef.current; },
    get videoElement() { return videoRef.current; },
    captureStream: () => videoRef.current?.captureStream?.() || videoRef.current?.mozCaptureStream?.(),
    play: () => videoRef.current?.play(),
    pause: () => videoRef.current?.pause(),
    get currentTime() { return videoRef.current?.currentTime || 0; },
    set currentTime(val) { if (videoRef.current) videoRef.current.currentTime = val; },
    get paused() { return videoRef.current?.paused ?? true; },
  }));

  // Internal state
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(() => {
    if (typeof window === 'undefined') return 1;
    try {
      const saved = localStorage.getItem('mytube_player_volume') ?? localStorage.getItem('watch_party_video_volume') ?? localStorage.getItem('watch_party_main_video_vol');
      return saved !== null ? Math.max(0, Math.min(100, Number(saved))) / 100 : 1;
    } catch { return 1; }
  });
  const [isMuted, setIsMuted] = useState(() => {
    if (typeof window === 'undefined') return false;
    try {
      return localStorage.getItem('mytube_player_muted') === 'true';
    } catch { return false; }
  });
  const [playbackRate, setPlaybackRate] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showControls, setShowControls] = useState(true);
  const [showUpNext, setShowUpNext] = useState(false);

  const [playPauseIndicator, setPlayPauseIndicator] = useState(null);

  const controlsTimeoutRef = useRef(null);

  const isWatchParty = watchPartyProps?.isWatchParty;
  const isHost = watchPartyProps?.isHost ?? true;
  const canControlPlayback = !isWatchParty || isHost;

  // Synchronize audio volume and muted properties on raw HTML5 video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = volume;
      videoRef.current.muted = isMuted;
    }
  }, [src, volume, isMuted]);

  const resetControlsTimer = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    controlsTimeoutRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setShowControls(false);
      }
    }, 3000);
  }, []);

  const handleMouseMove = () => {
    resetControlsTimer();
  };

  const handleMouseLeave = () => {
    if (videoRef.current && !videoRef.current.paused) {
      setShowControls(false);
    }
  };

  // Skip & Rewind callbacks
  const handleRewind = useCallback(() => {
    if (!canControlPlayback || !videoRef.current) return;
    const nextTime = Math.max(0, videoRef.current.currentTime - 10);
    videoRef.current.currentTime = nextTime;
    setCurrentTime(nextTime);
    if (watchPartyProps?.onSeek) watchPartyProps.onSeek(nextTime);
  }, [canControlPlayback, watchPartyProps]);

  const handleSkip = useCallback(() => {
    if (!canControlPlayback || !videoRef.current) return;
    const nextTime = Math.min(duration || 1000, videoRef.current.currentTime + 10);
    videoRef.current.currentTime = nextTime;
    setCurrentTime(nextTime);
    if (watchPartyProps?.onSeek) watchPartyProps.onSeek(nextTime);
  }, [canControlPlayback, duration, watchPartyProps]);

  const handlePlayPause = useCallback(() => {
    if (!canControlPlayback || !videoRef.current) return;
    if (videoRef.current.paused) {
      videoRef.current.play().catch(console.error);
      if (watchPartyProps?.onPlay) watchPartyProps.onPlay();
      setPlayPauseIndicator('play');
    } else {
      videoRef.current.pause();
      if (watchPartyProps?.onPause) watchPartyProps.onPause();
      setPlayPauseIndicator('pause');
    }
    setTimeout(() => setPlayPauseIndicator(null), 600);
  }, [canControlPlayback, watchPartyProps]);

  const handleContainerClick = (e) => {
    e.stopPropagation();
    // Ignore clicks on control buttons, range inputs, menus
    if (e.target.closest('button, input, select, textarea, a, .pointer-events-auto')) return;
    handlePlayPause();
    resetControlsTimer();
  };

  const handleSeek = (newTime) => {
    if (!canControlPlayback || !videoRef.current) return;
    videoRef.current.currentTime = newTime;
    setCurrentTime(newTime);
    if (watchPartyProps?.onSeek) watchPartyProps.onSeek(newTime);
  };

  const handleVolumeChange = (newVol) => {
    if (!videoRef.current) return;
    const clampedVol = Math.max(0, Math.min(1, newVol));
    setVolume(clampedVol);
    videoRef.current.volume = clampedVol;
    const muted = clampedVol === 0;
    setIsMuted(muted);
    videoRef.current.muted = muted;
    try {
      const volPercent = Math.round(clampedVol * 100);
      localStorage.setItem('mytube_player_volume', String(volPercent));
      localStorage.setItem('watch_party_video_volume', String(volPercent));
      localStorage.setItem('watch_party_main_video_vol', String(volPercent));
      localStorage.setItem('mytube_player_muted', String(muted));
    } catch {}
  };

  const handleToggleMute = () => {
    if (!videoRef.current) return;
    const nextMute = !isMuted;
    setIsMuted(nextMute);
    videoRef.current.muted = nextMute;
    try {
      localStorage.setItem('mytube_player_muted', String(nextMute));
    } catch {}
  };

  const handleRateChange = (rate) => {
    if (!videoRef.current) return;
    setPlaybackRate(rate);
    videoRef.current.playbackRate = rate;
  };

  const handleToggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Touch gesture hook
  const { ripple, gestureHandlers } = usePlayerGestures({
    onRewind: handleRewind,
    onSkip: handleSkip,
    onToggleControls: () => setShowControls((p) => !p),
  });

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      if (!containerRef.current?.contains(document.activeElement) && document.activeElement !== document.body) return;

      switch (e.key.toLowerCase()) {
        case ' ':
        case 'k':
          e.preventDefault();
          handlePlayPause();
          break;
        case 'j':
        case 'arrowleft':
          e.preventDefault();
          handleRewind();
          break;
        case 'l':
        case 'arrowright':
          e.preventDefault();
          handleSkip();
          break;
        case 'm':
          e.preventDefault();
          handleToggleMute();
          break;
        case 'f':
          e.preventDefault();
          handleToggleFullscreen();
          break;
        default:
          break;
      }
      resetControlsTimer();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlePlayPause, handleRewind, handleSkip, resetControlsTimer]);

  // Fullscreen change listener
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  return (
    <div
      ref={containerRef}
      onClick={handleContainerClick}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      {...gestureHandlers}
      className={`relative w-full aspect-video bg-black rounded-xl sm:rounded-2xl overflow-hidden shadow-2xl select-none group cursor-pointer ${className}`}
    >
      {/* HTML5 Video Element */}
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        autoPlay={autoPlay}
        playsInline
        preload="auto"
        crossOrigin="anonymous"
        onWaiting={() => setIsLoading(true)}
        onCanPlay={() => {
          if (videoRef.current) {
            videoRef.current.volume = volume;
            videoRef.current.muted = isMuted;
          }
          setIsLoading(false);
        }}
        onPlaying={() => {
          if (videoRef.current) {
            videoRef.current.volume = volume;
            videoRef.current.muted = isMuted;
          }
          setIsLoading(false);
          setIsPlaying(true);
        }}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={() => {
          if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
        }}
        onLoadedMetadata={() => {
          if (videoRef.current) {
            videoRef.current.volume = volume;
            videoRef.current.muted = isMuted;
            setDuration(videoRef.current.duration);
            setIsLoading(false);
          }
        }}
        onVolumeChange={(e) => {
          if (e.target) {
            try {
              const volPercent = Math.round(e.target.volume * 100);
              localStorage.setItem('mytube_player_volume', String(volPercent));
              localStorage.setItem('watch_party_video_volume', String(volPercent));
              localStorage.setItem('watch_party_main_video_vol', String(volPercent));
              localStorage.setItem('mytube_player_muted', String(e.target.muted));
            } catch {}
          }
        }}
        onEnded={() => {
          setIsPlaying(false);
          if (nextVideo) setShowUpNext(true);
          if (onEnded) onEnded();
        }}
        className="w-full h-full object-contain cursor-pointer"
      />

      {/* Center Screen Play/Pause Feedback Indicator */}
      {playPauseIndicator && (
        <div className="absolute inset-0 flex items-center justify-center z-30 pointer-events-none animate-fade-in">
          <div className="bg-black/70 backdrop-blur-md p-5 rounded-full text-white shadow-2xl animate-scale-up">
            {playPauseIndicator === 'play' ? (
              <Play className="w-10 h-10 fill-current ml-1" />
            ) : (
              <Pause className="w-10 h-10 fill-current" />
            )}
          </div>
        </div>
      )}

      {/* Loading Spinner */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-20 pointer-events-none">
          <div className="w-12 h-12 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Mobile Double Tap Ripple Overlays */}
      {ripple && (
        <div
          className={`absolute top-0 bottom-0 w-1/2 flex items-center justify-center bg-white/10 z-20 pointer-events-none animate-ping ${
            ripple.type === 'rewind' ? 'left-0 rounded-r-full' : 'right-0 rounded-l-full'
          }`}
        >
          <span className="text-white font-bold text-lg bg-black/60 px-4 py-2 rounded-full backdrop-blur-md">
            {ripple.type === 'rewind' ? '10s ⏪' : '⏩ 10s'}
          </span>
        </div>
      )}

      {/* Up Next Overlay on Video End */}
      {showUpNext && (
        <UpNextOverlay
          nextVideo={nextVideo}
          onCancel={() => setShowUpNext(false)}
        />
      )}

      {/* Control Bar */}
      <div
        className={`transition-opacity duration-300 ${
          showControls || !isPlaying ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <PlayerControls
          isPlaying={isPlaying}
          currentTime={currentTime}
          duration={duration}
          volume={volume}
          isMuted={isMuted}
          playbackRate={playbackRate}
          isFullscreen={isFullscreen}
          watchPartyProps={watchPartyProps}
          onPlayPause={handlePlayPause}
          onRewind={handleRewind}
          onSkip={handleSkip}
          onSeek={handleSeek}
          onVolumeChange={handleVolumeChange}
          onToggleMute={handleToggleMute}
          onRateChange={handleRateChange}
          onToggleFullscreen={handleToggleFullscreen}
        />
      </div>
    </div>
  );
});

export default CustomVideoPlayer;
