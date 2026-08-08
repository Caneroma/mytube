import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { Play, X } from 'lucide-react';

export default function UpNextOverlay({ nextVideo, onCancel, onPlayNow }) {
  const router = useRouter();
  const [countdown, setCountdown] = useState(5);

  useEffect(() => {
    if (!nextVideo) return;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          if (onPlayNow) onPlayNow();
          else router.push(`/watch/${nextVideo.id}`);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [nextVideo, onPlayNow, router]);

  if (!nextVideo) return null;

  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const thumb = nextVideo.thumbnail_path
    ? (nextVideo.thumbnail_path.startsWith('http') ? nextVideo.thumbnail_path : `${API}/${nextVideo.thumbnail_path}`)
    : null;

  return (
    <div className="absolute inset-0 bg-black/85 backdrop-blur-md z-40 flex flex-col items-center justify-center p-6 text-white text-center animate-fade-in">
      <p className="text-xs font-semibold uppercase tracking-wider text-gray-300 mb-2">Up Next in {countdown}s</p>
      
      <div className="flex flex-col sm:flex-row items-center gap-4 bg-white/10 border border-white/15 p-4 rounded-2xl max-w-md w-full my-4">
        {thumb && (
          <img src={thumb} alt={nextVideo.title} className="w-32 aspect-video object-cover rounded-xl shrink-0" />
        )}
        <div className="flex flex-col text-left min-w-0 flex-1">
          <h3 className="font-semibold text-sm line-clamp-2 leading-snug">{nextVideo.title}</h3>
          <span className="text-xs text-gray-400 mt-1">{nextVideo.users?.channel_name || nextVideo.users?.name || 'MyTube Channel'}</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => {
            if (onPlayNow) onPlayNow();
            else router.push(`/watch/${nextVideo.id}`);
          }}
          className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-full font-medium text-sm transition-transform active:scale-95 shadow-lg"
        >
          <Play className="w-4 h-4 fill-current" />
          Play Now
        </button>
        <button
          onClick={onCancel}
          className="flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white px-4 py-2.5 rounded-full font-medium text-sm transition-colors"
        >
          <X className="w-4 h-4" />
          Cancel
        </button>
      </div>
    </div>
  );
}
