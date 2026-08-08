import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Layout from '../components/Layout';
import VideoGrid from '../components/VideoGrid';
import axiosInstance from '../lib/axiosInstance';

export default function Home() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('All');

  const categories = ['All', 'Music', 'Gaming', 'Tech', 'Live', 'News', 'Podcasts', 'Recently uploaded'];

  useEffect(() => {
    const fetchVideos = async () => {
      try {
        const res = await axiosInstance.get('/api/videos');
        setVideos(res.data || []);
      } catch (error) {
        console.error('Failed to fetch videos:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchVideos();
  }, []);

  return (
    <Layout>
      <Head>
        <title>MyTube</title>
      </Head>

      {/* YouTube Category Filter Chips */}
      <div className="flex gap-3 overflow-x-auto pb-4 mb-4 scrollbar-none border-b border-[var(--border-color)]">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeCategory === cat
                ? 'bg-[var(--text-primary)] text-[var(--bg-primary)] font-semibold'
                : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] hover:opacity-80'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="w-full">
        <VideoGrid videos={videos} loading={loading} emptyMessage="No videos uploaded yet. Click the video icon in top navbar to upload your first video!" />
      </div>
    </Layout>
  );
}
