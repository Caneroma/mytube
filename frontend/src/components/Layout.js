import React, { useState } from 'react';
import Navbar from './Navbar';
import Sidebar from './Sidebar';

export default function Layout({ children, fullWidth = false }) {
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Top Navbar fixed */}
      <Navbar onMenuClick={toggleSidebar} />

      {/* Main Layout Area below 56px navbar */}
      <div className="flex flex-1 pt-14 min-h-screen">
        {/* Left Sidebar */}
        <Sidebar isOpen={sidebarOpen} />
        
        {/* Main Page Body */}
        <main className={`flex-1 min-w-0 bg-white ${fullWidth ? 'p-0' : 'p-4 sm:p-6'}`}>
          {children}
        </main>
      </div>
    </div>
  );
}
