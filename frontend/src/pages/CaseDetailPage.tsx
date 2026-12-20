import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  MessageSquareText,
  FileText,
  Clock,
  Sparkles,
  GitCompare,
  Eye,
  AlertCircle,
  X,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Pencil,
  CheckCircle2,
  Network,
  HelpCircle,
  Bookmark,
  FileDown,
  Plus,
  Trash2,
  Save,
  GitBranch,
  List,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { RelationshipGraph, type GraphEdge, type GraphNode } from '../components/RelationshipGraph';
import { BranchingTimeline } from '../components/BranchingTimeline';
import type { CaseItem, CaseStatus, EvidenceItem, User } from '../types';

interface TimelineEvent {
  id: number;
  event_date: string;
  event_time: string | null;
  description: string;
  evidence_id: number;
  evidence_code: string;
  filename: string;
  is_uncertain: number;
}

interface CaseSummaryData {
  case_overview: string;
  important_individuals: string[];
  key_events: string[];
  available_evidence: string[];
  important_observations: string[];
  missing_information: string[];
  potential_inconsistencies: string[];
  source_references: string[];
}

interface InconsistencyItem {
  title: string;
  statement_a: string;
  source_a: string;
  statement_b: string;
  source_b: string;
  explanation: string;
  review_label: string;
}

interface GapsData {
  missing_elements: string[];
  unanswerable_areas: string[];
  suggested_questions: string[];
}

interface NoteItem {
  id: number;
  title: string;
  content: string;
  note_type: string;
  source_filename?: string | null;
  author_name: string;
  created_at: string;
}

interface BookmarkItem {
  id: number;
  evidence_id: number;
  filename: string;
  evidence_code: string;
  category: string;
  created_at: string;
}

