import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText,
  Upload,
  Search,
  Trash2,
  Eye,
  AlertCircle,
  CheckCircle2,
  X,
  Loader2,
  Download,
} from 'lucide-react';
import { apiRequest, getStoredToken } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import type { CaseItem, EvidenceItem } from '../types';

const CATEGORIES = [
  'All',
  'Witness Statement',
  'Investigation Report',
  'Communication Record',
  'Activity Log',
  'Incident Report',
  'Interview Transcript',
  'Supporting Document',
];

interface EvidenceDetail extends EvidenceItem {
  extracted_text: string;
}

export const EvidencePage: React.FC = () => {
  const { user, selectedCaseId } = useAuth();
  const [searchParams] = useSearchParams();
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [filterCaseId, setFilterCaseId] = useState<string>(() => {
    const paramCase = searchParams.get('caseId');
    if (paramCase) return paramCase;
    return selectedCaseId ? String(selectedCaseId) : 'all';
  });
  const [filterCategory, setFilterCategory] = useState<string>(
    () => searchParams.get('category') || 'All'
  );
  const [search, setSearch] = useState('');

  // Upload state
  const [showUpload, setShowUpload] = useState(false);
  const [uploadCaseId, setUploadCaseId] = useState<string>(selectedCaseId ? String(selectedCaseId) : '');
  const [uploadCategory, setUploadCategory] = useState<string>('Witness Statement');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Viewer state
  const [viewing, setViewing] = useState<EvidenceDetail | null>(null);
  const [loadingView, setLoadingView] = useState(false);

  const canDelete = user?.role === 'Administrator' || user?.role === 'Investigator';

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (filterCaseId !== 'all') params.set('case_id', filterCaseId);
      if (filterCategory !== 'All') params.set('category', filterCategory);
      if (search.trim()) params.set('search', search.trim());

      const [caseList, evList] = await Promise.all([
        apiRequest<CaseItem[]>('/api/cases'),
        apiRequest<EvidenceItem[]>(`/api/evidence?${params.toString()}`),
      ]);
      setCases(caseList);
      setEvidence(evList);
      if (!uploadCaseId && caseList.length > 0) {
        setUploadCaseId(String(caseList[0].id));
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load evidence library.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterCaseId, filterCategory]);

  useEffect(() => {
    const evId = searchParams.get('evidenceId');
    if (evId) {
      handleView(Number(evId));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadMsg(null);
    if (!uploadCaseId) {
      setUploadMsg({ type: 'err', text: 'Please select a target case.' });
      return;
    }
    if (!uploadFile) {
      setUploadMsg({ type: 'err', text: 'Please choose a PDF, TXT, or DOCX file.' });
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', uploadFile);
      formData.append('category', uploadCategory);

      const created = await apiRequest<EvidenceItem>(`/api/cases/${uploadCaseId}/evidence`, {
        method: 'POST',
        body: formData,
      });

      if (created.processing_status === 'failed') {
        setUploadMsg({
          type: 'err',
          text: `Uploaded but indexing failed: ${created.error_message || 'Extraction error'}`,
        });
      } else {
        setUploadMsg({
          type: 'ok',
          text: `Successfully extracted and indexed ${created.filename} (${created.evidence_code}).`,
        });
        setUploadFile(null);
      }
      await loadData();
    } catch (err: any) {
      setUploadMsg({ type: 'err', text: err?.message || 'Upload failed.' });
    } finally {
      setUploading(false);
    }
  };

  const handleView = async (id: number) => {
    setLoadingView(true);
    try {
      const detail = await apiRequest<EvidenceDetail>(`/api/evidence/${id}`);
      setViewing(detail);
    } catch (err: any) {
      setError(err?.message || 'Failed to load document.');
    } finally {
      setLoadingView(false);
    }
  };

  const handleDownloadOriginal = async (ev: EvidenceItem) => {
    const token = getStoredToken();
    const res = await fetch(`/api/evidence/${ev.id}/file`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = ev.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (ev: EvidenceItem) => {
    if (!window.confirm(`Delete "${ev.filename}" and remove its vector embeddings?`)) return;
    try {
      await apiRequest(`/api/evidence/${ev.id}`, { method: 'DELETE' });
      await loadData();
    } catch (err: any) {
      setError(err?.message || 'Failed to delete evidence.');
    }
  };

  const statusPill = (st: string) => {
    if (st === 'indexed') return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30';
    if (st === 'failed') return 'bg-red-500/15 text-red-300 border-red-500/30';
    return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-white">Evidence Library</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Upload, inspect, and manage case-isolated evidence documents (PDF, TXT, DOCX).
          </p>
        </div>
        <button
          onClick={() => {
            setUploadMsg(null);
            setShowUpload(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-sm font-semibold text-white cursor-pointer"
        >
          <Upload className="w-4 h-4" />
          <span>Upload Evidence</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadData();
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search filename or EV code..."
              className="w-full bg-[#111B2E] border border-slate-800 rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#168BFF]"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2.5 rounded-xl bg-[#17243B] border border-slate-700 text-xs font-medium text-white cursor-pointer"
          >
            Go
          </button>
        </form>

        <select
          value={filterCaseId}
          onChange={(e) => setFilterCaseId(e.target.value)}
          className="bg-[#111B2E] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#168BFF]"
        >
          <option value="all">All Assigned Cases</option>
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.case_code} — {c.title}
            </option>
          ))}
        </select>

        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="bg-[#111B2E] border border-slate-800 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#168BFF]"
        >
          {CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat === 'All' ? 'All Categories' : cat}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-300 flex items-center gap-2 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-3 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 bg-[#111B2E] rounded-2xl border border-slate-800" />
          ))}
        </div>
      ) : !evidence.length ? (
        <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-10 text-center space-y-2">
          <FileText className="w-8 h-8 text-slate-500 mx-auto" />
          <p className="text-sm font-medium text-slate-300">No evidence documents found</p>
        </div>
      ) : (
        <div className="space-y-3">
          {evidence.map((ev) => (
            <div
              key={ev.id}
              className="bg-[#111B2E] border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono text-[#35D5E8]">{ev.evidence_code}</span>
                  <span className="text-xs px-2 py-0.5 rounded-md bg-[#17243B] text-slate-300 border border-slate-700/80">
                    {ev.case_code}
                  </span>
                  <span className={`text-[11px] px-2 py-0.5 rounded-full border ${statusPill(ev.processing_status)}`}>
                    {ev.processing_status}
                  </span>
                </div>
                <div className="text-sm font-semibold text-white truncate">{ev.filename}</div>
                <div className="text-xs text-slate-400 flex flex-wrap gap-3">
                  <span>{ev.category}</span>
                  {ev.page_count && <span>{ev.page_count} page(s)</span>}
                  <span>{(ev.file_size / 1024).toFixed(1)} KB</span>
                </div>
                {ev.processing_status === 'failed' && ev.error_message && (
                  <p className="text-xs text-red-400">{ev.error_message}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => handleView(ev.id)}
                  className="px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#35D5E8]" />
                  <span>View Text</span>
                </button>
                <button
                  onClick={() => handleDownloadOriginal(ev)}
                  title="Download original"
                  className="p-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                </button>
                {canDelete && (
                  <button
                    onClick={() => handleDelete(ev)}
                    title="Delete evidence"
                    className="p-2 rounded-xl bg-[#17243B] hover:bg-red-500/20 border border-slate-700 hover:border-red-500/40 text-slate-300 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-white">Upload Evidence Document</h2>
              <button
                onClick={() => setShowUpload(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {uploadMsg && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  uploadMsg.type === 'ok'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/30 text-red-300'
                }`}
              >
                {uploadMsg.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{uploadMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleUpload} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Target Case</label>
                <select
                  value={uploadCaseId}
                  onChange={(e) => setUploadCaseId(e.target.value)}
                  className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#168BFF]"
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.case_code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Evidence Category</label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-[#168BFF]"
                >
                  {CATEGORIES.filter((c) => c !== 'All').map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Document File (PDF, TXT, DOCX — max 20MB)
                </label>
                <input
                  type="file"
                  accept=".pdf,.txt,.docx"
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#17243B] file:text-[#35D5E8] file:font-medium hover:file:bg-[#1d2d4a]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUpload(false)}
                  className="px-4 py-2 rounded-xl bg-[#17243B] text-sm text-slate-300 cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {uploading && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{uploading ? 'Extracting & Indexing...' : 'Upload & Index'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Extracted Text Viewer Modal */}
      {(viewing || loadingView) && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col">
            <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs font-mono text-[#35D5E8]">{viewing?.evidence_code}</div>
                <h3 className="text-base font-semibold text-white truncate">
                  {viewing?.filename || 'Loading document...'}
                </h3>
              </div>
              <button
                onClick={() => setViewing(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto flex-1">
              {loadingView ? (
                <div className="flex items-center justify-center py-12 text-slate-400 gap-2 text-sm">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading extracted evidence text...</span>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap font-mono text-xs sm:text-sm text-slate-200 leading-relaxed bg-[#080D18] p-4 rounded-xl border border-slate-800">
                  {viewing?.extracted_text || 'No extracted text available.'}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
