import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Menu, Search, Video, UserCircle, LogOut, Clock, ThumbsUp, Bookmark, Mic } from 'lucide-react';
import { useUser } from '../lib/AuthContext';
import AuthModal from './AuthModal';
import ChannelDialog from './ChannelDialog';
import UploadDialog from './UploadDialog';

export default function Navbar({ onMenuClick }) {
  const { user, logout } = useUser();
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [channelDialogOpen, setChannelDialogOpen] = useState(false);
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 h-14 bg-white flex items-center justify-between px-4 z-50 border-b border-gray-200">
        {/* Left: Menu Hamburger & Logo */}
        <div className="flex items-center gap-4 shrink-0">
          <button 
            onClick={onMenuClick} 
            className="p-2 hover:bg-gray-100 rounded-full transition-colors active:scale-95"
            title="Toggle sidebar"
          >
            <Menu className="w-5 h-5 text-gray-700" />
          </button>
          <Link href="/" className="flex items-center gap-1 group">
            <div className="bg-[#FF0000] text-white p-1 rounded-xl flex items-center justify-center shadow-sm">
              <svg viewBox="0 0 24 24" fill="currentColor" className="w-5 h-5">
                <path d="M8 5v14l11-7z" />
              </svg>
            </div>
            <span className="font-bold text-xl tracking-tighter text-gray-900 font-sans">MyTube</span>
          </Link>
        </div>

        {/* Center: YouTube Search Bar */}
        <div className="flex-1 max-w-2xl px-4 flex items-center justify-center">
          <form onSubmit={handleSearch} className="flex items-center w-full max-w-lg">
            <div className="flex w-full border border-gray-300 rounded-full overflow-hidden focus-within:border-blue-600 focus-within:shadow-sm transition-all bg-white">
              <input
                type="text"
                placeholder="Search"
                className="flex-1 px-4 py-1.5 outline-none text-sm text-gray-900 bg-transparent min-w-0"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button 
                type="submit" 
                className="px-5 bg-gray-50 border-l border-gray-300 hover:bg-gray-100 flex items-center justify-center transition-colors"
                title="Search"
              >
                <Search className="w-4 h-4 text-gray-600" />
              </button>
            </div>
            <button 
              type="button" 
              className="ml-3 p-2 bg-gray-100 hover:bg-gray-200 rounded-full hidden sm:flex items-center justify-center shrink-0 transition-colors"
              title="Search with voice"
            >
              <Mic className="w-4 h-4 text-gray-700" />
            </button>
          </form>
        </div>

        {/* Right: Upload & User Menu */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {!user ? (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="flex items-center gap-2 border border-gray-300 text-blue-600 px-3.5 py-1.5 rounded-full hover:bg-blue-50 font-medium text-sm transition-colors"
            >
              <UserCircle className="w-5 h-5" />
              Sign in
            </button>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3 relative">
              <button
                onClick={() => setUploadDialogOpen(true)}
                className="p-2 hover:bg-gray-100 rounded-full transition-colors"
                title="Upload video"
              >
                <Video className="w-5 h-5 text-gray-700" />
              </button>

              <button
                onClick={() => setDropdownOpen(!dropdownOpen)}
                className="w-8 h-8 rounded-full overflow-hidden bg-gray-200 ring-2 ring-transparent hover:ring-gray-300 transition-all"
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
                <div className="absolute right-0 top-11 w-64 bg-white border border-gray-200 rounded-2xl shadow-xl py-2 flex flex-col z-50 text-gray-800">
                  <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full overflow-hidden bg-gray-200 shrink-0">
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
                      <span className="text-xs text-gray-500 truncate">{user.email}</span>
                    </div>
                  </div>

                  <div className="py-1.5 border-b border-gray-100 text-sm">
                    {user.channel_name ? (
                      <Link 
                        href={`/channel/${user.id}`} 
                        onClick={() => setDropdownOpen(false)} 
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-100 transition-colors"
                      >
                        <UserCircle className="w-5 h-5 text-gray-600" /> Your channel
                      </Link>
                    ) : (
                      <button 
                        onClick={() => { setDropdownOpen(false); setChannelDialogOpen(true); }} 
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-100 text-left transition-colors"
                      >
                        <UserCircle className="w-5 h-5 text-gray-600" /> Create channel
                      </button>
                    )}
                    <Link 
                      href="/history" 
                      onClick={() => setDropdownOpen(false)} 
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-100 transition-colors"
                    >
                      <Clock className="w-5 h-5 text-gray-600" /> History
                    </Link>
                    <Link 
                      href="/liked" 
                      onClick={() => setDropdownOpen(false)} 
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-100 transition-colors"
                    >
                      <ThumbsUp className="w-5 h-5 text-gray-600" /> Liked videos
                    </Link>
                    <Link 
                      href="/watch-later" 
                      onClick={() => setDropdownOpen(false)} 
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-gray-100 transition-colors"
                    >
                      <Bookmark className="w-5 h-5 text-gray-600" /> Watch later
                    </Link>
                  </div>

                  <div className="pt-1.5 text-sm">
                    <button
                      onClick={() => { setDropdownOpen(false); logout(); }}
                      className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-gray-100 text-left text-red-600 font-medium transition-colors"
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
