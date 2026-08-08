import { useState, useRef } from 'react';

export function usePlayerGestures({ onRewind, onSkip, onToggleControls }) {
  const [ripple, setRipple] = useState(null); // { type: 'rewind' | 'skip', id: Date.now() }
  const lastTapRef = useRef({ time: 0, x: 0 });
  const singleTapTimerRef = useRef(null);

  const handleTouchEnd = (e) => {
    const touch = e.changedTouches[0];
    if (!touch) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const tapX = touch.clientX - rect.left;
    const isRightHalf = tapX > rect.width / 2;

    const now = Date.now();
    const timeDiff = now - lastTapRef.current.time;

    if (timeDiff < 300) {
      // Double tap detected
      if (singleTapTimerRef.current) {
        clearTimeout(singleTapTimerRef.current);
        singleTapTimerRef.current = null;
      }
      if (isRightHalf) {
        onSkip?.();
        setRipple({ type: 'skip', id: Date.now() });
      } else {
        onRewind?.();
        setRipple({ type: 'rewind', id: Date.now() });
      }
      setTimeout(() => setRipple(null), 800);
      lastTapRef.current = { time: 0, x: 0 };
    } else {
      // Single tap candidate
      lastTapRef.current = { time: now, x: tapX };
      singleTapTimerRef.current = setTimeout(() => {
        onToggleControls?.();
        singleTapTimerRef.current = null;
      }, 300);
    }
  };

  return {
    ripple,
    gestureHandlers: {
      onTouchEnd: handleTouchEnd,
    },
  };
}
