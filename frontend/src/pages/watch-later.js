import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Layout from '../components/Layout';
import VideoCard from '../components/VideoCard';
import axiosInstance from '../lib/axiosInstance';
import { useUser } from '../lib/AuthContext';
import { Bookmark, Play, Shuffle, Trash2 } from 'lucide-react';

export default function WatchLater() {
  const { user, loading: authLoading } = useUser();
  const router = useRouter();
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      fetchWatchLater();
    }
  }, [user]);

  const fetchWatchLater = async () => {
    try {
      const res = await axiosInstance.get(`/api/watchlater/user/${user.id}`);
      setVideos(res.data || []);
    } catch (error) {
      console.error('Failed to fetch watch later:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (videoId) => {
    try {
      await axiosInstance.post(`/api/watchlater/${videoId}`);
      setVideos(videos.filter(v => v.id !== videoId));
    } catch (error) {
      console.error('Failed to remove from watch later', error);
    }
  };

  if (authLoading || !user) return null;

  const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';
  const coverThumb = videos.length > 0 && videos[0].thumbnail_path
    ? (videos[0].thumbnail_path.startsWith('http') ? videos[0].thumbnail_path : `${API}/${videos[0].thumbnail_path}`)
    : null;

  const handlePlayAll = () => {
    if (videos.length > 0) {
      router.push(`/watch/${videos[0].id}`);
    }
  };

  const handleShuffle = () => {
    if (videos.length > 0) {
      const randomIndex = Math.floor(Math.random() * videos.length);
      router.push(`/watch/${videos[randomIndex].id}`);
    }
  };

  return (
    <Layout>
      <Head>
        <title>Watch Later - MyTube</title>
      </Head>
      <div className="w-full py-4 px-2 sm:px-4 flex flex-col md:flex-row gap-8">
        
        {/* Left YouTube Playlist Hero Box */}
        <div className="w-full md:w-[360px] bg-gradient-to-b from-teal-900 via-emerald-950 to-slate-900 rounded-3xl p-6 text-white h-[fit-content] md:sticky md:top-20 shadow-xl shrink-0">
          <div className="w-full aspect-video bg-gray-800/60 backdrop-blur rounded-2xl mb-6 flex items-center justify-center overflow-hidden border border-white/10 shadow-lg">
            {coverThumb ? (
              <img src={coverThumb} alt="Cover" className="w-full h-full object-cover" />
            ) : (
              <Bookmark className="w-12 h-12 text-teal-300" />
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold mb-2">Watch Later</h1>
          <div className="font-medium text-sm text-gray-200 mb-1">{user.channel_name || user.name}</div>
          <div className="text-xs text-gray-300 mb-6">{videos.length} videos • Saved for later</div>
          
          <div className="flex gap-3">
            <button 
              onClick={handlePlayAll}
              disabled={videos.length === 0}
              className="flex-1 bg-white hover:bg-gray-100 text-black py-2.5 rounded-full font-semibold text-sm flex items-center justify-center gap-2 shadow transition-colors disabled:opacity-50"
            >
              <Play className="w-4 h-4 fill-current" /> Play all
            </button>
            <button 
              onClick={handleShuffle}
              disabled={videos.length === 0}
              className="flex-1 bg-white/20 hover:bg-white/30 text-white py-2.5 rounded-full font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              <Shuffle className="w-4 h-4" /> Shuffle
            </button>
          </div>
        </div>

        {/* Right Video List */}
        <div className="flex-1 flex flex-col min-w-0">
          {loading ? (
            <div className="py-8 text-center text-[var(--text-secondary)]">Loading...</div>
          ) : videos.length === 0 ? (
            <div className="py-20 text-center text-[var(--text-secondary)] font-medium">No videos saved to Watch Later.</div>
          ) : (
            <div className="flex flex-col gap-2">
              {videos.map((video, idx) => (
                <div key={video.id} className="flex items-center gap-3 group hover:bg-[var(--bg-secondary)] p-2 rounded-2xl transition-colors relative">
                  <span className="text-[var(--text-secondary)] font-medium w-6 text-center text-sm shrink-0">{idx + 1}</span>
                  <div className="flex-1 min-w-0">
                    <VideoCard video={video} layout="list" />
                  </div>
                  <button 
                    onClick={() => handleRemove(video.id)}
                    className="opacity-0 group-hover:opacity-100 p-2 hover:bg-[var(--border-color)] rounded-full text-red-600 transition-opacity shrink-0 mr-2"
                    title="Remove from Watch Later"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
