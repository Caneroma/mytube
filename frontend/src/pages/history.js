import React, { useEffect, useState } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import Layout from '../components/Layout';
import VideoCard from '../components/VideoCard';
import axiosInstance from '../lib/axiosInstance';
import { useUser } from '../lib/AuthContext';
import { formatDistanceToNow } from 'date-fns';
import { Trash2, Pause, Play, Settings, X, Check, ShieldAlert } from 'lucide-react';

export default function History() {
  const { user, loading: authLoading } = useUser();
  const router = useRouter();
  const [historyItems, setHistoryItems] = useState([]);
  const [loading, setLoading] = useState(true);

  // Custom UI Modals & Toast State
  const [isPaused, setIsPaused] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showManageModal, setShowManageModal] = useState(false);
  const [toastMessage, setToastMessage] = useState(null);

  // Manage History Settings State
  const [autoDeleteOption, setAutoDeleteOption] = useState('off');
  const [includeSearches, setIncludeSearches] = useState(true);
  const [includeWatchActivity, setIncludeWatchActivity] = useState(true);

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

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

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

  const handleClearHistory = async () => {
    setShowClearConfirm(false);
    try {
      await axiosInstance.delete('/api/history');
      setHistoryItems([]);
      showToast('Watch history successfully cleared');
    } catch (error) {
      console.error('Failed to clear history', error);
      showToast('Failed to clear watch history');
    }
  };

  const togglePauseHistory = () => {
    const nextState = !isPaused;
    setIsPaused(nextState);
    showToast(nextState ? 'Watch history paused' : 'Watch history resumed');
  };

  if (authLoading || !user) return null;

  return (
    <Layout>
      <Head>
        <title>Watch history - MyTube</title>
      </Head>

      {/* Floating Reactive Toast Notification (above MobileNav on mobile) */}
      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-6 right-4 left-4 sm:left-auto sm:right-6 z-50 bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--border-color)] px-4 py-3 rounded-2xl shadow-2xl flex items-center justify-between sm:justify-start space-x-3 animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="flex items-center space-x-2.5">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <span className="text-xs font-semibold">{toastMessage}</span>
          </div>
          <button onClick={() => setToastMessage(null)} className="text-[var(--text-secondary)] hover:text-[var(--text-primary)]">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="w-full py-4 px-2 sm:px-4 flex flex-col md:flex-row gap-6 md:gap-8">
        
        {/* Left History List */}
        <div className="flex-1 flex flex-col min-w-0">
          <div className="flex items-center justify-between mb-6">
            <h1 className="text-xl sm:text-2xl font-bold text-[var(--text-primary)]">Watch history</h1>
            {isPaused && (
              <span className="px-3 py-1 bg-amber-500/10 border border-amber-500/30 text-amber-600 text-xs font-bold rounded-full flex items-center space-x-1.5 animate-pulse">
                <Pause size={12} />
                <span>History Paused</span>
              </span>
            )}
          </div>
          
          {loading ? (
            <div className="py-12 text-center text-[var(--text-secondary)] font-medium text-sm">Loading history...</div>
          ) : historyItems.length === 0 ? (
            <div className="py-20 text-[var(--text-secondary)] font-medium text-center sm:text-left">This list has no videos.</div>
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
                    <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-secondary)] mb-2">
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
          <div className="bg-[var(--card-bg)] rounded-2xl p-3 sm:p-4 border border-[var(--border-color)] flex flex-col gap-1 text-sm font-medium">
            <button 
              onClick={() => setShowClearConfirm(true)}
              className="flex items-center gap-3 py-2.5 px-3 hover:bg-[var(--bg-secondary)] active:scale-[0.98] rounded-xl transition-all text-left text-[var(--text-primary)]"
            >
              <Trash2 className="w-4 h-4 text-red-600 shrink-0" />
              <span>Clear all watch history</span>
            </button>
            <button 
              onClick={togglePauseHistory}
              className={`flex items-center gap-3 py-2.5 px-3 rounded-xl transition-all active:scale-[0.98] text-left font-medium ${
                isPaused 
                  ? 'bg-amber-500/10 text-amber-600 border border-amber-500/30' 
                  : 'hover:bg-[var(--bg-secondary)] text-[var(--text-primary)]'
              }`}
            >
              {isPaused ? <Play className="w-4 h-4 text-amber-600 shrink-0" /> : <Pause className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />}
              <span>{isPaused ? 'Resume watch history' : 'Pause watch history'}</span>
            </button>
            <button 
              onClick={() => setShowManageModal(true)}
              className="flex items-center gap-3 py-2.5 px-3 hover:bg-[var(--bg-secondary)] active:scale-[0.98] rounded-xl transition-all text-left text-[var(--text-primary)]"
            >
              <Settings className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <span>Manage all history</span>
            </button>
          </div>
        </div>
      </div>

      {/* ── CLEAR HISTORY CONFIRMATION MODAL ── */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 select-none">
          <div className="bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl p-5 sm:p-6 w-full max-w-md shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center space-x-3">
              <div className="p-3 bg-red-600/10 text-red-600 rounded-2xl shrink-0">
                <ShieldAlert size={22} />
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text-primary)]">Clear Watch History?</h3>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">Your watch history will be cleared from all devices.</p>
              </div>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              This action cannot be undone. Video recommendations across MyTube will be reset based on your account activity.
            </p>
            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="px-4 py-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] rounded-full hover:bg-[var(--bg-secondary)] transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleClearHistory}
                className="px-5 py-2 text-xs font-bold text-white bg-red-600 hover:bg-red-700 active:scale-95 rounded-full transition-all shadow-sm"
              >
                Clear Watch History
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MANAGE HISTORY SETTINGS MODAL ── */}
      {showManageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150 select-none">
          <div className="bg-[var(--card-bg)] text-[var(--text-primary)] border border-[var(--border-color)] rounded-3xl p-5 sm:p-6 w-full max-w-lg shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[var(--border-color)] pb-4">
              <div className="flex items-center space-x-2.5">
                <Settings className="w-5 h-5 text-blue-600 shrink-0" />
                <h3 className="text-base font-bold text-[var(--text-primary)]">History & Privacy Controls</h3>
              </div>
              <button
                onClick={() => setShowManageModal(false)}
                className="p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-secondary)] rounded-full transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Auto-Delete Settings */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider block">Auto-Delete Activity</label>
              <p className="text-xs text-[var(--text-secondary)]">Automatically delete history older than a specified duration.</p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                {[
                  { id: 'off', label: 'Don\'t auto-delete' },
                  { id: '3m', label: '3 Months' },
                  { id: '18m', label: '18 Months' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setAutoDeleteOption(opt.id)}
                    className={`py-2.5 px-3 rounded-2xl text-xs font-bold border transition-all active:scale-95 ${
                      autoDeleteOption === opt.id
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-primary)] border-[var(--border-color)] hover:border-blue-600/50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <div className="space-y-3 pt-2 border-t border-[var(--border-color)]">
              <label className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider block">Activity Controls</label>
              
              <div className="flex items-center justify-between p-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl">
                <div className="pr-2">
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">Include YouTube searches</h4>
                  <p className="text-[11px] text-[var(--text-secondary)]">Saves search queries to improve predictions</p>
                </div>
                <button
                  onClick={() => setIncludeSearches(!includeSearches)}
                  className={`w-10 h-6 rounded-full transition-colors p-1 shrink-0 ${includeSearches ? 'bg-blue-600' : 'bg-[var(--border-color)]'}`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full transition-transform ${includeSearches ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>

              <div className="flex items-center justify-between p-3 bg-[var(--bg-secondary)] border border-[var(--border-color)] rounded-2xl">
                <div className="pr-2">
                  <h4 className="text-xs font-bold text-[var(--text-primary)]">Include watch activity</h4>
                  <p className="text-[11px] text-[var(--text-secondary)]">Saves videos watched on MyTube</p>
                </div>
                <button
                  onClick={() => setIncludeWatchActivity(!includeWatchActivity)}
                  className={`w-10 h-6 rounded-full transition-colors p-1 shrink-0 ${includeWatchActivity ? 'bg-blue-600' : 'bg-[var(--border-color)]'}`}
                >
                  <div className={`w-4 h-4 bg-white rounded-full transition-transform ${includeWatchActivity ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-[var(--border-color)]">
              <button
                onClick={() => {
                  setShowManageModal(false);
                  showToast('History privacy settings saved');
                }}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-full text-xs font-bold transition-all active:scale-98 shadow-sm flex items-center justify-center space-x-1.5"
              >
                <Check size={14} />
                <span>Save Preferences</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
