import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { ThumbsUp, Bookmark, Share2, Download, Users } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import Link from 'next/link';


import Layout from '../../components/Layout';
import Comments from '../../components/Comments';
import axiosInstance from '../../lib/axiosInstance';
import { useUser } from '../../lib/AuthContext';

export default function WatchPage() {
  const router = useRouter();
  const { id } = router.query;
  const { user } = useUser();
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
    if (!user) return alert('Please sign in to subscribe');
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
    if (!user) return alert('Please sign in to like videos');
    try {
      const res = await axiosInstance.post(`/api/likes/${id}`);
      setIsLiked(res.data.liked);
      setLikes(prev => res.data.liked ? prev + 1 : Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to toggle like', err);
    }
  };

  const handleWatchLater = async () => {
    if (!user) return alert('Please sign in to save videos');
    try {
      const res = await axiosInstance.post(`/api/watchlater/${id}`);
      setIsWatchLater(res.data.inList);
    } catch (err) {
      console.error('Failed to toggle watch later', err);
    }
  };

  const handleCreateWatchParty = async () => {
    try {
      const res = await axiosInstance.post('/api/watch-parties', { videoId: id });
      if (res.data && res.data.id) {
        router.push(`/watch-party/${res.data.id}`);
      }
    } catch (err) {
      console.warn('Failed to create watch party on backend, redirecting with temporary session ID:', err);
      // Fallback for seamless demo
      const fallbackId = 'wp-' + Date.now();
      router.push(`/watch-party/${fallbackId}`);
    }
  };


  if (loading) {
    return (
      <Layout fullWidth>
        <div className="max-w-[1800px] mx-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6 animate-pulse">
          <div className="flex-1 lg:max-w-[70%]">
            <div className="w-full aspect-video bg-gray-200 rounded-2xl"></div>
            <div className="h-6 bg-gray-200 rounded w-3/4 mt-4 mb-3"></div>
            <div className="h-12 bg-gray-200 rounded-full w-full"></div>
          </div>
        </div>
      </Layout>
    );
  }

  if (!video) {
    return (
      <Layout fullWidth>
        <div className="p-8 text-center text-gray-500">Video not found or was removed.</div>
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
      <div className="max-w-[1800px] mx-auto p-4 lg:p-6 flex flex-col lg:flex-row gap-6">
        
        {/* Left main area: HTML5 Video player + Info + Comments */}
        <div className="flex-1 min-w-0 lg:max-w-[70%]">
          {/* HTML5 Native Video Player */}
          <div className="w-full aspect-video bg-black rounded-2xl overflow-hidden shadow-md">
            <video
              src={videoUrl}
              controls
              autoPlay
              playsInline
              preload="auto"
              onLoadedMetadata={(e) => {
                try {
                  const saved = localStorage.getItem('mytube_video_volume') ?? localStorage.getItem('watch_party_video_volume');
                  if (saved !== null) e.target.volume = Math.max(0, Math.min(100, Number(saved))) / 100;
                } catch {}
              }}
              onPlay={(e) => {
                try {
                  const saved = localStorage.getItem('mytube_video_volume') ?? localStorage.getItem('watch_party_video_volume');
                  if (saved !== null) e.target.volume = Math.max(0, Math.min(100, Number(saved))) / 100;
                } catch {}
              }}
              onVolumeChange={(e) => {
                try {
                  if (!e.target.muted) {
                    const vol = Math.round(e.target.volume * 100);
                    localStorage.setItem('mytube_video_volume', vol);
                    localStorage.setItem('watch_party_video_volume', vol);
                  }
                } catch {}
              }}
              className="w-full h-full object-contain bg-black"
            />
          </div>

          <h1 className="text-xl font-bold mt-4 mb-3 text-gray-900 leading-snug">{video.title}</h1>
          
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-gray-100">
            {/* Channel Info */}
            <div className="flex items-center gap-3 shrink-0">
              <Link href={`/channel/${uploaderId}`}>
                <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 shrink-0 cursor-pointer">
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
                <Link href={`/channel/${uploaderId}`} className="font-medium text-base text-gray-900 hover:text-black truncate">
                  {uploaderName}
                </Link>
                <span className="text-xs text-gray-500">{formattedSubCount} subscribers</span>
              </div>

              {/* Dynamic Subscribe Button */}
              {user?.id !== uploaderId && (
                <button 
                  onClick={handleSubscribe}
                  className={`ml-4 px-4 py-2 rounded-full font-medium text-sm transition-colors ${
                    isSubscribed 
                      ? 'bg-gray-100 hover:bg-gray-200 text-gray-900' 
                      : 'bg-black hover:bg-gray-800 text-white'
                  }`}
                >
                  {isSubscribed ? 'Subscribed' : 'Subscribe'}
                </button>
              )}
            </div>

            {/* Actions Bar */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
              {/* Like / Dislike pill */}
              <div className="flex items-center bg-gray-100 rounded-full shrink-0">
                <button 
                  onClick={handleLike}
                  className={`flex items-center gap-2 px-4 py-2 rounded-l-full hover:bg-gray-200 transition-colors text-sm font-medium ${
                    isLiked ? 'text-blue-600' : 'text-gray-900'
                  }`}
                >
                  <ThumbsUp className={`w-4 h-4 ${isLiked ? 'fill-current' : ''}`} />
                  <span>{likes}</span>
                </button>
                <div className="w-px h-5 bg-gray-300"></div>
                <button className="px-4 py-2 rounded-r-full hover:bg-gray-200 transition-colors text-gray-900">
                  <ThumbsUp className="w-4 h-4 rotate-180" />
                </button>
              </div>
              
              {/* Watch Party Button */}
              <button 
                onClick={handleCreateWatchParty}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-full font-medium text-sm shrink-0 transition-colors shadow-sm"
              >
                <Users className="w-4 h-4" />
                <span>Watch Party</span>
              </button>

              <button className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-full font-medium text-sm text-gray-900 shrink-0 transition-colors">
                <Share2 className="w-4 h-4" />
                Share
              </button>

              
              <button 
                onClick={handleWatchLater}
                className={`flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-full font-medium text-sm text-gray-900 shrink-0 transition-colors ${
                  isWatchLater ? 'text-blue-600' : ''
                }`}
              >
                <Bookmark className={`w-4 h-4 ${isWatchLater ? 'fill-current' : ''}`} />
                {isWatchLater ? 'Saved' : 'Save'}
              </button>

              {/* Download Button */}
              <a
                href={videoUrl}
                download={video.filename || `${video.title}.mp4`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded-full font-medium text-sm text-gray-900 shrink-0 transition-colors"
                title="Download video"
              >
                <Download className="w-4 h-4" />
                Download
              </a>
            </div>
          </div>

          {/* YouTube Description Card */}
          <div className="mt-4 bg-gray-100/80 hover:bg-gray-100 rounded-2xl p-4 text-sm transition-colors">
            <div className="font-semibold text-gray-900 mb-1 flex items-center gap-2">
              <span>{views} views</span>
              <span>•</span>
              <span>{timeAgo}</span>
            </div>
            <p className="whitespace-pre-wrap text-gray-800 leading-relaxed">{video.description || 'No description available for this video.'}</p>
          </div>

          {/* Comments section with videoOwnerId prop */}
          <Comments videoId={id} videoOwnerId={video.uploader_id} />
        </div>

        {/* Right sidebar: Related videos */}
        <div className="lg:w-[30%] flex flex-col gap-3 min-w-[300px]">
          <h2 className="text-base font-bold text-gray-900 mb-1 hidden lg:block">Related videos</h2>
          {related.length > 0 ? related.map((vid) => {
            const relUploader = vid.users?.channel_name || vid.users?.name || 'Unknown Channel';
            const relThumb = vid.thumbnail_path ? (vid.thumbnail_path.startsWith('http') ? vid.thumbnail_path : `${API}/${vid.thumbnail_path}`) : null;
            const relVideoUrl = vid.filepath?.startsWith('http') ? vid.filepath : `${API}/${vid.filepath}`;
            const relViews = Intl.NumberFormat('en-US', { notation: 'compact' }).format(vid.views || 0);

            return (
              <Link key={vid.id} href={`/watch/${vid.id}`} className="flex gap-2 group cursor-pointer">
                <div className="w-40 aspect-video rounded-xl overflow-hidden bg-black shrink-0 relative">
                  {relThumb ? (
                    <img src={relThumb} alt={vid.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200" />
                  ) : (
                    <video src={`${relVideoUrl}#t=0.5`} preload="metadata" muted className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200 pointer-events-none" />
                  )}
                </div>
                <div className="flex flex-col min-w-0 py-0.5 pr-2">
                  <h3 className="text-xs sm:text-sm font-medium text-gray-900 line-clamp-2 leading-snug group-hover:text-blue-600 transition-colors">{vid.title}</h3>
                  <span className="text-xs text-gray-500 mt-1 truncate">{relUploader}</span>
                  <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                    <span>{relViews} views</span>
                  </div>
                </div>
              </Link>
            );
          }) : (
            <p className="text-gray-500 text-sm">No related videos found.</p>
          )}
        </div>
      </div>
    </Layout>
  );
}
