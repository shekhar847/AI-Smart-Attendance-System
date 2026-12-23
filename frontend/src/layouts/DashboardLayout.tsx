"use client";

import { useEffect, useState } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import Footer from "../components/Footer";
import { cronTickAlerts } from "../api/alertApi";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const role = localStorage.getItem("user_role");
    if (role !== "admin" && role !== "teacher") return;

    const tick = () => {
      cronTickAlerts().catch(() => {});
    };
    tick();
    const interval = setInterval(tick, 60000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative flex min-h-screen bg-[#fffbea] dark:bg-[#090d16] text-slate-900 dark:text-slate-100 transition-colors duration-300 overflow-x-clip">
      {/* Background Ambient Glow Elements */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-amber-300/20 dark:bg-amber-500/10 blur-[120px] animate-pulse-glow" />
        <div
          className="absolute top-1/3 -right-40 h-96 w-96 rounded-full bg-yellow-200/25 dark:bg-orange-600/10 blur-[140px] animate-pulse-glow"
          style={{ animationDelay: "2s" }}
        />
        <div
          className="absolute -bottom-40 left-1/3 h-96 w-96 rounded-full bg-orange-200/20 dark:bg-yellow-600/10 blur-[130px] animate-pulse-glow"
          style={{ animationDelay: "1s" }}
        />
      </div>

      {/* Mobile Backdrop Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-900/60 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar Component */}
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Main Content Area */}
      <div className="relative z-10 flex min-h-screen flex-1 flex-col lg:ml-72 transition-all duration-300 min-w-0">
        {/* Sticky Header Topbar */}
        <header className="sticky top-0 z-50 w-full border-b border-amber-200/60 dark:border-slate-800/80 bg-[#fffbea]/95 dark:bg-[#0b0f19] backdrop-blur-md transition-all duration-300 shadow-sm">
          <Topbar onToggleSidebar={() => setSidebarOpen((prev) => !prev)} />
        </header>

        {/* Content Area */}
        <main className="flex-1 p-4 sm:p-6 md:p-8 min-w-0 overflow-x-hidden">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>

        {/* Global Footer */}
        <Footer />
      </div>
    </div>
  );
}
