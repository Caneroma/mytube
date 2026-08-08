import React, { useState } from 'react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';

export default function Layout({ children, fullWidth = false }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const closeSidebar = () => {
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-primary)] text-[var(--text-primary)] transition-colors">
      {/* Top Navbar fixed */}
      <Navbar onMenuClick={toggleSidebar} />

      {/* Main Layout Area below 56px navbar */}
      <div className="flex flex-1 pt-14 min-h-screen">
        {/* Left Sidebar */}
        <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />
        
        {/* Main Page Body */}
        <main className={`flex-1 min-w-0 bg-[var(--bg-primary)] pb-16 md:pb-0 ${fullWidth ? 'p-0' : 'p-4 sm:p-6'}`}>
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <MobileNav />
    </div>
  );
}
