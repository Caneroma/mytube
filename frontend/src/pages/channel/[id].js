import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Layout from '../../components/Layout';
import VideoGrid from '../../components/VideoGrid';
import ChannelDialog from '../../components/ChannelDialog';
import axiosInstance from '../../lib/axiosInstance';
import { useUser } from '../../lib/AuthContext';

export default function ChannelPage() {
  const router = useRouter();
  const { id } = router.query;
  const { user, openAuthModal } = useUser();
  const [channelInfo, setChannelInfo] = useState(null);
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  // Subscriptions
  const [subscribersCount, setSubscribersCount] = useState(0);
  const [isSubscribed, setIsSubscribed] = useState(false);

  useEffect(() => {
    if (id) {
      fetchChannel();
      fetchSubscribers();
      if (user && user.id !== id) {
        checkSubscription();
      }
    }
  }, [id, user]);

  const fetchChannel = async () => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/api/users/${id}`);
      setChannelInfo(res.data.channel || res.data.user || res.data);
      setVideos(res.data.videos || []);
    } catch (e) {
      console.error('Failed to fetch channel', e);
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscribers = async () => {
    try {
      const res = await axiosInstance.get(`/api/subscriptions/count/${id}`);
      setSubscribersCount(res.data.subscribersCount || 0);
    } catch (e) {
      console.error('Failed to fetch subscriber count', e);
    }
  };

  const checkSubscription = async () => {
    try {
      const res = await axiosInstance.get(`/api/subscriptions/check/${id}`);
      setIsSubscribed(res.data.subscribed);
    } catch (e) {
      console.error('Failed to check subscription', e);
    }
  };

  const handleSubscribe = async () => {
    if (!user) return openAuthModal();
    if (user.id === id) return alert('You cannot subscribe to your own channel');

    try {
      const res = await axiosInstance.post(`/api/subscriptions/${id}`);
      setIsSubscribed(res.data.subscribed);
      setSubscribersCount(prev => res.data.subscribed ? prev + 1 : Math.max(0, prev - 1));
    } catch (err) {
      console.error('Failed to toggle subscription', err);
    }
  };

  const isOwner = user && user.id === id;

  if (loading) {
    return <Layout><div className="p-8 text-[var(--text-secondary)]">Loading...</div></Layout>;
  }

  if (!channelInfo) {
    return <Layout><div className="p-8 text-center text-[var(--text-secondary)]">Channel not found.</div></Layout>;
  }

  const formattedSubCount = Intl.NumberFormat('en-US', { notation: 'compact' }).format(subscribersCount);

  return (
    <Layout>
      <Head>
        <title>{channelInfo.channel_name || channelInfo.name} - MyTube</title>
      </Head>
      
      {/* Banner */}
      <div className="w-full h-32 sm:h-48 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl mb-6"></div>

      <div className="w-full px-4 sm:px-6">
        {/* Channel Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 mb-8 pb-6 border-b border-[var(--border-color)]">
          <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full overflow-hidden bg-[var(--bg-secondary)] shrink-0">
            {channelInfo.avatar_url ? (
              <img src={channelInfo.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-blue-600 text-white font-bold text-4xl">
                {(channelInfo.channel_name || channelInfo.name)?.charAt(0).toUpperCase() || 'U'}
              </div>
            )}
          </div>
          
          <div className="flex-1 min-w-0">
            <h1 className="text-3xl font-bold mb-1 truncate text-[var(--text-primary)]">{channelInfo.channel_name || channelInfo.name}</h1>
            <div className="text-sm text-[var(--text-secondary)] mb-2 flex flex-wrap items-center gap-2">
              <span className="font-medium">@{channelInfo.name?.replace(/\s+/g, '').toLowerCase()}</span>
              <span>•</span>
              <span>{formattedSubCount} subscribers</span>
              <span>•</span>
              <span>{videos.length} videos</span>
            </div>
            {channelInfo.channel_description && (
              <p className="text-sm text-[var(--text-secondary)] max-w-2xl line-clamp-2">{channelInfo.channel_description}</p>
            )}
          </div>

          <div className="mt-4 sm:mt-0 shrink-0">
            {isOwner ? (
              <button 
                onClick={() => setEditDialogOpen(true)}
                className="bg-[var(--bg-secondary)] hover:opacity-80 text-[var(--text-primary)] border border-[var(--border-color)] px-4 py-2 rounded-full font-medium whitespace-nowrap transition-colors"
              >
                Customize channel
              </button>
            ) : (
              <button 
                onClick={handleSubscribe}
                className={`px-5 py-2 rounded-full font-medium whitespace-nowrap transition-colors ${
                  isSubscribed 
                    ? 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border border-[var(--border-color)]' 
                    : 'bg-[var(--text-primary)] text-[var(--bg-primary)] hover:opacity-90'
                }`}
              >
                {isSubscribed ? 'Subscribed' : 'Subscribe'}
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-4 sm:gap-8 mb-6 font-medium text-[var(--text-secondary)] overflow-x-auto border-b border-[var(--border-color)]">
          <button className="border-b-2 border-[var(--text-primary)] text-[var(--text-primary)] pb-2 px-1 whitespace-nowrap font-semibold">Videos</button>
          <button className="pb-2 px-1 hover:text-[var(--text-primary)] whitespace-nowrap transition-colors">Playlists</button>
          <button className="pb-2 px-1 hover:text-[var(--text-primary)] whitespace-nowrap transition-colors">About</button>
        </div>

        {/* Video Grid */}
        <VideoGrid videos={videos} loading={loading} emptyMessage="This channel has no videos yet." />
      </div>

      {editDialogOpen && (
        <ChannelDialog 
          isOpen={true} 
          onClose={() => {
            setEditDialogOpen(false);
            fetchChannel();
          }} 
          mode="edit" 
        />
      )}
    </Layout>
  );
}
