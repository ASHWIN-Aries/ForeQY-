import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  Plus,
  Search,
  FileText,
  MessageSquareText,
  X,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import type { CaseItem, CaseStatus, User } from '../types';

export const CasesPage: React.FC = () => {
  const { user, setSelectedCaseId } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [cases, setCases] = useState<CaseItem[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  // Create Case Modal
  const [showModal, setShowModal] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('General Investigation');
  const [status, setStatus] = useState<CaseStatus>('Open');
  const [assignedIds, setAssignedIds] = useState<number[]>([]);
  const [creating, setCreating] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const canManageCases = user?.role === 'Administrator' || user?.role === 'Investigator';

  const fetchCases = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter !== 'All') params.set('status', statusFilter);
      const data = await apiRequest<CaseItem[]>(`/api/cases?${params.toString()}`);
      setCases(data);
    } catch (err: any) {
      setError(err?.message || 'Failed to load cases.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCases();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  useEffect(() => {
    if (user?.role === 'Administrator') {
      apiRequest<User[]>('/api/auth/users')
        .then(setUsers)
        .catch(() => {});
    }
  }, [user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    if (!title.trim()) {
      setModalError('Case title is required.');
      return;
    }
    setCreating(true);
    try {
      const created = await apiRequest<CaseItem>('/api/cases', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category: category.trim(),
          status,
          assigned_user_ids: assignedIds,
        }),
      });
      setShowModal(false);
      setTitle('');
      setDescription('');
      setAssignedIds([]);
      setSelectedCaseId(created.id);
      await fetchCases();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to create case.');
    } finally {
      setCreating(false);
    }
  };

  const toggleAssignee = (uid: number) => {
    setAssignedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const statusBadge = (s: CaseStatus) => {
    if (s === 'Open') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (s === 'Under Review') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
    return 'bg-slate-700/50 text-slate-300 border-slate-600';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Case Management</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Each case maintains an isolated evidence collection and AI retrieval index.
          </p>
        </div>
        {canManageCases && (
          <button
            onClick={() => setShowModal(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Fictional Case</span>
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchCases();
          }}
          className="flex-1 flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by case code, title, or category..."
              className="w-full bg-[#111B2E] border border-slate-800 rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#168BFF]"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-sm font-medium text-white cursor-pointer"
          >
            Search
          </button>
        </form>

        <div className="flex gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {['All', 'Open', 'Under Review', 'Closed'].map((st) => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
                statusFilter === st
                  ? 'bg-[#168BFF]/20 text-[#35D5E8] border-[#168BFF]/40'
                  : 'bg-[#111B2E] text-slate-400 border-slate-800 hover:text-white'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2.5 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 bg-[#111B2E] rounded-2xl border border-slate-800" />
          ))}
        </div>
      ) : !cases.length ? (
        <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <Briefcase className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-slate-300">No matching cases found</p>
          <p className="text-xs text-slate-500">Try clearing your search or status filter.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {cases.map((c) => (
            <div
              key={c.id}
              className="bg-[#111B2E] border border-slate-800 hover:border-slate-700 rounded-2xl p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-semibold text-[#35D5E8]">
                    {c.case_code}
                  </span>
                  <span className={`text-[11px] px-2.5 py-0.5 rounded-full border ${statusBadge(c.status)}`}>
                    {c.status}
                  </span>
                </div>

                <h3
                  onClick={() => {
                    setSelectedCaseId(c.id);
                    navigate(`/cases/${c.id}`);
                  }}
                  className="text-base font-semibold text-white hover:text-[#35D5E8] cursor-pointer transition-colors"
                >
                  {c.title}
                </h3>

                <p className="text-xs text-slate-400 line-clamp-2">{c.description}</p>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-800/80">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="truncate">{c.assigned_investigators || 'Unassigned'}</span>
                  <span className="shrink-0 flex items-center gap-1 text-slate-300">
                    <FileText className="w-3.5 h-3.5 text-[#168BFF]" />
                    {c.evidence_count ?? 0} docs
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => {
                      setSelectedCaseId(c.id);
                      navigate(`/cases/${c.id}`);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700/80 text-xs font-medium text-white cursor-pointer"
                  >
                    Open Case
                  </button>
                  <button
                    onClick={() => {
                      setSelectedCaseId(c.id);
                      navigate(`/assistant?caseId=${c.id}`);
                    }}
                    className="px-3 py-2 rounded-xl bg-[#168BFF]/15 hover:bg-[#168BFF]/25 border border-[#168BFF]/30 text-xs font-medium text-[#35D5E8] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    <span>Ask AI</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Case Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Create Fictional Case</h2>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Case Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Unauthorized Server Room Access"
                  className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#168BFF]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#168BFF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Status</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as CaseStatus)}
                    className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#168BFF]"
                  >
                    <option value="Open">Open</option>
                    <option value="Under Review">Under Review</option>
                    <option value="Closed">Closed</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief summary of the fictional investigation..."
                  className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#168BFF]"
                />
              </div>

              {user?.role === 'Administrator' && users.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Assign Team Members
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {users.map((u) => {
                      const selected = assignedIds.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleAssignee(u.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs border flex items-center gap-1.5 cursor-pointer ${
                            selected
                              ? 'bg-[#168BFF]/20 border-[#168BFF] text-[#35D5E8]'
                              : 'bg-[#17243B] border-slate-700 text-slate-300'
                          }`}
                        >
                          {selected && <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{u.name} ({u.role})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#17243B] text-sm text-slate-300 hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
                >
                  {creating ? 'Creating...' : 'Create Case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