export const CaseDetailPage: React.FC = () => {
  const { caseId } = useParams<{ caseId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, setSelectedCaseId } = useAuth();

  const [caseData, setCaseData] = useState<CaseItem | null>(null);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<string>(searchParams.get('tab') || 'evidence');

  // Timeline filters & view mode
  const [tlDateFilter, setTlDateFilter] = useState('All');
  const [tlDocFilter, setTlDocFilter] = useState('All');
  const [tlViewMode, setTlViewMode] = useState<'branching' | 'list'>('branching');
  const [tlExtracting, setTlExtracting] = useState(false);

  // Summary (editable)
  const [summary, setSummary] = useState<CaseSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');

  // Contradictions
  const [inconsistencies, setInconsistencies] = useState<InconsistencyItem[] | null>(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  // Relationship Graph
  const [graphData, setGraphData] = useState<{ nodes: GraphNode[]; edges: GraphEdge[] } | null>(null);
  const [graphLoading, setGraphLoading] = useState(false);
  const [graphError, setGraphError] = useState<string | null>(null);

  // Evidence Gaps
  const [gapsData, setGapsData] = useState<GapsData | null>(null);
  const [gapsLoading, setGapsLoading] = useState(false);
  const [gapsError, setGapsError] = useState<string | null>(null);

  // Notes form
  const [noteTitle, setNoteTitle] = useState('');
  const [noteContent, setNoteContent] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Document viewer
  const [viewingText, setViewingText] = useState<{ filename: string; text: string } | null>(null);

  // Edit / Assign Case modal
  const [showEditModal, setShowEditModal] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editAssignees, setEditAssignees] = useState<number[]>([]);
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);

  // Report Generator modal
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportSections, setReportSections] = useState({
    overview: true,
    evidence: true,
    timeline: true,
    contradictions: true,
    notes: true,
    sources: true,
  });

  const canEdit = user?.role === 'Administrator' || user?.role === 'Investigator';

  const loadCase = async () => {
    if (!caseId) return;
    setLoading(true);
    setError(null);
    try {
      const [c, ev, tl, nList, bList, savedSum] = await Promise.all([
        apiRequest<CaseItem>(`/api/cases/${caseId}`),
        apiRequest<EvidenceItem[]>(`/api/cases/${caseId}/evidence`),
        apiRequest<TimelineEvent[]>(`/api/cases/${caseId}/timeline`),
        apiRequest<NoteItem[]>(`/api/cases/${caseId}/notes`),
        apiRequest<BookmarkItem[]>(`/api/cases/${caseId}/bookmarks`),
        apiRequest<CaseSummaryData | null>(`/api/ai/summary/${caseId}`).catch(() => null),
      ]);
      setCaseData(c);
      setEvidence(ev);
      setTimeline(tl);
      setNotes(nList);
      setBookmarks(bList);
      if (savedSum) setSummary(savedSum);
      setSelectedCaseId(c.id);
      if (user?.role === 'Administrator') {
        apiRequest<User[]>('/api/auth/users').then(setAllUsers).catch(() => {});
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load case details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCase();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseId]);

  const handleStatusChange = async (newStatus: CaseStatus) => {
    if (!caseData) return;
    try {
      const updated = await apiRequest<CaseItem>(`/api/cases/${caseData.id}`, {
        method: 'PUT',
        body: JSON.stringify({ status: newStatus }),
      });
      setCaseData(updated);
    } catch (err: any) {
      setError(err?.message || 'Failed to update case status.');
    }
  };

  const openEditModal = () => {
    if (!caseData) return;
    setEditTitle(caseData.title);
    setEditDesc(caseData.description);
    setEditCategory(caseData.category);
    const currentIds = (caseData as CaseItem & { assigned_users?: { id: number }[] }).assigned_users?.map((u) => u.id) || [];
    setEditAssignees(currentIds);
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseData || !editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const body: Record<string, unknown> = {
        title: editTitle.trim(),
        description: editDesc.trim(),
        category: editCategory.trim(),
      };
      if (user?.role === 'Administrator') {
        body.assigned_user_ids = editAssignees;
      }
      const updated = await apiRequest<CaseItem>(`/api/cases/${caseData.id}`, {
        method: 'PUT',
        body: JSON.stringify(body),
      });
      setCaseData(updated);
      setShowEditModal(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to save case updates.');
    } finally {
      setSavingEdit(false);
    }
  };

  const openEvidenceText = async (evId: number) => {
    try {
      const detail = await apiRequest<{ filename: string; extracted_text: string }>(
        `/api/evidence/${evId}`
      );
      setViewingText({ filename: detail.filename, text: detail.extracted_text });
    } catch {
      // ignore
    }
  };

  const toggleBookmark = async (evId: number) => {
    if (!caseData) return;
    const isMarked = bookmarks.some((b) => b.evidence_id === evId);
    if (isMarked) {
      await apiRequest(`/api/cases/${caseData.id}/bookmarks/${evId}`, { method: 'DELETE' });
    } else {
      await apiRequest(`/api/cases/${caseData.id}/bookmarks`, {
        method: 'POST',
        body: JSON.stringify({ evidence_id: evId }),
      });
    }
    const updated = await apiRequest<BookmarkItem[]>(`/api/cases/${caseData.id}/bookmarks`);
    setBookmarks(updated);
  };

  const handleExtractTimeline = async () => {
    if (!caseData) return;
    setTlExtracting(true);
    try {
      const res = await apiRequest<TimelineEvent[]>(`/api/cases/${caseData.id}/timeline/extract`, {
        method: 'POST',
      });
      setTimeline(res);
    } catch (err: any) {
      setError(err?.message || 'Timeline extraction failed.');
    } finally {
      setTlExtracting(false);
    }
  };

  const handleGenerateSummary = async () => {
    if (!caseData) return;
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const res = await apiRequest<CaseSummaryData>('/api/ai/summary', {
        method: 'POST',
        body: JSON.stringify({ case_id: caseData.id }),
      });
      setSummary(res);
      setEditingSummary(false);
    } catch (err: any) {
      setSummaryError(err?.message || 'Failed to generate case summary.');
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleSaveSummaryEdit = async () => {
    if (!caseData || !summary) return;
    const updated: CaseSummaryData = { ...summary, case_overview: summaryDraft };
    await apiRequest('/api/ai/summary/save', {
      method: 'POST',
      body: JSON.stringify({ case_id: caseData.id, summary: updated }),
    });
    setSummary(updated);
    setEditingSummary(false);
  };

  const handleCompare = async () => {
    if (!caseData) return;
    setCompareLoading(true);
    setCompareError(null);
    try {
      const res = await apiRequest<{ inconsistencies: InconsistencyItem[] }>('/api/ai/compare', {
        method: 'POST',
        body: JSON.stringify({ case_id: caseData.id }),
      });
      setInconsistencies(res.inconsistencies || []);
    } catch (err: any) {
      setCompareError(err?.message || 'Failed to compare evidence.');
    } finally {
      setCompareLoading(false);
    }
  };

  const handleGenerateGraph = async () => {
    if (!caseData) return;
    setGraphLoading(true);
    setGraphError(null);
    try {
      const res = await apiRequest<{ nodes: GraphNode[]; edges: GraphEdge[] }>('/api/ai/graph', {
        method: 'POST',
        body: JSON.stringify({ case_id: caseData.id }),
      });
      setGraphData(res);
    } catch (err: any) {
      setGraphError(err?.message || 'Failed to generate relationship map.');
    } finally {
      setGraphLoading(false);
    }
  };

  const handleDetectGaps = async () => {
    if (!caseData) return;
    setGapsLoading(true);
    setGapsError(null);
    try {
      const res = await apiRequest<GapsData>('/api/ai/gaps', {
        method: 'POST',
        body: JSON.stringify({ case_id: caseData.id }),
      });
      setGapsData(res);
    } catch (err: any) {
      setGapsError(err?.message || 'Failed to detect evidence gaps.');
    } finally {
      setGapsLoading(false);
    }
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!caseData || !noteTitle.trim() || !noteContent.trim()) return;
    setSavingNote(true);
    try {
      const created = await apiRequest<NoteItem>(`/api/cases/${caseData.id}/notes`, {
        method: 'POST',
        body: JSON.stringify({
          title: noteTitle.trim(),
          content: noteContent.trim(),
          note_type: 'note',
        }),
      });
      setNotes((prev) => [created, ...prev]);
      setNoteTitle('');
      setNoteContent('');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    await apiRequest(`/api/notes/${noteId}`, { method: 'DELETE' });
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  };

  const handleExportPdfReport = () => {
    if (!caseData) return;
    const win = window.open('', '_blank', 'width=900,height=800');
    if (!win) return;

    const escapeHtml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const html = `<!doctype html>
<html>
<head>
  <title>ForeQY AI Report — ${escapeHtml(caseData.case_code)}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; padding: 36px; line-height: 1.5; max-width: 820px; margin: auto; }
    .banner { background: #fef3c7; border: 1px solid #f59e0b; padding: 10px 14px; border-radius: 8px; font-size: 12px; margin-bottom: 20px; }
    h1 { color: #080d18; margin-bottom: 4px; }
    h2 { color: #168bff; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-top: 24px; }
    .meta { color: #475569; font-size: 13px; margin-bottom: 18px; }
    ul { padding-left: 20px; }
    li { margin-bottom: 6px; font-size: 13px; }
    .card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; margin-bottom: 10px; font-size: 13px; }
  </style>
</head>
<body>
  <div class="banner"><strong>HUMAN REVIEW REQUIRED:</strong> Sections marked AI-generated were synthesized strictly from indexed case evidence and require investigator verification before official use.</div>
  <h1>ForeQY AI — Forensic Case Report</h1>
  <div class="meta"><strong>${escapeHtml(caseData.case_code)}:</strong> ${escapeHtml(caseData.title)} | Status: ${escapeHtml(caseData.status)} | Generated: ${new Date().toLocaleString()}</div>
  ${reportSections.overview ? `<h2>Case Overview</h2><p>${escapeHtml(summary?.case_overview || caseData.description)}</p>` : ''}
  ${reportSections.evidence ? `<h2>Evidence Records (${evidence.length})</h2><ul>${evidence.map((e) => `<li><strong>${escapeHtml(e.evidence_code)}</strong> — ${escapeHtml(e.filename)} (${escapeHtml(e.category)})</li>`).join('')}</ul>` : ''}
  ${reportSections.timeline ? `<h2>Chronological Timeline (${timeline.length})</h2><ul>${timeline.map((t) => `<li><strong>${escapeHtml(t.event_date)} ${escapeHtml(t.event_time || '')}</strong> — ${escapeHtml(t.description)} <em>[${escapeHtml(t.filename)}]</em></li>`).join('')}</ul>` : ''}
  ${reportSections.contradictions && inconsistencies?.length ? `<h2>Potential Contradictions (AI-Assisted)</h2>${inconsistencies.map((c) => `<div class="card"><strong>${escapeHtml(c.title)}</strong> (${escapeHtml(c.review_label)})<br/>A (${escapeHtml(c.source_a)}): "${escapeHtml(c.statement_a)}"<br/>B (${escapeHtml(c.source_b)}): "${escapeHtml(c.statement_b)}"<br/><em>${escapeHtml(c.explanation)}</em></div>`).join('')}` : ''}
  ${reportSections.notes && notes.length ? `<h2>Investigator Notes & Saved Findings (${notes.length})</h2>${notes.map((n) => `<div class="card"><strong>${escapeHtml(n.title)}</strong> (${escapeHtml(n.author_name)})<br/>${escapeHtml(n.content)}</div>`).join('')}` : ''}
  ${reportSections.sources ? `<h2>Source References</h2><ul>${evidence.map((e) => `<li>${escapeHtml(e.evidence_code)}: ${escapeHtml(e.filename)}</li>`).join('')}</ul>` : ''}
</body>
</html>`;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => win.print(), 300);
    setShowReportModal(false);
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 bg-[#111B2E] rounded-lg" />
        <div className="h-40 bg-[#111B2E] rounded-2xl border border-slate-800" />
      </div>
    );
  }

  if (error || !caseData) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => navigate('/cases')}
          className="inline-flex items-center gap-2 text-sm text-slate-400 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Cases</span>
        </button>
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2.5 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error || 'Case not found.'}</span>
        </div>
      </div>
    );
  }

  const timelineDates = ['All', ...Array.from(new Set(timeline.map((t) => t.event_date)))];
  const timelineDocs = ['All', ...Array.from(new Set(timeline.map((t) => t.filename)))];
  const filteredTimeline = timeline.filter(
    (t) =>
      (tlDateFilter === 'All' || t.event_date === tlDateFilter) &&
      (tlDocFilter === 'All' || t.filename === tlDocFilter)
  );

  const tabs = [
    { id: 'evidence', label: `Evidence (${evidence.length})`, icon: FileText },
    { id: 'timeline', label: `Timeline (${timeline.length})`, icon: Clock },
    { id: 'graph', label: 'Relationship Map', icon: Network },
    { id: 'summary', label: 'Case Summary', icon: Sparkles },
    { id: 'contradictions', label: 'Contradictions', icon: GitCompare },
    { id: 'gaps', label: 'Evidence Gaps', icon: HelpCircle },
    { id: 'notes', label: `Notes (${notes.length})`, icon: Bookmark },
  ];

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate('/cases')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-white cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>All Cases</span>
      </button>

      {/* Case Header Card */}
      <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded-lg bg-[#17243B] text-[#35D5E8] border border-slate-700">
                {caseData.case_code}
              </span>
              <span className="text-xs text-slate-400">{caseData.category}</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white">{caseData.title}</h1>
            <p className="text-sm text-slate-300 max-w-3xl">{caseData.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canEdit ? (
              <select
                value={caseData.status}
                onChange={(e) => handleStatusChange(e.target.value as CaseStatus)}
                className="bg-[#17243B] border border-slate-700 rounded-xl px-3 py-2 text-xs font-medium text-white focus:outline-none focus:border-[#168BFF]"
              >
                <option value="Open">Open</option>
                <option value="Under Review">Under Review</option>
                <option value="Closed">Closed</option>
              </select>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-[#17243B] border border-slate-700 text-xs text-slate-200">
                {caseData.status}
              </span>
            )}

            {canEdit && (
              <button
                onClick={openEditModal}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 text-[#35D5E8]" />
                <span>Edit</span>
              </button>
            )}

            <button
              onClick={() => setShowReportModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5 text-[#35D5E8]" />
              <span>Export Report</span>
            </button>

            <button
              onClick={() => navigate(`/assistant?caseId=${caseData.id}`)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs sm:text-sm font-semibold text-white cursor-pointer"
            >
              <MessageSquareText className="w-4 h-4" />
              <span>Ask ForeQY AI</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap gap-4 text-xs text-slate-400">
          <span>
            Assigned:{' '}
            <strong className="text-slate-200">
              {caseData.assigned_investigators || 'Unassigned'}
            </strong>
          </span>
          <span>
            Updated:{' '}
            <strong className="text-slate-200">
              {new Date(caseData.updated_at).toLocaleString()}
            </strong>
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-medium whitespace-nowrap border transition-colors cursor-pointer ${
              activeTab === id
                ? 'bg-[#168BFF]/15 text-[#35D5E8] border-[#168BFF]/40'
                : 'bg-[#111B2E] text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Evidence Tab */}
      {activeTab === 'evidence' && (
        <div className="space-y-3">
          {!evidence.length ? (
            <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
              No evidence documents uploaded for this case yet.
            </div>
          ) : (
            evidence.map((ev) => {
              const isMarked = bookmarks.some((b) => b.evidence_id === ev.id);
              return (
                <div
                  key={ev.id}
                  className="bg-[#111B2E] border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-[#35D5E8]">{ev.evidence_code}</span>
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#17243B] text-slate-300 border border-slate-700">
                        {ev.category}
                      </span>
                      <span className="text-[11px] text-emerald-400">{ev.processing_status}</span>
                    </div>
                    <div className="text-sm font-semibold text-white mt-1">{ev.filename}</div>
                  </div>
                  <div className="flex items-center gap-2 self-start sm:self-center">
                    <button
                      onClick={() => toggleBookmark(ev.id)}
                      className={`p-2 rounded-xl border text-xs cursor-pointer ${
                        isMarked
                          ? 'bg-[#168BFF]/20 border-[#168BFF] text-[#35D5E8]'
                          : 'bg-[#17243B] border-slate-700 text-slate-400 hover:text-white'
                      }`}
                      title={isMarked ? 'Remove Bookmark' : 'Bookmark Evidence'}
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => openEvidenceText(ev.id)}
                      className="px-3.5 py-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-[#35D5E8]" />
                      <span>Inspect Document</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Smart Timeline Tab */}
      {activeTab === 'timeline' && (
        <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Smart Evidence Timeline</h2>
              <p className="text-xs text-slate-400">
                Distinguishes verified log events from reported or divergent witness statements.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl bg-[#17243B] border border-slate-700 p-0.5">
                <button
                  type="button"
                  onClick={() => setTlViewMode('branching')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    tlViewMode === 'branching'
                      ? 'bg-[#168BFF] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  <span>Branches</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTlViewMode('list')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    tlViewMode === 'list'
                      ? 'bg-[#168BFF] text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>List</span>
                </button>
              </div>
              <button
                onClick={handleExtractTimeline}
                disabled={tlExtracting}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {tlExtracting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>Auto-Extract from Evidence</span>
              </button>
            </div>
          </div>

          {timeline.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <select
                value={tlDateFilter}
                onChange={(e) => setTlDateFilter(e.target.value)}
                className="bg-[#17243B] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              >
                {timelineDates.map((d) => (
                  <option key={d} value={d}>
                    {d === 'All' ? 'All Dates' : d}
                  </option>
                ))}
              </select>
              <select
                value={tlDocFilter}
                onChange={(e) => setTlDocFilter(e.target.value)}
                className="bg-[#17243B] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              >
                {timelineDocs.map((d) => (
                  <option key={d} value={d}>
                    {d === 'All' ? 'All Evidence Documents' : d}
                  </option>
                ))}
              </select>
            </div>
          )}

          {tlViewMode === 'branching' ? (
            <BranchingTimeline
              events={filteredTimeline}
              onInspectDocument={(evId) => openEvidenceText(evId)}
            />
          ) : !filteredTimeline.length ? (
            <p className="text-sm text-slate-400">No timeline events match the current filter.</p>
          ) : (
            <div className="relative pl-5 border-l border-slate-700 space-y-5 pt-2">
              {filteredTimeline.map((ev) => (
                <div key={ev.id} className="relative space-y-1.5 bg-[#17243B]/60 p-3.5 rounded-xl border border-slate-800">
                  <span
                    className={`w-2.5 h-2.5 rounded-full absolute -left-[26px] top-4 ring-4 ring-[#111B2E] ${
                      ev.is_uncertain === 1 ? 'bg-amber-400' : 'bg-[#35D5E8]'
                    }`}
                  />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-semibold text-[#35D5E8]">
                      {ev.event_date} {ev.event_time ? `• ${ev.event_time}` : ''}
                    </span>
                    {ev.is_uncertain === 1 ? (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px]">
                        Reported / Requires Review
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px]">
                        Verified Record
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-200">{ev.description}</p>
                  <button
                    onClick={() => openEvidenceText(ev.evidence_id)}
                    className="text-xs text-[#168BFF] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <FileText className="w-3 h-3" />
                    <span>
                      Source: {ev.filename} ({ev.evidence_code})
                    </span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Relationship Map Tab */}
      {activeTab === 'graph' && (
        <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Evidence Relationship Map</h2>
              <p className="text-xs text-slate-400">
                Connects people, locations, objects, events, and documents strictly from uploaded evidence.
              </p>
            </div>
            <button
              onClick={handleGenerateGraph}
              disabled={graphLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              {graphLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Network className="w-4 h-4" />}
              <span>{graphData ? 'Refresh Relationship Map' : 'Generate Relationship Map'}</span>
            </button>
          </div>
          {graphError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {graphError}
            </div>
          )}
          <RelationshipGraph nodes={graphData?.nodes || []} edges={graphData?.edges || []} />
        </div>
      )}

      {/* Editable Case Summary Tab */}
      {activeTab === 'summary' && (
        <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">AI-Generated Case Summary</h2>
              <p className="text-xs text-slate-400">
                Synthesized from indexed evidence in {caseData.case_code}. Investigators can review and edit.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {summary && !editingSummary && (
                <button
                  onClick={() => {
                    setSummaryDraft(summary.case_overview);
                    setEditingSummary(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#17243B] border border-slate-700 text-xs font-medium text-slate-200 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5 text-[#35D5E8]" />
                  <span>Edit Overview</span>
                </button>
              )}
              <button
                onClick={handleGenerateSummary}
                disabled={summaryLoading}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
              >
                {summaryLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                <span>{summary ? 'Regenerate Summary' : 'Generate Case Summary'}</span>
              </button>
            </div>
          </div>

          {summaryError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {summaryError}
            </div>
          )}

          {summary && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="md:col-span-2 bg-[#17243B] rounded-xl p-4 border border-slate-700/60 space-y-2">
                <div className="text-xs font-semibold text-[#35D5E8] uppercase">Case Overview</div>
                {editingSummary ? (
                  <div className="space-y-2">
                    <textarea
                      rows={4}
                      value={summaryDraft}
                      onChange={(e) => setSummaryDraft(e.target.value)}
                      className="w-full bg-[#080D18] border border-slate-700 rounded-xl p-3 text-sm text-white"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveSummaryEdit}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#168BFF] text-xs font-semibold text-white cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Review</span>
                      </button>
                      <button
                        onClick={() => setEditingSummary(false)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-slate-200 leading-relaxed">{summary.case_overview}</p>
                )}
              </div>
              {[
                ['Important Individuals', summary.important_individuals],
                ['Key Events', summary.key_events],
                ['Available Evidence', summary.available_evidence],
                ['Important Observations', summary.important_observations],
                ['Missing Information', summary.missing_information],
                ['Potential Inconsistencies', summary.potential_inconsistencies],
              ].map(([title, items]) => (
                <div
                  key={String(title)}
                  className="bg-[#17243B] rounded-xl p-4 border border-slate-700/60 space-y-2"
                >
                  <div className="text-xs font-semibold text-[#35D5E8] uppercase">{String(title)}</div>
                  {Array.isArray(items) && items.length > 0 ? (
                    <ul className="list-disc list-inside space-y-1 text-xs text-slate-200">
                      {items.map((it, idx) => (
                        <li key={idx}>{it}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-xs text-slate-400">None noted.</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Contradiction Finder Tab */}
      {activeTab === 'contradictions' && (
        <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Potential Contradiction Finder</h2>
              <p className="text-xs text-slate-400">
                Cross-checks witness statements and logs for timing or factual discrepancies.
              </p>
            </div>
            <button
              onClick={handleCompare}
              disabled={compareLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              {compareLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <GitCompare className="w-4 h-4" />}
              <span>Analyze Evidence Consistency</span>
            </button>
          </div>

          {compareError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {compareError}
            </div>
          )}

          {inconsistencies && inconsistencies.length === 0 && (
            <p className="text-sm text-slate-400">
              No obvious inconsistencies detected across the indexed documents.
            </p>
          )}

          {inconsistencies &&
            inconsistencies.map((inc, idx) => (
              <div
                key={idx}
                className="bg-[#17243B] border border-amber-500/30 rounded-xl p-4 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
                    <ShieldAlert className="w-4 h-4" />
                    <span>{inc.title}</span>
                  </div>
                  <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-200 border border-amber-500/30">
                    {inc.review_label}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="bg-[#080D18]/70 p-3 rounded-lg border border-slate-800 space-y-1">
                    <div className="font-semibold text-[#35D5E8]">{inc.source_a}</div>
                    <p className="text-slate-200">&ldquo;{inc.statement_a}&rdquo;</p>
                  </div>
                  <div className="bg-[#080D18]/70 p-3 rounded-lg border border-slate-800 space-y-1">
                    <div className="font-semibold text-[#35D5E8]">{inc.source_b}</div>
                    <p className="text-slate-200">&ldquo;{inc.statement_b}&rdquo;</p>
                  </div>
                </div>

                <p className="text-xs text-slate-300">{inc.explanation}</p>
              </div>
            ))}
        </div>
      )}

      {/* Evidence Gap Detection Tab */}
      {activeTab === 'gaps' && (
        <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-white">Evidence Gap Detection</h2>
              <p className="text-xs text-slate-400">
                Highlights missing dates, unverified facts, and questions current evidence cannot answer.
              </p>
            </div>
            <button
              onClick={handleDetectGaps}
              disabled={gapsLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
            >
              {gapsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <HelpCircle className="w-4 h-4" />}
              <span>Detect Evidence Gaps</span>
            </button>
          </div>
          {gapsError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs">
              {gapsError}
            </div>
          )}
          {gapsData && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-[#17243B] rounded-xl p-4 border border-slate-700/60 space-y-2">
                <div className="text-xs font-semibold text-amber-300 uppercase">Missing Information</div>
                <ul className="list-disc list-inside space-y-1 text-xs text-slate-200">
                  {gapsData.missing_elements.map((m, i) => <li key={i}>{m}</li>)}
                </ul>
              </div>
              <div className="bg-[#17243B] rounded-xl p-4 border border-slate-700/60 space-y-2">
                <div className="text-xs font-semibold text-red-300 uppercase">Unanswerable Areas</div>
                <ul className="list-disc list-inside space-y-1 text-xs text-slate-200">
                  {gapsData.unanswerable_areas.map((u, i) => <li key={i}>{u}</li>)}
                </ul>
              </div>
              <div className="bg-[#17243B] rounded-xl p-4 border border-slate-700/60 space-y-2">
                <div className="text-xs font-semibold text-[#35D5E8] uppercase">Neutral Follow-Up Questions</div>
                <ul className="list-disc list-inside space-y-1 text-xs text-slate-200">
                  {gapsData.suggested_questions.map((s, i) => <li key={i}>{s}</li>)}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Notes & Bookmarks Tab */}
      {activeTab === 'notes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 space-y-4">
            <form onSubmit={handleAddNote} className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">Add Investigation Note</h2>
              <input
                type="text"
                placeholder="Note title..."
                value={noteTitle}
                onChange={(e) => setNoteTitle(e.target.value)}
                className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
              />
              <textarea
                rows={3}
                placeholder="Write observations, excerpt highlights, or next steps..."
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2 text-sm text-white"
              />
              <button
                type="submit"
                disabled={savingNote || !noteTitle.trim() || !noteContent.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Save Note</span>
              </button>
            </form>

            <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-3">
              <h2 className="text-sm font-semibold text-white">Bookmarked Evidence ({bookmarks.length})</h2>
              {!bookmarks.length ? (
                <p className="text-xs text-slate-400">No documents bookmarked yet.</p>
              ) : (
                <div className="space-y-2">
                  {bookmarks.map((b) => (
                    <div key={b.id} className="p-3 rounded-xl bg-[#17243B] border border-slate-700/70 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <div className="font-mono text-[#35D5E8]">{b.evidence_code}</div>
                        <div className="text-white font-medium truncate">{b.filename}</div>
                      </div>
                      <button
                        onClick={() => openEvidenceText(b.evidence_id)}
                        className="px-2.5 py-1 rounded-lg bg-[#080D18] text-[#35D5E8] cursor-pointer"
                      >
                        Open
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#111B2E] border border-slate-800 rounded-2xl p-5 space-y-3">
            <h2 className="text-sm font-semibold text-white">Saved AI Findings &amp; Notes ({notes.length})</h2>
            {!notes.length ? (
              <p className="text-xs text-slate-400">No notes or saved AI findings yet.</p>
            ) : (
              <div className="space-y-3">
                {notes.map((n) => (
                  <div key={n.id} className="p-4 rounded-xl bg-[#17243B] border border-slate-700/60 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#35D5E8]">{n.title}</span>
                      <button
                        onClick={() => handleDeleteNote(n.id)}
                        className="text-slate-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 whitespace-pre-wrap">{n.content}</p>
                    <div className="text-[11px] text-slate-400">
                      By {n.author_name} {n.source_filename ? `• Ref: ${n.source_filename}` : ''}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Document Viewer Modal */}
      {viewingText && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white truncate">{viewingText.filename}</h3>
              <button onClick={() => setViewingText(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto">
              <pre className="whitespace-pre-wrap font-mono text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#080D18] p-4 rounded-xl border border-slate-800">
                {viewingText.text}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* Edit Case Modal */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Edit Case Details</h3>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Case Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Category</label>
                <input
                  type="text"
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value)}
                  className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              {user?.role === 'Administrator' && allUsers.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">Assign Team Members</label>
                  <div className="flex flex-wrap gap-2">
                    {allUsers.map((u) => {
                      const active = editAssignees.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() =>
                            setEditAssignees((prev) =>
                              prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                            )
                          }
                          className={`px-3 py-1.5 rounded-lg text-xs border flex items-center gap-1.5 cursor-pointer ${
                            active
                              ? 'bg-[#168BFF]/20 border-[#168BFF] text-[#35D5E8]'
                              : 'bg-[#17243B] border-slate-700 text-slate-300'
                          }`}
                        >
                          {active && <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{u.name} ({u.role})</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 rounded-xl bg-[#17243B] text-sm text-slate-300 cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={savingEdit} className="px-4 py-2 rounded-xl bg-[#168BFF] text-sm font-semibold text-white cursor-pointer">
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Automated Report Generator Modal */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold text-white">Generate Forensic Report</h3>
              <button onClick={() => setShowReportModal(false)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-400">
              Select sections to include in the printable PDF report. AI-assisted findings are clearly labeled for human review.
            </p>
            <div className="space-y-2 text-sm">
              {[
                ['overview', 'Case Overview'],
                ['evidence', `Evidence Summary (${evidence.length})`],
                ['timeline', `Timeline Events (${timeline.length})`],
                ['contradictions', 'Potential Contradictions'],
                ['notes', `Saved Notes & Findings (${notes.length})`],
                ['sources', 'Source References'],
              ].map(([key, label]) => (
                <label key={key} className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#17243B] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportSections[key as keyof typeof reportSections]}
                    onChange={(e) =>
                      setReportSections((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="accent-[#168BFF]"
                  />
                  <span className="text-xs text-white">{label}</span>
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button onClick={() => setShowReportModal(false)} className="px-4 py-2 rounded-xl bg-[#17243B] text-xs text-slate-300 cursor-pointer">
                Cancel
              </button>
              <button
                onClick={handleExportPdfReport}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-xs font-semibold text-white cursor-pointer"
              >
                <FileDown className="w-4 h-4" />
                <span>Export PDF Report</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
