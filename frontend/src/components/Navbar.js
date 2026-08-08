import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Menu, Search, Video, UserCircle, LogOut, Clock, ThumbsUp, Bookmark, Mic, Sun, Moon } from 'lucide-react';
import { useUser } from '../lib/AuthContext';
import { useTheme } from '../lib/ThemeContext';
import axiosInstance from '../lib/axiosInstance';
import AuthModal from './AuthModal';
import ChannelDialog from './ChannelDialog';
import UploadDialog from './UploadDialog';

export default function Navbar({ onMenuClick }) {
  const { user, logout, openAuthModal } = useUser();
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [channelDialogOpen, setChannelDialogOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    if (dropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [dropdownOpen]);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  const handleToggleTheme = async () => {
    const newTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(newTheme);
    if (user) {
      try {
        await axiosInstance.put('/api/auth/me/theme', { theme_preference: newTheme });
      } catch (e) {
        console.warn('Failed to sync theme preference to DB', e);
      }
    }
  };

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 h-14 bg-[var(--navbar-bg)] text-[var(--text-primary)] flex items-center justify-between px-4 z-50 border-b border-[var(--border-color)] transition-colors">
        {/* Left: Menu Hamburger & Logo */}
        <div className="flex items-center gap-4 shrink-0">
          <button 
            onClick={onMenuClick} 
            className="p-2 hover:bg-[var(--bg-secondary)] rounded-full transition-colors active:scale-95"
            title="Toggle sidebar"
          >
            <Menu className="w-5 h-5 text-[var(--text-primary)]" />
          </button>
          <Link href="/" className="flex items-center gap-1 group">
            <div className="bg-[#FF0000] text-white p-1 rounded-xl flex items-center justify-center shadow-sm">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
            <span className="font-bold text-xl tracking-tighter text-[var(--text-primary)] font-sans">MyTube</span>
          </Link>
        </div>

        {/* Center: YouTube Search Bar */}
        <div className="flex-1 max-w-2xl px-4 flex items-center justify-center">
          <form onSubmit={handleSearch} className="flex items-center w-full max-w-lg">
            <div className="flex w-full border border-[var(--border-color)] rounded-full overflow-hidden focus-within:border-blue-600 focus-within:shadow-sm transition-all bg-[var(--bg-primary)]">
              <input
                type="text"
                placeholder="Search"
                className="flex-1 px-4 py-1.5 outline-none text-sm text-[var(--text-primary)] bg-transparent min-w-0 placeholder:text-[var(--text-secondary)]"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button 
                type="submit" 
                className="px-5 bg-[var(--bg-secondary)] border-l border-[var(--border-color)] hover:opacity-80 flex items-center justify-center transition-colors"
                title="Search"
              >
                <Search className="w-4 h-4 text-[var(--text-secondary)]" />
              </button>
            </div>
            <button 
              type="button" 
              className="ml-3 p-2 bg-[var(--bg-secondary)] hover:opacity-80 rounded-full hidden sm:flex items-center justify-center shrink-0 transition-colors"
              title="Search with voice"
            >
              <Mic className="w-4 h-4 text-[var(--text-secondary)]" />
            </button>
          </form>
        </div>

        {/* Right: Theme Toggle, Upload & User Menu */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            onClick={handleToggleTheme}
            className="p-2 hover:bg-[var(--bg-secondary)] rounded-full transition-colors"
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? (
              <Sun className="w-5 h-5 text-yellow-400" />
            ) : (
              <Moon className="w-5 h-5 text-[var(--text-secondary)]" />
            )}
          </button>

          {!user ? (
            <button
              onClick={openAuthModal}
              className="flex items-center gap-2 border border-[var(--border-color)] text-blue-600 dark:text-blue-400 px-3.5 py-1.5 rounded-full hover:bg-blue-50 dark:hover:bg-blue-950/30 font-medium text-sm transition-colors"
            >
              <UserCircle className="w-5 h-5" />
              Sign in
            </button>
          ) : (
            <div ref={dropdownRef} className="flex items-center gap-2 sm:gap-3 relative">
              <button
                onClick={() => setUploadDialogOpen(true)}
                className="p-2 hover:bg-[var(--bg-secondary)] rounded-full transition-colors"
                title="Upload video"
              >
                <Video className="w-5 h-5 text-[var(--text-primary)]" />
              </button>

              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="w-8 h-8 rounded-full overflow-hidden bg-[var(--bg-secondary)] ring-2 ring-transparent hover:ring-[var(--border-color)] transition-all"
              >
                {user.avatar_url ? (
                  <img src={user.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-blue-600 text-white font-bold text-sm">
                    {user.name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                )}
              </button>

              {/* YouTube Profile Dropdown */}
              {dropdownOpen && (
                <div className="absolute right-0 top-11 w-64 bg-[var(--card-bg)] border border-[var(--border-color)] rounded-2xl shadow-xl py-2 flex flex-col z-50 text-[var(--text-primary)]">
                  <div className="px-4 py-3 border-b border-[var(--border-color)] flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-[var(--bg-secondary)] shrink-0">
                      {user.avatar_url ? (
                        <img src={user.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-blue-600 text-white font-bold text-base">
                          {user.name?.charAt(0).toUpperCase() || 'U'}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col min-w-0 flex-1">
                      <span className="font-medium text-sm truncate">{user.channel_name || user.name}</span>
                      <span className="text-xs text-[var(--text-secondary)] truncate">{user.email}</span>
                    </div>
                  </div>

                  <div className="py-1.5 border-b border-[var(--border-color)] text-sm">
                    {user.channel_name ? (
                      <Link 
                        href={`/channel/${user.id}`} 
                        onClick={() => setDropdownOpen(false)} 
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-secondary)] transition-colors"
                      >
                        <UserCircle className="w-5 h-5 text-[var(--text-secondary)]" /> Your channel
                      </Link>
                    ) : (
                      <button 
                        onClick={() => { setDropdownOpen(false); setChannelDialogOpen(true); }} 
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-secondary)] text-left transition-colors"
                      >
                        <UserCircle className="w-5 h-5 text-[var(--text-secondary)]" /> Create channel
                      </button>
                    )}
                    <Link 
                      href="/history" 
                      onClick={() => setDropdownOpen(false)} 
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-secondary)] transition-colors"
                    >
                      <Clock className="w-5 h-5 text-[var(--text-secondary)]" /> History
                    </Link>
                    <Link 
                      href="/liked" 
                      onClick={() => setDropdownOpen(false)} 
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-secondary)] transition-colors"
                    >
                      <ThumbsUp className="w-5 h-5 text-[var(--text-secondary)]" /> Liked videos
                    </Link>
                    <Link 
                      href="/watch-later" 
                      onClick={() => setDropdownOpen(false)} 
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-secondary)] transition-colors"
                    >
                      <Bookmark className="w-5 h-5 text-[var(--text-secondary)]" /> Watch later
                    </Link>
                  </div>

                  <div className="pt-1.5 text-sm">
                    <button
                      onClick={() => { setDropdownOpen(false); logout(); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--bg-secondary)] text-left text-red-600 font-medium transition-colors"
                    >
                      <LogOut className="w-5 h-5" /> Sign out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </nav>

      {authModalOpen && <AuthModal onClose={() => setAuthModalOpen(false)} />}
      {channelDialogOpen && <ChannelDialog isOpen={true} onClose={() => setChannelDialogOpen(false)} mode="create" />}
      {uploadDialogOpen && <UploadDialog isOpen={true} onClose={() => setUploadDialogOpen(false)} />}
    </>
  );
}
