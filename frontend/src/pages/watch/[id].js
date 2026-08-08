import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { ThumbsUp, Bookmark, Share2, Download, Users } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';

import Layout from '../../components/Layout';
import Comments from '../../components/Comments';
import CustomVideoPlayer from '../../components/Player/CustomVideoPlayer';
import DownloadButton from '../../components/DownloadButton';
import VideoCard from '../../components/VideoCard';
import axiosInstance from '../../lib/axiosInstance';
import { useUser } from '../../lib/AuthContext';

export default function WatchPage() {
  const router = useRouter();
  const { id } = router.query;
  const { user, openAuthModal } = useUser();
  const [video, setVideo] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Interactions
  const [likes, setLikes] = useState(0);
  const [isLiked, setIsLiked] = useState(false);
  const [isWatchLater, setIsWatchLater] = useState(false);

  // Subscriptions
  const [subscribersCount, setSubscribersCount] = useState(0);
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    if (id) {
      fetchVideo();
    }
  }, [id, user]);

  const fetchVideo = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/api/videos/${id}`);
      const videoData = res.data.video;
      setVideo(videoData);
      setRelated(res.data.related || []);
      setLikes(videoData.likes_count || 0);

      // Fetch dynamic subscriber count
      if (videoData.uploader_id) {
        fetchSubscribers(videoData.uploader_id);
      }

      if (user) {
        // Record view in history
        axiosInstance.post(`/api/history/${id}`).catch(console.error);
        
        // Check like status
        axiosInstance.get(`/api/likes/check/${id}`)
          .then(r => setIsLiked(r.data.liked))
          .catch(console.error);

        // Check watch later
        axiosInstance.get(`/api/watchlater/check/${id}`)
          .then(r => setIsWatchLater(r.data.inList))
          .catch(console.error);

        // Check subscription status
        if (videoData.uploader_id && user.id !== videoData.uploader_id) {
          axiosInstance.get(`/api/subscriptions/check/${videoData.uploader_id}`)
            .then(r => setIsSubscribed(r.data.subscribed))
            .catch(console.error);
        }
      }
    } catch (err) {
      console.error('Failed to fetch video', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscribers = async (uploaderId) => {
    try {
      const res = await axiosInstance.get(`/api/subscriptions/count/${uploaderId}`);
      setSubscribersCount(res.data.count || 0);
    } catch (e) {
      console.error('Failed to fetch subscriber count', e);
    }
  };

  const handleSubscribe = async () => {
    if (!user) return openAuthModal();
    if (user.id === video.uploader_id) return alert('You cannot subscribe to your own channel');
    
    try {
      const res = await axiosInstance.post(`/api/subscriptions/${video.uploader_id}`);
      setIsSubscribed(res.data.subscribed);
      setSubscribersCount(prev => res.data.subscribed ? prev + 1 : Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to toggle subscription', err);
    }
  };

  const handleLike = async () => {
    if (!user) return openAuthModal();
    try {
      const res = await axiosInstance.post(`/api/likes/${id}`);
      setIsLiked(res.data.liked);
      setLikes(prev => res.data.liked ? prev + 1 : Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to toggle like', err);
    }
  };

  const handleWatchLater = async () => {
    if (!user) return openAuthModal();
    try {
      const res = await axiosInstance.post(`/api/watchlater/${id}`);
      setIsWatchLater(res.data.inList);
    } catch (err) {
      console.error('Failed to toggle watch later', err);
    }
  };

  const handleShare = async () => {
    const url = typeof window !== 'undefined' ? window.location.href : '';
    if (navigator.share) {
      try {
        await navigator.share({ title: video?.title || 'Watch on MyTube', url });
        return;
      } catch (e) {}
    }
    try {
      await navigator.clipboard.writeText(url);
      alert('Video link copied to clipboard!');
    } catch (e) {
      alert(`Video link: ${url}`);
    }
  };

  const handleCreateWatchParty = async () => {
    if (!user) {
      openAuthModal();
      return;
    }
    try {
      const res = await axiosInstance.post('/api/watch-parties', { videoId: id });
      if (res.data && res.data.id) {
        router.push(`/watch-party/${res.data.id}`);
      }
    } catch (err) {
      console.error('Failed to create watch party on backend:', err);
      alert('Unable to create Watch Party room. Please try again later.');
    }
  };

  if (loading) {
    return (
      <Layout fullWidth>
        <div className="max-w-[1800px] mx-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6 animate-pulse">
          <div className="flex-1 lg:max-w-[70%]">
            <div className="w-full aspect-video bg-[var(--bg-secondary)] rounded-2xl"></div>
            <div className="h-6 bg-[var(--bg-secondary)] rounded w-3/4 mt-4 mb-3"></div>
            <div className="h-12 bg-[var(--bg-secondary)] rounded-full w-full"></div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!video) {
    return (
      <Layout fullWidth>
        <div className="p-8 text-center text-[var(--text-secondary)]">Video not found or was removed.</div>
      </Layout>
    );
  }

  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const videoUrl = video.filepath?.startsWith('http') ? video.filepath : `${API}/${video.filepath}`;
  const uploaderName = video.users?.channel_name || video.users?.name || 'Unknown Channel';
  const uploaderAvatar = video.users?.avatar_url || '';
  const uploaderId = video.uploader_id;
  const views = Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(video.views || 0);

  let timeAgo = '';
  try {
    timeAgo = formatDistanceToNow(new Date(video.created_at), { addSuffix: true });
  } catch (e) {
    timeAgo = '';
  }

  const formattedSubCount = Intl.NumberFormat('en-US', { notation: 'compact' }).format(subscribersCount);

  return (
    <Layout fullWidth>
      <Head>
        <title>{video.title} - MyTube</title>
      </Head>
      <div className="w-full p-2 sm:p-4 lg:p-6 flex flex-col lg:flex-row gap-6">
        
        {/* Left main area: Custom Video Player + Info + Comments */}
        <div className="flex-1 min-w-0">
          {/* Custom Video Player */}
          <CustomVideoPlayer
            src={videoUrl}
            poster={video.thumbnail_path ? (video.thumbnail_path.startsWith('http') ? video.thumbnail_path : `${API}/${video.thumbnail_path}`) : null}
            autoPlay
            nextVideo={related[0] || null}
            onEnded={() => {
              if (related[0]?.id) router.push(`/watch/${related[0].id}`);
            }}
          />

          <h1 className="text-lg sm:text-xl font-bold mt-3 sm:mt-4 mb-2 sm:mb-3 text-[var(--text-primary)] leading-snug">{video.title}</h1>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--border-color)]">
            {/* Channel Info */}
            <div className="flex items-center justify-between sm:justify-start gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <Link href={`/channel/${uploaderId}`}>
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-[var(--bg-secondary)] shrink-0 cursor-pointer">
                    {uploaderAvatar ? (
                      <img src={uploaderAvatar} alt={uploaderName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-blue-600 text-white font-bold text-base">
                        {uploaderName?.charAt(0).toUpperCase() || 'U'}
                      </div>
                    )}
                  </div>
                </Link>
                <div className="flex flex-col min-w-0">
                  <Link href={`/channel/${uploaderId}`} className="font-medium text-base text-[var(--text-primary)] hover:opacity-80 truncate">
                    {uploaderName}
                  </Link>
                  <span className="text-xs text-[var(--text-secondary)]">{formattedSubCount} subscribers</span>
                </div>
              </div>

              {/* Dynamic Subscribe Button */}
              {user?.id !== uploaderId && (
                <button 
                  onClick={handleSubscribe}
                  className={`ml-2 sm:ml-4 px-4 py-2 rounded-full font-medium text-sm transition-colors shrink-0 ${
                    isSubscribed 
                      ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-color)]' 
                      : 'bg-[var(--text-primary)] text-[var(--bg-primary)] hover:opacity-90'
                  }`}
                >
                  {isSubscribed ? 'Subscribed' : 'Subscribe'}
                </button>
              )}
            </div>

            {/* Actions Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 sm:pb-0 scrollbar-none">
              {/* Like / Dislike pill */}
              <div className="flex items-center bg-[var(--bg-secondary)] rounded-full shrink-0 border border-[var(--border-color)]">
                <button 
                  onClick={handleLike}
                  className={`flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-l-full hover:opacity-80 transition-colors text-xs sm:text-sm font-medium ${
                    isLiked ? 'text-blue-600 dark:text-blue-400' : 'text-[var(--text-primary)]'
                  }`}
                >
                  <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                  <span>{likes}</span>
                </button>
                <div className="w-px h-4 bg-[var(--border-color)]"></div>
                <button className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-r-full hover:opacity-80 transition-colors text-[var(--text-primary)]">
                  <ThumbsUp className="w-4 h-4 rotate-180" />
                </button>
              </div>
              
              {/* Watch Party Button */}
              <button 
                onClick={handleCreateWatchParty}
                className="flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full font-medium text-xs sm:text-sm shrink-0 transition-colors shadow-sm"
              >
                <Users className="w-4 h-4" />
                <span>Watch Party</span>
              </button>

              <button 
                onClick={handleShare}
                className="flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 bg-[var(--bg-secondary)] hover:opacity-80 border border-[var(--border-color)] rounded-full font-medium text-xs sm:text-sm text-[var(--text-primary)] shrink-0 transition-colors"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>

              <button 
                onClick={handleWatchLater}
                className={`flex items-center gap-2 px-3.5 py-1.5 sm:px-4 sm:py-2 bg-[var(--bg-secondary)] hover:opacity-80 border border-[var(--border-color)] rounded-full font-medium text-xs sm:text-sm text-[var(--text-primary)] shrink-0 transition-colors ${
                  isWatchLater ? 'text-blue-600 dark:text-blue-400' : ''
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isWatchLater ? 'fill-current' : ''}`} />
                {isWatchLater ? 'Saved' : 'Save'}
              </button>

              {/* Download Button Component */}
              <DownloadButton videoId={video.id} videoTitle={video.title} />
            </div>
          </div>

          {/* YouTube Description Card */}
          <div className="mt-4 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl p-4 text-sm transition-colors">
            <div className="font-semibold text-[var(--text-primary)] mb-1 flex items-center gap-2">
              <span>{views} views</span>
              <span>•</span>
              <span>{timeAgo}</span>
            </div>
            <p className="whitespace-pre-wrap text-[var(--text-primary)] opacity-90 leading-relaxed">{video.description || 'No description available for this video.'}</p>
          </div>

          {/* Comments section with videoOwnerId prop */}
          <Comments videoId={id} videoOwnerId={video.uploader_id} />
        </div>

        {/* Right sidebar: Related videos using VideoCard */}
        <div className="w-full lg:w-[360px] xl:w-[400px] flex flex-col gap-3 shrink-0">
          <h2 className="text-base font-bold text-[var(--text-primary)] mb-1">Related videos</h2>
          {related.length > 0 ? (
            related.map((vid) => (
              <VideoCard key={vid.id} video={vid} layout="list" />
            ))
          ) : (
            <p className="text-[var(--text-secondary)] text-sm">No related videos found.</p>
          )}
        </div>
      </div>
    </Layout>
  );
}
