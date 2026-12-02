import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import MobileDrawer from './MobileDrawer';

const AppLayout = () => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(() => {
    try {
      const saved = localStorage.getItem('erp_desktop_sidebar_open');
      return saved !== null ? saved === 'true' : true;
    } catch (_) {
      return true;
    }
  });

  const handleToggleSidebar = () => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setMobileMenuOpen((prev) => !prev);
    } else {
      setDesktopSidebarOpen((prev) => {
        const next = !prev;
        try {
          localStorage.setItem('erp_desktop_sidebar_open', String(next));
        } catch (_) {}
        return next;
      });
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50 overflow-x-clip">
      {/* Desktop Sidebar (Collapsible) */}
      {desktopSidebarOpen && (
        <div className="hidden md:block shrink-0 sticky top-0 h-screen">
          <Sidebar onToggleSidebar={handleToggleSidebar} />
        </div>
      )}

      {/* Mobile Drawer */}
      <MobileDrawer
        isOpen={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Header
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onToggleSidebar={handleToggleSidebar}
          desktopSidebarOpen={desktopSidebarOpen}
        />

        <main className="flex-1 p-3 sm:p-5 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>

        {/* Global Professional Footer */}
        <footer className="mt-auto border-t border-slate-200/80 bg-white/80 backdrop-blur-xs py-3.5 px-4 sm:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-center sm:text-left">
              <span className="font-bold text-slate-800">Ma Bishalaxmi Enterprise &amp; Jewellery Works</span>
              <span className="text-slate-300 hidden sm:inline">•</span>
              <span className="text-slate-600">Kakdwip, South 24 Parganas</span>
            </div>
            
            <div className="text-[11px] text-slate-400 text-center sm:text-right">
              &copy; {new Date().getFullYear()} Ma Bishalaxmi. All rights reserved.
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default AppLayout;

