import React, { useCallback, useEffect, useState } from 'react';
import {
  Mic,
  MicOff,
  Search,
  Send,
  Wifi,
  WifiOff,
  FileText,
  Clock,
  Sparkles,
  Loader2,
  AlertCircle,
  Eye,
  X,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import { CitationViewer } from '../components/CitationViewer';
import type { CaseItem, Citation, EvidenceItem } from '../types';

interface FieldAnswer {
  question: string;
  answer: string;
  supporting_evidence: string[];
  citations: Citation[];
  evidence_status: string;
  suggested_followups?: string[];
}

export const FieldModePage: React.FC = () => {
  const { selectedCaseId, setSelectedCaseId } = useAuth();
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [activeCaseId, setActiveCaseId] = useState<number | null>(selectedCaseId);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FieldAnswer | null>(null);
  const [recentQueries, setRecentQueries] = useState<string[]>([]);

  const [evSearch, setEvSearch] = useState('');
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [viewingDoc, setViewingDoc] = useState<{ filename: string; text: string } | null>(null);

  const [viewerCitations, setViewerCitations] = useState<Citation[] | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);

  const handleTranscript = useCallback((text: string) => {
    setQuestion(text);
  }, []);

  const {
    supported: voiceSupported,
    listening,
    error: voiceError,
    startListening,
    stopListening,
  } = useVoiceRecognition(handleTranscript);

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

  useEffect(() => {
    apiRequest<CaseItem[]>('/api/cases')
      .then((list) => {
        setCases(list);
        if (!activeCaseId && list.length > 0) {
          setActiveCaseId(list[0].id);
          setSelectedCaseId(list[0].id);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!activeCaseId) return;
    setSelectedCaseId(activeCaseId);
    apiRequest<EvidenceItem[]>(`/api/cases/${activeCaseId}/evidence`)
      .then(setEvidence)
      .catch(() => {});
    apiRequest<{ messages: { role: string; content: string }[] }[]>(
      `/api/cases/${activeCaseId}/conversations`
    )
      .then((convs) => {
        const qs: string[] = [];
        convs.forEach((c) => {
          c.messages.forEach((m) => {
            if (m.role === 'user' && !qs.includes(m.content)) qs.push(m.content);
          });
        });
        setRecentQueries(qs.slice(0, 4));
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCaseId]);

  const handleAsk = async (e?: React.FormEvent, overrideQ?: string) => {
    if (e) e.preventDefault();
    const q = (overrideQ ?? question).trim();
    if (!q || !activeCaseId || asking) return;
    if (!isOnline) {
      setError('Connection unavailable. Connect to the internet to query case evidence.');
      return;
    }
    if (listening) stopListening();

    setError(null);
    setAsking(true);
    try {
      const res = await apiRequest<{
        answer: string;
        supporting_evidence: string[];
        citations: Citation[];
        evidence_status: string;
        suggested_followups?: string[];
      }>('/api/ai/query', {
        method: 'POST',
        body: JSON.stringify({ case_id: activeCaseId, question: q }),
      });
      setResult({ question: q, ...res });
      setRecentQueries((prev) => [q, ...prev.filter((x) => x !== q)].slice(0, 4));
      if (!overrideQ) setQuestion('');
    } catch (err: any) {
      setError(err?.message || 'Unable to query case evidence.');
    } finally {
      setAsking(false);
    }
  };

  const openQuickDoc = async (evId: number) => {
    try {
      const detail = await apiRequest<{ filename: string; extracted_text: string }>(
        `/api/evidence/${evId}`
      );
      setViewingDoc({ filename: detail.filename, text: detail.extracted_text });
    } catch {
      // ignore
    }
  };

  const filteredEvidence = evidence.filter(
    (e) =>
      !evSearch.trim() ||
      e.filename.toLowerCase().includes(evSearch.toLowerCase()) ||
      e.category.toLowerCase().includes(evSearch.toLowerCase())
  );

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Field Header */}
      <div className="bg-[#111B2E] border border-[#168BFF]/30 rounded-2xl p-4 sm:p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#35D5E8]" />
            <h1 className="text-lg sm:text-xl font-bold text-white">ForeQY Field Mode</h1>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
              isOnline
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : 'bg-red-500/15 text-red-300 border-red-500/30'
            }`}
          >
            {isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            <span>{isOnline ? 'Connected' : 'Offline'}</span>
          </span>
        </div>

        <div>
          <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400 mb-1">
            Active Field Case
          </label>
          <select
            value={activeCaseId ?? ''}
            onChange={(e) => {
              setResult(null);
              setActiveCaseId(Number(e.target.value));
            }}
            className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-3.5 py-3 text-sm font-medium text-white focus:outline-none focus:border-[#168BFF]"
          >
            {cases.map((c) => (
              <option key={c.id} value={c.id}>
                {c.case_code} — {c.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Large Ask ForeQY Panel */}
      <form
        onSubmit={(e) => handleAsk(e)}
        className="bg-[#111B2E] border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-3"
      >
        <textarea
          rows={3}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Tap microphone to speak or type your field question..."
          className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-4 py-3 text-sm sm:text-base text-white placeholder-slate-500 focus:outline-none focus:border-[#168BFF]"
        />

        {(error || voiceError) && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error || voiceError}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => (listening ? stopListening() : startListening())}
            className={`py-3.5 px-4 rounded-xl border font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer transition-colors ${
              listening
                ? 'bg-red-500/20 border-red-500 text-red-300 animate-pulse'
                : 'bg-[#17243B] hover:bg-[#1d2d4a] border-slate-700 text-[#35D5E8]'
            }`}
          >
            {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
            <span>
              {listening
                ? 'Stop Listening'
                : voiceSupported
                  ? 'Voice Query'
                  : 'Voice Unavailable'}
            </span>
          </button>

          <button
            type="submit"
            disabled={!question.trim() || asking || !activeCaseId}
            className="py-3.5 px-4 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {asking ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
            <span>{asking ? 'Searching Evidence...' : 'Ask ForeQY'}</span>
          </button>
        </div>
      </form>

      {/* Field Answer Card */}
      {result && (
        <div className="bg-[#111B2E] border border-[#168BFF]/40 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#35D5E8]">Field Answer</span>
            <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#17243B] text-slate-200 border border-slate-700">
              {result.evidence_status}
            </span>
          </div>

          <p className="text-sm sm:text-base text-white leading-relaxed">{result.answer}</p>

          {result.supporting_evidence.length > 0 && (
            <ul className="list-disc list-inside space-y-1 text-xs text-slate-300 bg-[#080D18]/70 p-3 rounded-xl border border-slate-800">
              {result.supporting_evidence.map((f, i) => (
                <li key={i}>{f}</li>
              ))}
            </ul>
          )}

          {result.citations.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Tap Citation to Verify Source
              </div>
              <div className="grid grid-cols-1 gap-2">
                {result.citations.map((cit, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setViewerCitations(result.citations);
                      setViewerIndex(idx);
                    }}
                    className="text-left p-3 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 flex items-center justify-between gap-2 cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        [{idx + 1}] {cit.filename}
                      </div>
                      <div className="text-[11px] text-[#35D5E8]">
                        {cit.evidence_code} {cit.page_number ? `• Page ${cit.page_number}` : ''}
                      </div>
                    </div>
                    <Eye className="w-4 h-4 text-[#35D5E8] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {result.suggested_followups && result.suggested_followups.length > 0 && (
            <div className="pt-2 border-t border-slate-800 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Suggested Follow-Ups
              </div>
              <div className="flex flex-wrap gap-2">
                {result.suggested_followups.map((fq, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleAsk(undefined, fq)}
                    className="text-left text-xs px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#168BFF]/20 border border-slate-700 text-slate-200 hover:text-[#35D5E8] cursor-pointer"
                  >
                    {fq}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Recent Queries */}
      {recentQueries.length > 0 && (
        <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 uppercase tracking-wider">
            <Clock className="w-3.5 h-3.5" />
            <span>Recent Case Queries</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentQueries.map((q) => (
              <button
                key={q}
                onClick={() => handleAsk(undefined, q)}
                className="text-left text-xs px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-slate-200 cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Quick Evidence Search */}
      <div className="bg-[#111B2E] border border-slate-800 rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Quick Evidence Access ({filteredEvidence.length})
          </span>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={evSearch}
            onChange={(e) => setEvSearch(e.target.value)}
            placeholder="Filter case documents..."
            className="w-full bg-[#17243B] border border-slate-700 rounded-xl pl-10 pr-3 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-[#168BFF]"
          />
        </div>
        <div className="space-y-2">
          {filteredEvidence.map((ev) => (
            <button
              key={ev.id}
              onClick={() => openQuickDoc(ev.id)}
              className="w-full text-left p-3 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700/70 flex items-center justify-between gap-2 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-white truncate">{ev.filename}</div>
                <div className="text-[11px] text-slate-400">{ev.category}</div>
              </div>
              <FileText className="w-4 h-4 text-[#35D5E8] shrink-0" />
            </button>
          ))}
        </div>
      </div>

      {viewerCitations && (
        <CitationViewer
          citations={viewerCitations}
          activeIndex={viewerIndex}
          onChangeIndex={setViewerIndex}
          onClose={() => setViewerCitations(null)}
        />
      )}

      {viewingDoc && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#111B2E] border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">
            <div className="px-4 py-3.5 border-b border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white truncate">{viewingDoc.filename}</h3>
              <button onClick={() => setViewingDoc(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              <pre className="whitespace-pre-wrap font-mono text-xs text-slate-200 bg-[#080D18] p-3.5 rounded-xl border border-slate-800">
                {viewingDoc.text}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
