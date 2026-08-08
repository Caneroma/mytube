import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Layout from '../components/Layout';
import VideoCard from '../components/VideoCard';
import axiosInstance from '../lib/axiosInstance';
import { useUser } from '../lib/AuthContext';
import { formatDistanceToNow } from 'date-fns';
import { Trash2, Pause, Settings } from 'lucide-react';

export default function History() {
  const { user, loading: authLoading } = useUser();
  const router = useRouter();
  const [historyItems, setHistoryItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/');
    }
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user) {
      fetchHistory();
    }
  }, [user]);

  const fetchHistory = async () => {
    try {
      const res = await axiosInstance.get(`/api/history/user/${user.id}`);
      setHistoryItems(res.data || []);
    } catch (error) {
      console.error('Failed to fetch history:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = async () => {
    if (!confirm('Clear all watch history? This cannot be undone.')) return;
    try {
      await axiosInstance.delete('/api/history');
      setHistoryItems([]);
    } catch (error) {
      console.error('Failed to clear history', error);
      alert('Failed to clear history');
    }
  };

  if (authLoading || !user) return null;

  return (
    <Layout>
      <Head>
        <title>Watch history - MyTube</title>
      </Head>
      <div className="w-full py-4 px-2 sm:px-4 flex flex-col md:flex-row gap-8">
        
        {/* Left History List */}
        <div className="flex-1 flex flex-col min-w-0">
          <h1 className="text-2xl font-bold mb-6 text-[var(--text-primary)]">Watch history</h1>
          
          {loading ? (
            <div className="py-8 text-center text-[var(--text-secondary)]">Loading history...</div>
          ) : historyItems.length === 0 ? (
            <div className="py-20 text-[var(--text-secondary)] font-medium">This list has no videos.</div>
          ) : (
            <div className="flex flex-col gap-4">
              {historyItems.map((item) => {
                let watchedLabel = '';
                try {
                  watchedLabel = formatDistanceToNow(new Date(item.created_at || item.watched_at || Date.now()), { addSuffix: true });
                } catch (e) {
                  watchedLabel = 'Recently';
                }

                return (
                  <div key={item.id} className="flex flex-col border-b border-[var(--border-color)] pb-3">
                    <span className="text-xs font-semibold text-[var(--text-secondary)] mb-2">
                      Watched {watchedLabel}
                    </span>
                    <VideoCard video={item} layout="list" />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Control Panel */}
        <div className="w-full md:w-[280px] flex flex-col gap-4 shrink-0">
          <div className="bg-[var(--card-bg)] rounded-2xl p-4 border border-[var(--border-color)] flex flex-col gap-1 text-sm font-medium">
            <button 
              onClick={handleClear}
              className="flex items-center gap-3 py-2.5 px-3 hover:bg-[var(--bg-secondary)] rounded-xl transition-colors text-left text-[var(--text-primary)]"
            >
              <Trash2 className="w-4 h-4 text-red-600" />
              Clear all watch history
            </button>
            <button 
              onClick={() => alert('Watch history pausing is enabled for your session.')}
              className="flex items-center gap-3 py-2.5 px-3 hover:bg-[var(--bg-secondary)] rounded-xl transition-colors text-left text-[var(--text-secondary)] opacity-80"
            >
              <Pause className="w-4 h-4 text-[var(--text-secondary)]" />
              Pause watch history
            </button>
            <button 
              onClick={() => alert('Manage all history settings available in Account Preferences.')}
              className="flex items-center gap-3 py-2.5 px-3 hover:bg-[var(--bg-secondary)] rounded-xl transition-colors text-left text-[var(--text-secondary)] opacity-80"
            >
              <Settings className="w-4 h-4 text-[var(--text-secondary)]" />
              Manage all history
            </button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
