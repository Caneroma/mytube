import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Home, Search, Crown, Download, UserCircle } from 'lucide-react';
import { useUser } from '../lib/AuthContext';

export default function MobileNav() {
  const router = useRouter();
  const { user } = useUser();

  const navItems = [
    { label: 'Home', path: '/', icon: <Home className="w-5 h-5" /> },
    { label: 'Search', path: '/search', icon: <Search className="w-5 h-5" /> },
    { label: 'Plans', path: '/pricing', icon: <Crown className="w-5 h-5 text-amber-500" /> },
    ...(user ? [{ label: 'Downloads', path: '/downloads', icon: <Download className="w-5 h-5" /> }] : []),
    { label: 'You', path: user ? '/history' : '/', icon: <UserCircle className="w-5 h-5" /> },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 h-16 bg-[var(--navbar-bg)] border-t border-[var(--border-color)] z-40 md:hidden flex items-center justify-around px-2 transition-colors">
      {navItems.map((item) => {
        const isActive = router.pathname === item.path;
        return (
          <Link
            key={item.label}
            href={item.path}
            className={`flex flex-col items-center justify-center flex-1 py-1 transition-colors ${
              isActive ? 'text-red-600 font-medium' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.icon}
            <span className="text-[10px] mt-0.5 tracking-tight">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
