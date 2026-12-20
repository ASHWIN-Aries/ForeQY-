import React, { useEffect, useState } from 'react';
import {
  Activity,
  Users,
  Briefcase,
  FileText,
  Clock,
  Bookmark,
  MessageSquareText,
  RefreshCw,
  UserPlus,
  X,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import type { UserRole } from '../types';

interface AdminOverview {
  server_time: string;
  metrics: {
    total_users: number;
    total_cases: number;
    open_cases: number;
    total_evidence: number;
    total_chunks: number;
    total_queries: number;
    total_timeline_events: number;
    total_saved_findings: number;
  };
  processing_breakdown: { status: string; count: number }[];
  case_status_breakdown: { status: string; count: number }[];
  users: {
    id: number;
    name: string;
    email: string;
    username: string;
    role: UserRole;
    assigned_cases: number;
  }[];
  recent_activity: {
    type: string;
    label: string;
    case_code: string;
    timestamp: string;
  }[];
}

export const AdminPage: React.FC = () => {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [showAddUser, setShowAddUser] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('Investigator');
  const [userErr, setUserErr] = useState<string | null>(null);

  const fetchOverview = async () => {
    try {
      const res = await apiRequest<AdminOverview>('/api/admin/overview');
      setData(res);
      setError(null);
    } catch (err: any) {
      setError(err?.message || 'Unable to load real-time admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
    if (!autoRefresh) return;
    const timer = setInterval(fetchOverview, 10000);
    return () => clearInterval(timer);
  }, [autoRefresh]);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserErr(null);
    try {
      await apiRequest('/api/admin/users', {
        method: 'POST',
        body: JSON.stringify({ name, email, username, password, role }),
      });
      setShowAddUser(false);
      setName('');
      setEmail('');
      setUsername('');
      setPassword('');
      await fetchOverview();
    } catch (err: any) {
      setUserErr(err?.message || 'Failed to create user.');
    }
  };

  if (loading && !data) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-56 bg-[#111B2E] rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 bg-[#111B2E] rounded-2xl border border-slate-800" />
          ))}
        </div>
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2 text-sm">
        <AlertCircle className="w-4 h-4" />
        <span>{error}</span>
      </div>
    );
  }

  const m = data?.metrics;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-white">Realtime Admin Console</h1>
            <span className="inline-flex items-center gap-1 text-[11px] px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <Activity className="w-3 h-3" /> Live
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Last synced: {data ? new Date(data.server_time).toLocaleTimeString() : '--'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setAutoRefresh((v) => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-medium border cursor-pointer ${
              autoRefresh
                ? 'bg-[#168BFF]/15 border-[#168BFF]/40 text-[#35D5E8]'
                : 'bg-[#111B2E] border-slate-800 text-slate-400'
            }`}
          >
            Auto-Sync: {autoRefresh ? 'ON (10s)' : 'OFF'}
          </button>
          <button
            onClick={fetchOverview}
            className="p-2 rounded-xl bg-[#17243B] border border-slate-700 text-slate-200 hover:text-white cursor-pointer"
            title="Refresh now"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            onClick={() => setShowAddUser(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>Add User</span>
          </button>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: 'Total Cases', value: m?.total_cases ?? 0, sub: `${m?.open_cases ?? 0} active`, icon: Briefcase },
          { label: 'Evidence Docs', value: m?.total_evidence ?? 0, sub: `${m?.total_chunks ?? 0} indexed chunks`, icon: FileText },
          { label: 'AI Queries', value: m?.total_queries ?? 0, sub: `${m?.total_timeline_events ?? 0} timeline events`, icon: MessageSquareText },
          { label: 'Team & Findings', value: m?.total_users ?? 0, sub: `${m?.total_saved_findings ?? 0} saved findings`, icon: Bookmark },
        ].map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="bg-[#111B2E] border border-slate-800 rounded-2xl p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{label}</span>
              <Icon className="w-4 h-4 text-[#35D5E8]" />
            </div>
            <div className="text-2xl font-bold text-white">{value}</div>
            <div className="text-[11px] text-slate-400">{sub}</div>
          </div>
        ))}
      </div>

      {/* Breakdowns + Live Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Evidence Processing Status</h2>
            {data?.processing_breakdown.map((row) => (
              <div key={row.status} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="capitalize text-slate-300">{row.status}</span>
                  <span className="font-mono text-[#35D5E8]">{row.count}</span>
                </div>
                <div className="h-2 rounded-full bg-[#17243B] overflow-hidden">
                  <div
                    className="h-full bg-[#168BFF]"
                    style={{
                      width: `${Math.min(100, (row.count / Math.max(m?.total_evidence || 1, 1)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#35D5E8]" />
              <h2 className="text-sm font-semibold text-white">Authorized Users ({data?.users.length})</h2>
            </div>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {data?.users.map((u) => (
                <div key={u.id} className="p-3 rounded-xl bg-[#17243B] border border-slate-700/60 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{u.name}</div>
                    <div className="text-slate-400 truncate">{u.email}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="px-2 py-0.5 rounded-full bg-[#080D18] text-[#35D5E8] text-[10px]">
                      {u.role}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-1">{u.assigned_cases} cases</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#35D5E8]" />
            <h2 className="text-sm font-semibold text-white">Recent Investigation Activity</h2>
          </div>
          <div className="space-y-2.5">
            {data?.recent_activity.map((act, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-[#17243B] border border-slate-700/60 flex items-start justify-between gap-3 text-xs">
                <div className="space-y-0.5 min-w-0">
                  <span className="font-mono text-[11px] text-[#35D5E8]">{act.case_code}</span>
                  <div className="text-slate-200 break-words">{act.label}</div>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">
                  {new Date(act.timestamp).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showAddUser && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Create Investigator Account</h3>
              <button onClick={() => setShowAddUser(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            {userErr && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                {userErr}
              </div>
            )}
            <form onSubmit={handleCreateUser} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="email"
                required
                placeholder="Email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="text"
                required
                placeholder="Username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Password (min 6 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
              >
                <option value="Investigator">Investigator</option>
                <option value="Case Reviewer">Case Reviewer</option>
                <option value="Evidence Analyst">Evidence Analyst</option>
                <option value="Administrator">Administrator</option>
              </select>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-sm font-semibold text-white cursor-pointer"
              >
                Create User
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
