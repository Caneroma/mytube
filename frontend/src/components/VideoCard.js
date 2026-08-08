import React from 'react';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';

export default function VideoCard({ video, layout = 'grid' }) {
  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

  const thumbnailUrl = video.thumbnail_path
    ? (video.thumbnail_path.startsWith('http') ? video.thumbnail_path : `${API}/${video.thumbnail_path}`)
    : null;

  const videoUrl = video.filepath?.startsWith('http')
    ? video.filepath
    : `${API}/${video.filepath}`;

  const userObj = Array.isArray(video.users) ? video.users[0] : video.users;
  const uploaderName = userObj?.channel_name || userObj?.name || video.uploader_name || 'Unknown Channel';
  const uploaderAvatar = userObj?.avatar_url || video.uploader_avatar || '';

  const viewCount = video.views || video.views_count || 0;
  const views = Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(viewCount);

  let timeAgo = '';
  try {
    timeAgo = formatDistanceToNow(new Date(video.created_at), { addSuffix: true });
  } catch (e) {
    timeAgo = '';
  }

  if (layout === 'list') {
    return (
      <Link href={`/watch/${video.id}`} className="flex flex-col sm:flex-row gap-4 mb-4 group">
        <div className="relative w-full sm:w-[360px] aspect-video rounded-xl overflow-hidden bg-black shrink-0">
          {thumbnailUrl ? (
            <img src={thumbnailUrl} alt={video.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
          ) : (
            <video 
              src={`${videoUrl}#t=0.5`} 
              preload="metadata" 
              muted 
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 pointer-events-none" 
            />
          )}
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <h3 className="text-base font-medium text-[var(--text-primary)] line-clamp-2">{video.title}</h3>
          <div className="text-xs text-[var(--text-secondary)] mt-1 flex items-center gap-1">
            <span>{views} views</span>
            <span>•</span>
            <span>{timeAgo}</span>
          </div>
          <div className="flex items-center gap-2 mt-3">
            <div className="w-6 h-6 rounded-full overflow-hidden bg-[var(--bg-secondary)] shrink-0">
              {uploaderAvatar ? (
                <img src={uploaderAvatar} alt={uploaderName} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-blue-600 text-white text-[10px]">
                  {uploaderName?.charAt(0).toUpperCase() || 'U'}
                </div>
              )}
            </div>
            <span className="text-sm text-[var(--text-secondary)] truncate">{uploaderName}</span>
          </div>
          {video.description && (
            <p className="text-xs text-[var(--text-secondary)] mt-2 line-clamp-2">{video.description}</p>
          )}
        </div>
      </Link>
    );
  }

  // default grid layout
  return (
    <Link href={`/watch/${video.id}`} className="flex flex-col gap-3 group cursor-pointer">
      <div className="relative w-full aspect-video rounded-xl overflow-hidden bg-black">
        {thumbnailUrl ? (
          <img src={thumbnailUrl} alt={video.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
        ) : (
          <video 
            src={`${videoUrl}#t=0.5`} 
            preload="metadata" 
            muted 
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 pointer-events-none" 
          />
        )}
      </div>
      <div className="flex gap-3 pr-2">
        <div className="w-9 h-9 rounded-full overflow-hidden bg-[var(--bg-secondary)] shrink-0 mt-0.5">
          {uploaderAvatar ? (
            <img src={uploaderAvatar} alt={uploaderName} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-blue-600 text-white font-bold text-sm">
              {uploaderName?.charAt(0).toUpperCase() || 'U'}
            </div>
          )}
        </div>
        <div className="flex flex-col min-w-0 flex-1">
          <h3 className="text-sm font-medium text-[var(--text-primary)] line-clamp-2 leading-tight">{video.title}</h3>
          <span className="text-sm text-[var(--text-secondary)] mt-0.5 truncate hover:opacity-80">{uploaderName}</span>
          <div className="text-sm text-[var(--text-secondary)] flex items-center gap-1">
            <span>{views} views</span>
            <span>•</span>
            <span>{timeAgo}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
