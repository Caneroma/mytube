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
      <div className="flex gap-3 overflow-x-auto pb-4 mb-4 scrollbar-none border-b border-gray-100">
        {categories.map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat)}
            className={`px-3.5 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeCategory === cat
                ? 'bg-black text-white'
                : 'bg-gray-100 hover:bg-gray-200 text-gray-800'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="max-w-[2200px] mx-auto">
        <VideoGrid videos={videos} loading={loading} emptyMessage="No videos uploaded yet. Click the video icon in top navbar to upload your first video!" />
      </div>
    </Layout>
  );
}
