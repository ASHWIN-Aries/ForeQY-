import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, LogOut, Mail, User as UserIcon } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';

export const ProfilePage: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-white">Investigator Profile</h1>
        <p className="text-xs sm:text-sm text-slate-400">
          Session identity and role-based access permissions.
        </p>
      </div>

      <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#168BFF]/15 border border-[#168BFF]/30 flex items-center justify-center">
            <UserIcon className="w-7 h-7 text-[#35D5E8]" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{user?.name}</h2>
            <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#35D5E8] mt-0.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{user?.role}</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-800 text-sm">
          <div className="bg-[#17243B] rounded-xl p-3.5 border border-slate-700/60">
            <div className="text-xs text-slate-400">Username</div>
            <div className="font-mono text-white mt-0.5">{user?.username}</div>
          </div>
          <div className="bg-[#17243B] rounded-xl p-3.5 border border-slate-700/60">
            <div className="text-xs text-slate-400 flex items-center gap-1">
              <Mail className="w-3 h-3" /> Email
            </div>
            <div className="text-white mt-0.5 truncate">{user?.email}</div>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-sm font-semibold text-red-300 cursor-pointer"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );
};
