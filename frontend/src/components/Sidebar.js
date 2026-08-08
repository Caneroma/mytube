import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Home, Clock, ThumbsUp, Bookmark, UserSquare, Crown, Download, X } from 'lucide-react';
import { useUser } from '../lib/AuthContext';
import axiosInstance from '../lib/axiosInstance';

export default function Sidebar({ isOpen, onClose }) {
  const router = useRouter();
  const { user } = useUser();
  const [subscribedChannels, setSubscribedChannels] = useState([]);

  useEffect(() => {
    if (user) {
      fetchSubscriptions();
    } else {
      setSubscribedChannels([]);
    }
  }, [user, router.asPath]);

  // Close mobile drawer on route change
  useEffect(() => {
    if (isOpen && onClose) onClose();
  }, [router.asPath]);

  const fetchSubscriptions = async () => {
    try {
      const res = await axiosInstance.get('/api/subscriptions/mine');
      setSubscribedChannels(res.data || []);
    } catch (e) {
      console.warn('Failed to fetch sidebar subscriptions', e);
    }
  };

  const links = [
    { name: 'Home', path: '/', icon: <Home className="w-5 h-5" /> },
    { name: 'Subscription Plans', path: '/pricing', icon: <Crown className="w-5 h-5 text-amber-500" /> },
    ...(user ? [
      { name: 'My Downloads', path: '/downloads', icon: <Download className="w-5 h-5" /> },
      { name: 'History', path: '/history', icon: <Clock className="w-5 h-5" /> },
      { name: 'Liked Videos', path: '/liked', icon: <ThumbsUp className="w-5 h-5" /> },
      { name: 'Watch Later', path: '/watch-later', icon: <Bookmark className="w-5 h-5" /> },
    ] : []),
  ];

  if (user && user.channel_name) {
    links.push({ name: 'Your Channel', path: `/channel/${user.id}`, icon: <UserSquare className="w-5 h-5" /> });
  }

  const renderNavLinks = () => (
    <>
      <div className="flex flex-col gap-0.5">
        {links.map((link) => {
          const active = router.pathname === link.path;
          return (
            <Link
              key={link.path}
              href={link.path}
              className={`flex items-center gap-6 px-3 py-2.5 rounded-xl hover:bg-[var(--bg-secondary)] transition-colors ${
                active ? 'bg-[var(--bg-secondary)] font-medium text-[var(--text-primary)]' : 'text-[var(--text-primary)]'
              }`}
            >
              <div className={`${active ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>{link.icon}</div>
              <span className="text-sm tracking-tight">{link.name}</span>
            </Link>
          );
        })}
      </div>

      {/* Subscribed Channels List */}
      {user && subscribedChannels.length > 0 && (
        <div className="border-t border-[var(--border-color)] mt-3 pt-3">
          <h3 className="px-3 text-xs font-semibold text-[var(--text-secondary)] uppercase tracking-wider mb-2">
            Subscriptions
          </h3>
          <div className="flex flex-col gap-0.5">
            {subscribedChannels.map((ch) => {
              const channelPath = `/channel/${ch.id}`;
              const active = router.asPath === channelPath;
              const chName = ch.channel_name || ch.name || 'Channel';
              return (
                <Link
                  key={ch.id}
                  href={channelPath}
                  className={`flex items-center gap-4 px-3 py-2 rounded-xl hover:bg-[var(--bg-secondary)] transition-colors ${
                    active ? 'bg-[var(--bg-secondary)] font-medium text-[var(--text-primary)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  <div className="w-6 h-6 rounded-full overflow-hidden bg-[var(--bg-secondary)] shrink-0">
                    {ch.avatar_url ? (
                      <img src={ch.avatar_url} alt={chName} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-blue-600 text-white font-bold text-[10px]">
                        {chName.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <span className="text-sm truncate">{chName}</span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {!user && (
        <div className="py-4 px-4 border-t border-[var(--border-color)] mt-4">
          <p className="text-sm text-[var(--text-secondary)] mb-3 leading-snug">Sign in to like videos, comment, and subscribe.</p>
          <Link 
            href="/"
            className="inline-flex items-center gap-2 border border-[var(--border-color)] text-blue-600 dark:text-blue-400 px-3.5 py-1.5 rounded-full hover:bg-blue-50 dark:hover:bg-blue-950/30 font-medium text-sm transition-colors"
          >
            <UserSquare className="w-4 h-4" />
            Sign in
          </Link>
        </div>
      )}

      <div className="border-t border-[var(--border-color)] mt-4 pt-4 px-3 text-[12px] text-[var(--text-secondary)] flex flex-col gap-2">
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          <span className="hover:underline cursor-pointer">About</span>
          <span className="hover:underline cursor-pointer">Press</span>
          <span className="hover:underline cursor-pointer">Copyright</span>
          <span className="hover:underline cursor-pointer">Contact us</span>
        </div>
        <div className="text-[11px] text-[var(--text-secondary)] opacity-75 mt-2">© 2026 MyTube LLC</div>
      </div>
    </>
  );

  return (
    <>
      {/* Mobile Drawer Overlay (< 768px) */}
      {isOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs" onClick={onClose} />
          <aside className="relative w-64 max-w-[80vw] bg-[var(--sidebar-bg)] h-full z-50 p-4 flex flex-col overflow-y-auto border-r border-[var(--border-color)] shadow-2xl transition-colors">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-[var(--border-color)]">
              <span className="font-bold text-lg text-[var(--text-primary)]">Navigation</span>
              <button onClick={onClose} className="p-1 hover:bg-[var(--bg-secondary)] rounded-full text-[var(--text-primary)]">
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavLinks()}
          </aside>
        </div>
      )}

      {/* Desktop Mini Sidebar (64px wide, collapsed) */}
      {!isOpen && (
        <aside className="w-16 hidden sm:flex flex-col items-center py-2 bg-[var(--sidebar-bg)] shrink-0 sticky top-14 h-[calc(100vh-56px)] border-r border-[var(--border-color)] z-30 overflow-y-auto transition-colors">
          {links.map((link) => {
            const active = router.pathname === link.path;
            return (
              <Link 
                key={link.path} 
                href={link.path} 
                className={`flex flex-col items-center justify-center w-[64px] py-3 rounded-xl hover:bg-[var(--bg-secondary)] transition-colors my-1 ${active ? 'bg-[var(--bg-secondary)] font-bold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}
                title={link.name}
              >
                {link.icon}
                <span className="text-[10px] mt-1 truncate w-full text-center px-1 font-normal">{link.name}</span>
              </Link>
            );
          })}
        </aside>
      )}

      {/* Desktop Expanded Sidebar (240px wide) */}
      {isOpen && (
        <aside className="w-60 bg-[var(--sidebar-bg)] shrink-0 sticky top-14 h-[calc(100vh-56px)] overflow-y-auto z-30 hidden md:block px-3 py-3 border-r border-[var(--border-color)] transition-colors">
          {renderNavLinks()}
        </aside>
      )}
    </>
  );
}
