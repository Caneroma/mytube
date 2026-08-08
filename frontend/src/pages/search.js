import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Layout from '../components/Layout';
import VideoCard from '../components/VideoCard';
import axiosInstance from '../lib/axiosInstance';
import { SlidersHorizontal } from 'lucide-react';

export default function SearchPage() {
  const router = useRouter();
  const { q } = router.query;
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (q !== undefined) {
      const fetchResults = async () => {
        setLoading(true);
        try {
          const res = await axiosInstance.get(`/api/videos/search?q=${encodeURIComponent(q)}`);
          setVideos(res.data || []);
        } catch (error) {
          console.error('Search failed:', error);
        } finally {
          setLoading(false);
        }
      };
      fetchResults();
    }
  }, [q]);

  return (
    <Layout>
      <Head>
        <title>{q ? `${q} - ` : ''}Search - MyTube</title>
      </Head>
      <div className="w-full py-4 px-2 sm:px-4">
        {/* Search header filters */}
        <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-3 mb-6">
          <span className="text-sm font-medium text-[var(--text-primary)]">Results for "{q}"</span>
          <button className="flex items-center gap-2 text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] px-3 py-1.5 rounded-full transition-colors border border-[var(--border-color)]">
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>
        </div>

        {loading ? (
          <div className="flex flex-col gap-6">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex flex-col sm:flex-row gap-4 animate-pulse">
                <div className="w-full sm:w-[360px] aspect-video bg-[var(--bg-secondary)] rounded-2xl shrink-0"></div>
                <div className="flex flex-col gap-2 flex-1 mt-2">
                  <div className="h-5 bg-[var(--bg-secondary)] rounded w-3/4"></div>
                  <div className="h-4 bg-[var(--bg-secondary)] rounded w-1/4"></div>
                  <div className="flex items-center gap-2 mt-4">
                    <div className="w-8 h-8 bg-[var(--bg-secondary)] rounded-full"></div>
                    <div className="h-4 bg-[var(--bg-secondary)] rounded w-32"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : videos.length === 0 ? (
          <div className="text-center py-20 text-[var(--text-secondary)]">
            <h2 className="text-xl font-medium text-[var(--text-primary)]">No results found for "{q}"</h2>
            <p className="text-sm mt-2 text-[var(--text-secondary)]">Try different keywords or check spelling.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {videos.map((video) => (
              <VideoCard key={video.id} video={video} layout="list" />
            ))}
          </div>
        )}
      </div>
    </Layout>
  );
}
