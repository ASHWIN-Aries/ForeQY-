import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Briefcase,
  FileText,
  MessageSquareText,
  Clock,
  Upload,
  Smartphone,
  ArrowUpRight,
  FolderOpen,
  AlertCircle,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import type { DashboardData } from '../types';

export const DashboardPage: React.FC = () => {
  const { user, setSelectedCaseId, selectedCaseId } = useAuth();
  const navigate = useNavigate();

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<DashboardData>('/api/dashboard')
      .then((res) => setData(res))
      .catch((err) => setError(err?.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const statCards = [
    {
      label: 'Total Assigned Cases',
      value: data?.stats.total_assigned_cases ?? 0,
      icon: Briefcase,
      accent: 'text-[#168BFF]',
    },
    {
      label: 'Total Evidence Documents',
      value: data?.stats.total_evidence_documents ?? 0,
      icon: FileText,
      accent: 'text-[#35D5E8]',
    },
    {
      label: 'Recent AI Queries',
      value: data?.stats.recent_ai_queries ?? 0,
      icon: MessageSquareText,
      accent: 'text-emerald-400',
    },
    {
      label: 'Extracted Timeline Events',
      value: data?.stats.extracted_timeline_events ?? 0,
      icon: Clock,
      accent: 'text-amber-400',
    },
    {
      label: 'Saved Findings & Notes',
      value: data?.stats.saved_findings ?? 0,
      icon: FolderOpen,
      accent: 'text-emerald-400',
    },
  ];

  const quickActions = [
    {
      label: 'Ask ForeQY AI',
      desc: 'Query case evidence with citations',
      icon: MessageSquareText,
      onClick: () => navigate('/assistant'),
      primary: true,
    },
    {
      label: 'Open Field Mode',
      desc: 'Mobile-optimized field assistant',
      icon: Smartphone,
      onClick: () => navigate('/field'),
    },
    {
      label: 'Open Case',
      desc: 'Browse assigned investigations',
      icon: FolderOpen,
      onClick: () => navigate('/cases'),
    },
    {
      label: 'Upload Evidence',
      desc: 'Add PDF, TXT, or DOCX files',
      icon: Upload,
      onClick: () => navigate('/evidence'),
    },
    {
      label: 'View Timeline',
      desc: 'Inspect chronological events',
      icon: Clock,
      onClick: () =>
        navigate(selectedCaseId ? `/cases/${selectedCaseId}?tab=timeline` : '/cases'),
    },
  ];

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-[#111B2E] rounded-lg" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-[#111B2E] rounded-2xl border border-slate-800" />
          ))}
        </div>
        <div className="h-48 bg-[#111B2E] rounded-2xl border border-slate-800" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-3">
        <AlertCircle className="w-5 h-5 shrink-0" />
        <span className="text-sm">{error}</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">
            Welcome back, {user?.name}
          </h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Role: <span className="text-[#35D5E8] font-medium">{user?.role}</span> — Evidence-grounded forensic workspace
          </p>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-4">
        {statCards.map(({ label, value, icon: Icon, accent }) => (
          <div
            key={label}
            className="bg-[#111B2E] border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-400">{label}</span>
              <Icon className={`w-4 h-4 ${accent}`} />
            </div>
            <div className="mt-3 text-2xl sm:text-3xl font-bold text-white">{value}</div>
          </div>
        ))}
      </div>

      {/* Quick Actions */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
          Quick Actions
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {quickActions.map(({ label, desc, icon: Icon, onClick, primary }) => (
            <button
              key={label}
              onClick={onClick}
              className={`text-left p-4 rounded-2xl border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                primary
                  ? 'bg-[#168BFF]/15 border-[#168BFF]/40 hover:bg-[#168BFF]/25'
                  : 'bg-[#111B2E] border-slate-800 hover:bg-[#17243B] hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <Icon className={`w-5 h-5 ${primary ? 'text-[#35D5E8]' : 'text-[#168BFF]'}`} />
                <ArrowUpRight className="w-4 h-4 text-slate-500" />
              </div>
              <div>
                <div className="text-sm font-semibold text-white">{label}</div>
                <div className="text-xs text-slate-400 mt-0.5">{desc}</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Main Grid: Recent Cases + Recent Queries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Cases */}
        <section className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recent Cases</h2>
            <button
              onClick={() => navigate('/cases')}
              className="text-xs font-medium text-[#35D5E8] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>

          {!data?.recent_cases.length ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No cases assigned yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.recent_cases.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setSelectedCaseId(c.id);
                    navigate(`/cases/${c.id}`);
                  }}
                  className="w-full text-left p-3.5 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700/60 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-[#35D5E8]">{c.case_code}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
                      {c.status}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-white mt-1">{c.title}</div>
                  <div className="text-xs text-slate-400 mt-1 flex items-center justify-between">
                    <span>{c.assigned_investigators || 'Unassigned'}</span>
                    <span>{c.evidence_count ?? 0} docs</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Recent AI Queries */}
        <section className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">Recent Queries</h2>
            <button
              onClick={() => navigate('/assistant')}
              className="text-xs font-medium text-[#35D5E8] hover:underline cursor-pointer"
            >
              Open Assistant
            </button>
          </div>

          {!data?.recent_queries.length ? (
            <p className="text-sm text-slate-400 py-6 text-center">
              No AI queries recorded yet. Select a case and ask ForeQY Assistant.
            </p>
          ) : (
            <div className="space-y-2.5">
              {data.recent_queries.map((q) => (
                <button
                  key={q.id}
                  onClick={() => {
                    setSelectedCaseId(q.case_id);
                    navigate(`/assistant?caseId=${q.case_id}&conversationId=${q.conversation_id}`);
                  }}
                  className="w-full text-left p-3.5 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700/60 transition-colors cursor-pointer"
                >
                  <div className="text-sm font-medium text-white line-clamp-2">{q.question}</div>
                  <div className="text-xs text-slate-400 mt-1.5 flex items-center justify-between">
                    <span className="text-[#35D5E8]">{q.case_code}</span>
                    <span>{new Date(q.created_at).toLocaleString()}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Evidence Overview */}
      <section className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Evidence Overview</h2>
          <button
            onClick={() => navigate('/evidence?caseId=all')}
            className="text-xs font-medium text-[#35D5E8] hover:underline cursor-pointer"
          >
            Open Library ({data?.evidence_overview.total_documents ?? 0} docs)
          </button>
        </div>

        {data?.evidence_overview.categories.length ? (
          <div className="flex flex-wrap gap-2">
            {data.evidence_overview.categories.map((cat) => (
              <button
                key={cat.category}
                type="button"
                onClick={() =>
                  navigate(`/evidence?category=${encodeURIComponent(cat.category)}&caseId=all`)
                }
                className="px-3 py-1.5 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700/70 hover:border-[#168BFF]/50 text-xs text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
              >
                <span>{cat.category}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-[#168BFF]/20 text-[#35D5E8] font-semibold">
                  {cat.count}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-400">No evidence documents uploaded yet.</p>
        )}

        {data?.evidence_overview.recent_files && data.evidence_overview.recent_files.length > 0 && (
          <div className="pt-3 border-t border-slate-800/80 space-y-2">
            <div className="text-xs font-medium text-slate-400">Recently Uploaded Files</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {data.evidence_overview.recent_files.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    setSelectedCaseId(ev.case_id);
                    navigate(`/evidence?evidenceId=${ev.id}&caseId=${ev.case_id}`);
                  }}
                  className="text-left p-3 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700/60 hover:border-[#168BFF]/50 transition-colors cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono text-[#35D5E8]">{ev.evidence_code}</span>
                    <span className="text-slate-400">{ev.case_code}</span>
                  </div>
                  <div className="text-xs font-semibold text-white truncate">{ev.filename}</div>
                  <div className="text-[11px] text-slate-400">{ev.category}</div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
};
