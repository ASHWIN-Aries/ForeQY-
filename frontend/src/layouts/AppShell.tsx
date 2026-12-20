import React, { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Briefcase,
  MessageSquareText,
  FileText,
  Smartphone,
  UserCircle2,
  LogOut,
  Search,
  ShieldCheck,
  WifiOff,
  RefreshCw,
  Shield,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { ForeqyLogo } from '../components/ForeqyLogo';
import { FloatingForeqyChat } from '../components/FloatingForeqyChat';
import { useAuth } from '../hooks/useAuth';

export const AppShell: React.FC = () => {
  const { user, logout, selectedCaseId } = useAuth();
  const navigate = useNavigate();
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(true);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const desktopNav = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/cases', label: 'Cases', icon: Briefcase },
    { to: '/assistant', label: 'ForeQY Assistant', icon: MessageSquareText },
    { to: '/evidence', label: 'Evidence Library', icon: FileText },
    { to: '/field', label: 'ForeQY Field Mode', icon: Smartphone },
    ...(user?.role === 'Administrator' ? [{ to: '/admin', label: 'Admin Console', icon: Shield }] : []),
    { to: '/profile', label: 'Profile', icon: UserCircle2 },
  ];

  const mobileNav = [
    { to: '/', label: 'Home', icon: LayoutDashboard },
    { to: '/cases', label: 'Cases', icon: Briefcase },
    { to: '/assistant', label: 'Ask AI', icon: MessageSquareText },
    { to: '/evidence', label: 'Evidence', icon: FileText },
    { to: '/profile', label: 'Profile', icon: UserCircle2 },
  ];

  return (
    <div className="min-h-screen bg-[#080D18] text-[#F1F5F9] flex flex-col lg:flex-row">
      {/* Desktop Sidebar (Collapsible) */}
      {sidebarOpen && (
        <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#111B2E] border-r border-slate-800/80 z-30">
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-800/80">
            <ForeqyLogo size={32} subtitle="Forensic Query AI" />
            <button
              onClick={() => setSidebarOpen(false)}
              title="Close sidebar"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#17243B] cursor-pointer"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          </div>

        <nav className="flex-1 px-3 py-5 space-y-1.5 overflow-y-auto">
          {desktopNav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#168BFF]/15 text-[#35D5E8] border border-[#168BFF]/30'
                    : 'text-slate-300 hover:bg-[#17243B] hover:text-white border border-transparent'
                }`
              }
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-800/80 space-y-3">
          <div className="bg-[#17243B] rounded-xl p-3 border border-slate-700/50">
            <div className="flex items-center gap-2 text-xs text-[#35D5E8] font-medium mb-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{user?.role}</span>
            </div>
            <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
            <p className="text-xs text-slate-400 truncate">{user?.email}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-300 hover:text-white hover:bg-red-500/15 border border-slate-700/60 hover:border-red-500/40 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
        </aside>
      )}

      {/* Main Content Wrapper */}
      <div className={`flex-1 ${sidebarOpen ? 'lg:pl-64' : 'lg:pl-0'} flex flex-col min-h-screen pb-20 lg:pb-0 transition-all duration-200`}>
        {/* Top Header */}
        <header className="sticky top-0 z-20 h-16 bg-[#080D18]/90 backdrop-blur-md border-b border-slate-800/80 px-4 lg:px-6 flex items-center justify-between gap-3">
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              title="Open sidebar"
              className="hidden lg:inline-flex p-2 rounded-xl bg-[#111B2E] border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          )}
          <div className="flex items-center gap-3 lg:hidden">
            <ForeqyLogo size={30} />
          </div>

          <div className="hidden md:flex items-center flex-1 max-w-md relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3" />
            <input
              type="text"
              placeholder="Search cases or evidence..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const val = (e.target as HTMLInputElement).value.trim();
                  if (val) navigate(`/cases?q=${encodeURIComponent(val)}`);
                }
              }}
              className="w-full bg-[#111B2E] border border-slate-800 rounded-xl pl-9 pr-3 py-2 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-[#168BFF]"
            />
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            {selectedCaseId && (
              <button
                onClick={() => navigate(`/cases/${selectedCaseId}`)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#17243B] border border-[#168BFF]/30 text-xs font-medium text-[#35D5E8] hover:bg-[#168BFF]/15 transition-colors cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Active Case #{selectedCaseId}</span>
              </button>
            )}
            <button
              onClick={() => navigate('/field')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Field Mode</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          {!isOnline && (
            <div className="mb-4 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0 text-red-400" />
                <span>Connection unavailable. Connect to the internet to query case evidence.</span>
              </div>
              <button
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-white font-medium self-start sm:self-auto cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#111B2E]/95 backdrop-blur-md border-t border-slate-800 px-1 py-1.5 grid grid-cols-5">
        {mobileNav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center py-1.5 rounded-lg text-[11px] font-medium transition-colors ${
                isActive ? 'text-[#35D5E8]' : 'text-slate-400 hover:text-slate-200'
              }`
            }
          >
            <Icon className="w-5 h-5 mb-0.5" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Floating Proactive ForeQY RAG Chatbot */}
      <FloatingForeqyChat />
    </div>
  );
};
