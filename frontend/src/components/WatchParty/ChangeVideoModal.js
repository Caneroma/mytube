import React, { useState, useEffect } from 'react';
import { Search, X, Film, Check, Play, Loader2 } from 'lucide-react';
import axiosInstance from '../../lib/axiosInstance';

export default function ChangeVideoModal({ isOpen, onClose, currentVideoId, onSelectVideo }) {
  const [query, setQuery] = useState('');
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    async function fetchVideos() {
      try {
        setLoading(true);
        const endpoint = query.trim()
          ? `/api/videos/search?q=${encodeURIComponent(query)}`
          : '/api/videos';
        const res = await axiosInstance.get(endpoint);
        if (isMounted) {
          const raw = res.data?.videos || res.data || [];
          setVideos(Array.isArray(raw) ? raw : []);
        }
      } catch (err) {
        console.warn('[ChangeVideoModal] Search error:', err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    const timer = setTimeout(fetchVideos, 300);
    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [isOpen, query]);

  if (!isOpen) return null;

  const handleSelect = (video) => {
    setSelectedId(video.id);
    onSelectVideo(video);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in select-none">
      <div
        className="w-full max-w-2xl bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 bg-red-600 text-white rounded-2xl shadow-md">
              <Film size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)] leading-tight tracking-tight">Select Party Video</h3>
              <p className="text-xs text-[var(--text-secondary)]">Search and switch video stream for all participants instantly</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] rounded-full transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Search Input Bar */}
        <div className="p-4 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]">
          <div className="relative flex items-center">
            <Search className="absolute left-3.5 text-[var(--text-secondary)]" size={16} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search videos by title..."
              className="w-full pl-10 pr-9 py-2.5 bg-[var(--bg-primary)] border border-[var(--border-color)] rounded-xl text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:border-red-600 focus:ring-1 focus:ring-red-600 transition-all"
              autoFocus
            />
            {query && (
              <button
                onClick={() => setQuery('')}
                className="absolute right-3 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Video List Results */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center space-y-3">
              <Loader2 className="animate-spin text-red-600" size={26} />
              <p className="text-xs text-[var(--text-secondary)] font-medium">Searching video library...</p>
            </div>
          ) : videos.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm text-[var(--text-primary)] font-semibold">No videos found</p>
              <p className="text-xs text-[var(--text-secondary)] mt-1">Try searching with a different keyword</p>
            </div>
          ) : (
            videos.map((vid) => {
              const isCurrent = vid.id === currentVideoId;
              const uploaderName = vid.users?.channel_name || vid.users?.name || 'MyTube Channel';
              const thumbUrl = vid.thumbnail_path
                ? (vid.thumbnail_path.startsWith('http') ? vid.thumbnail_path : `${API}/${vid.thumbnail_path}`)
                : null;
              const videoUrl = vid.filepath?.startsWith('http') ? vid.filepath : `${API}/${vid.filepath}`;

              return (
                <div
                  key={vid.id}
                  className={`flex items-center justify-between p-3 rounded-2xl border transition-all duration-200 ${
                    isCurrent
                      ? 'bg-red-600/10 border-red-600 shadow-sm'
                      : 'bg-[var(--bg-secondary)] border-[var(--border-color)] hover:border-red-600/60'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0 flex-1 pr-3">
                    {/* Thumbnail */}
                    <div className="w-28 aspect-video rounded-xl overflow-hidden bg-black shrink-0 relative border border-[var(--border-color)]">
                      {thumbUrl ? (
                        <img src={thumbUrl} alt={vid.title} className="w-full h-full object-cover" />
                      ) : (
                        <video src={`${videoUrl}#t=0.5`} preload="metadata" muted className="w-full h-full object-cover pointer-events-none" />
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs sm:text-sm font-bold text-[var(--text-primary)] truncate">{vid.title}</h4>
                      <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate font-medium">{uploaderName}</p>
                    </div>
                  </div>

                  {/* Play Action Button */}
                  <div className="shrink-0">
                    {isCurrent ? (
                      <div className="px-3 py-1.5 bg-red-600/20 border border-red-600 text-red-600 text-xs font-bold rounded-full flex items-center space-x-1">
                        <Check size={12} />
                        <span>Playing</span>
                      </div>
                    ) : (
                      <button
                        onClick={() => handleSelect(vid)}
                        className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-full transition-all flex items-center space-x-1.5 shadow-sm hover:scale-105 active:scale-95"
                      >
                        <Play size={12} fill="currentColor" />
                        <span>Play Stream</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
