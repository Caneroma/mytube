import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import Layout from '../components/Layout';
import VideoCard from '../components/VideoCard';
import { useUser } from '../lib/AuthContext';
import axiosInstance from '../lib/axiosInstance';
import { Download, Crown, Calendar, HardDrive, Sparkles } from 'lucide-react';
import { PLANS } from '../lib/subscriptionPlans';

export default function DownloadsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useUser();
  const [quota, setQuota] = useState(null);
  const [downloads, setDownloads] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/');
    } else if (user) {
      fetchData();
    }
  }, [user, authLoading]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [quotaRes, historyRes] = await Promise.all([
        axiosInstance.get('/api/downloads/quota'),
        axiosInstance.get('/api/downloads/history'),
      ]);
      setQuota(quotaRes.data);
      setDownloads(historyRes.data || []);
    } catch (err) {
      console.error('Failed to fetch download page data:', err);
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || (loading && !quota)) {
    return (
      <Layout>
        <div className="flex items-center justify-center min-h-[60vh]">
          <div className="w-10 h-10 border-4 border-red-600 border-t-transparent rounded-full animate-spin" />
        </div>
      </Layout>
    );
  }

  const planLabel = PLANS[quota?.plan]?.label || quota?.plan || 'Free';
  const used = quota?.used ?? 0;
  const limit = quota?.limit;
  const isUnlimited = limit === null || quota?.plan === 'gold';
  const percentage = isUnlimited ? 0 : Math.min(100, Math.round((used / (limit || 1)) * 100));

  return (
    <Layout>
      <Head>
        <title>My Downloads — MyTube</title>
      </Head>

      <div className="w-full p-4 sm:p-6">
        {/* Top Header Card */}
        <div className="bg-[var(--card-bg)] border border-[var(--border-color)] rounded-3xl p-6 mb-8 shadow-lg relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-red-100 dark:bg-red-950/60 text-red-600 flex items-center justify-center shrink-0">
                <Download className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-[var(--text-primary)]">Download History & Quota</h1>
                <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                  Track your 24-hour rolling download activity and active plan limits.
                </p>
              </div>
            </div>

            {/* Quota Badge Container */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 bg-[var(--bg-secondary)] p-4 rounded-2xl border border-[var(--border-color)]">
              <div className="space-y-1 min-w-[160px]">
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="text-[var(--text-secondary)]">24h Quota</span>
                  <span className="text-red-600 uppercase font-bold">{planLabel}</span>
                </div>
                <div className="text-lg font-extrabold text-[var(--text-primary)]">
                  {isUnlimited ? (
                    <span className="flex items-center gap-1 text-amber-500">
                      <Crown className="w-4 h-4 fill-current" /> Unlimited
                    </span>
                  ) : (
                    <span>{used} / {limit} Used</span>
                  )}
                </div>
                {!isUnlimited && (
                  <div className="w-full bg-[var(--border-color)] h-1.5 rounded-full overflow-hidden">
                    <div
                      className="bg-red-600 h-full transition-all duration-300"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                )}
              </div>

              {!isUnlimited && (
                <Link
                  href="/pricing"
                  className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-4 py-2.5 rounded-full uppercase tracking-wider transition-colors shrink-0 flex items-center gap-1.5 shadow"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Upgrade
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Video Download History List */}
        {(() => {
          const uniqueDownloads = Array.from(
            new Map(downloads.filter((d) => d.video?.id).map((d) => [d.video.id, d])).values()
          );

          return (
            <>
              <h2 className="text-xl font-bold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                <HardDrive className="w-5 h-5 text-red-600" />
                <span>Downloaded Videos ({uniqueDownloads.length})</span>
              </h2>

              {uniqueDownloads.length === 0 ? (
                <div className="text-center py-16 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-3xl p-6">
                  <Download className="w-12 h-12 text-[var(--text-secondary)] mx-auto mb-3 opacity-40" />
                  <h3 className="text-lg font-bold text-[var(--text-primary)]">No Download History Yet</h3>
                  <p className="text-sm text-[var(--text-secondary)] max-w-sm mx-auto mt-1">
                    Videos you download will be logged here for quick access and offline verification.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                  {uniqueDownloads.map((item) => {
                    const downloadedDate = item.downloaded_at
                      ? new Date(item.downloaded_at).toLocaleDateString('en-IN', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : '';

                    return (
                      <div key={item.id} className="relative group">
                        <VideoCard video={item.video} />
                        <div className="mt-1.5 flex items-center gap-1 text-[11px] text-[var(--text-secondary)] font-medium px-1">
                          <Calendar className="w-3 h-3 text-red-600" />
                          <span>Downloaded {downloadedDate}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          );
        })()}
      </div>
    </Layout>
  );
}
