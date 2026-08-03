import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Home, Clock, ThumbsUp, Bookmark, UserSquare } from 'lucide-react';
import { useUser } from '../lib/AuthContext';
import axiosInstance from '../lib/axiosInstance';

export default function Sidebar({ isOpen }) {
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
    ...(user ? [
      { name: 'History', path: '/history', icon: <Clock className="w-5 h-5" /> },
      { name: 'Liked Videos', path: '/liked', icon: <ThumbsUp className="w-5 h-5" /> },
      { name: 'Watch Later', path: '/watch-later', icon: <Bookmark className="w-5 h-5" /> },
    ] : []),
  ];

  if (user && user.channel_name) {
    links.push({ name: 'Your Channel', path: `/channel/${user.id}`, icon: <UserSquare className="w-5 h-5" /> });
  }

  // Mini collapsed sidebar (72px wide)
  if (!isOpen) {
    return (
      <aside className="w-18 hidden sm:flex flex-col items-center py-2 bg-white shrink-0 sticky top-14 h-[calc(100vh-56px)] border-r border-gray-100 z-30 overflow-y-auto">
        {links.map((link) => {
          const active = router.pathname === link.path;
          return (
            <Link 
              key={link.path} 
              href={link.path} 
              className={`flex flex-col items-center justify-center w-[64px] py-3 rounded-xl hover:bg-gray-100 transition-colors my-1 ${active ? 'bg-gray-100 font-bold text-black' : 'text-gray-700'}`}
              title={link.name}
            >
              {link.icon}
              <span className="text-[10px] mt-1 truncate w-full text-center px-1 font-normal">{link.name}</span>
            </Link>
          );
        })}
      </aside>
    );
  }

  // Expanded YouTube sidebar (240px wide)
  return (
    <aside className="w-60 bg-white shrink-0 sticky top-14 h-[calc(100vh-56px)] overflow-y-auto z-30 hidden md:block px-3 py-3 border-r border-gray-100">
      <div className="flex flex-col gap-0.5">
        {links.map((link) => {
          const active = router.pathname === link.path;
          return (
            <Link
              key={link.path}
              href={link.path}
              className={`flex items-center gap-6 px-3 py-2.5 rounded-xl hover:bg-gray-100 transition-colors ${active ? 'bg-gray-100 font-medium text-black' : 'text-gray-800'}`}
            >
              <div className={`${active ? 'text-black' : 'text-gray-700'}`}>{link.icon}</div>
              <span className="text-sm tracking-tight">{link.name}</span>
            </Link>
          );
        })}
      </div>

      {/* Subscribed Channels List */}
      {user && subscribedChannels.length > 0 && (
        <div className="border-t border-gray-200 mt-3 pt-3">
          <h3 className="px-3 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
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
                  className={`flex items-center gap-4 px-3 py-2 rounded-xl hover:bg-gray-100 transition-colors ${
                    active ? 'bg-gray-100 font-medium text-black' : 'text-gray-800'
                  }`}
                >
                  <div className="w-6 h-6 rounded-full overflow-hidden bg-gray-200 shrink-0">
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
        <div className="py-4 px-4 border-t border-gray-200 mt-4">
          <p className="text-sm text-gray-700 mb-3 leading-snug">Sign in to like videos, comment, and subscribe.</p>
          <Link 
            href="/"
            className="inline-flex items-center gap-2 border border-gray-300 text-blue-600 px-3.5 py-1.5 rounded-full hover:bg-blue-50 font-medium text-sm transition-colors"
          >
            <UserSquare className="w-4 h-4" />
            Sign in
          </Link>
        </div>
      )}

      <div className="border-t border-gray-200 mt-4 pt-4 px-3 text-[12px] text-gray-500 flex flex-col gap-2">
        <div className="flex flex-wrap gap-x-2 gap-y-1">
          <span className="hover:underline cursor-pointer">About</span>
          <span className="hover:underline cursor-pointer">Press</span>
          <span className="hover:underline cursor-pointer">Copyright</span>
          <span className="hover:underline cursor-pointer">Contact us</span>
        </div>
        <div className="text-[11px] text-gray-400 mt-2">© 2026 MyTube LLC</div>
      </div>
    </aside>
  );
}
