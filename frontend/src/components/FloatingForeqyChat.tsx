import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Sparkles,
  X,
  Send,
  Mic,
  MicOff,
  Loader2,
  FileText,
  BookmarkPlus,
  Check,
  Maximize2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import { CitationViewer } from './CitationViewer';
import type { CaseItem, Citation } from '../types';

interface FloatingMsg {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  evidence_status?: string;
  suggested_followups?: string[];
}

export const FloatingForeqyChat: React.FC = () => {
  const { selectedCaseId, setSelectedCaseId } = useAuth();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [caseId, setCaseId] = useState<number | null>(selectedCaseId);
  const [convId, setConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<FloatingMsg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsgId, setSavedMsgId] = useState<number | null>(null);

  const [viewer, setViewer] = useState<{ citations: Citation[]; index: number; answer: string } | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const onTranscript = useCallback((t: string) => setInput(t), []);
  const { listening, startListening, stopListening } = useVoiceRecognition(onTranscript);

  useEffect(() => {
    if (selectedCaseId) setCaseId(selectedCaseId);
  }, [selectedCaseId]);

  useEffect(() => {
    if (!open) return;
    apiRequest<CaseItem[]>('/api/cases')
      .then((list) => {
        setCases(list);
        if (!caseId && list.length > 0) {
          setCaseId(list[0].id);
          setSelectedCaseId(list[0].id);
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending, open]);

  const handleAsk = async (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const q = (overrideText ?? input).trim();
    if (!q || !caseId || sending) return;
    if (listening) stopListening();

    setError(null);
    setSending(true);
    if (!overrideText) setInput('');

    const tempId = Date.now();
    setMessages((prev) => [...prev, { id: tempId, role: 'user', content: q }]);

    try {
      const res = await apiRequest<{
        conversation_id: number;
        message_id: number;
        answer: string;
        citations: Citation[];
        evidence_status: string;
        suggested_followups?: string[];
      }>('/api/ai/query', {
        method: 'POST',
        body: JSON.stringify({ case_id: caseId, question: q, conversation_id: convId }),
      });
      setConvId(res.conversation_id);
      setMessages((prev) => [
        ...prev,
        {
          id: res.message_id,
          role: 'assistant',
          content: res.answer,
          citations: res.citations,
          evidence_status: res.evidence_status,
          suggested_followups: res.suggested_followups,
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'Unable to query ForeQY AI.');
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  const handleSaveFinding = async (msg: FloatingMsg) => {
    if (!caseId) return;
    try {
      await apiRequest(`/api/cases/${caseId}/notes`, {
        method: 'POST',
        body: JSON.stringify({
          title: `Saved AI Finding (${msg.evidence_status || 'AI'})`,
          content: msg.content,
          note_type: 'saved_ai',
          source_filename: msg.citations?.[0]?.filename || null,
          evidence_id: msg.citations?.[0]?.evidence_id || null,
        }),
      });
      setSavedMsgId(msg.id);
      setTimeout(() => setSavedMsgId(null), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Floating Trigger Button */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          aria-label="Open ForeQY Proactive Assistant"
          className="fixed bottom-20 lg:bottom-6 right-5 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-[#168BFF] hover:bg-[#168BFF]/90 text-white shadow-2xl border border-[#35D5E8]/40 cursor-pointer transition-transform active:scale-95"
        >
          <Sparkles className="w-4 h-4 text-[#35D5E8]" />
          <span className="text-xs font-semibold">Ask ForeQY</span>
        </button>
      )}

      {/* Floating Proactive Chat Drawer */}
      {open && (
        <div className="fixed bottom-20 lg:bottom-6 right-3 sm:right-5 z-40 w-[calc(100vw-1.5rem)] sm:w-[400px] h-[540px] max-h-[78vh] bg-[#111B2E] border border-slate-700 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="px-4 py-3 bg-[#17243B] border-b border-slate-800 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-[#35D5E8] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">ForeQY Proactive RAG</div>
                <select
                  value={caseId ?? ''}
                  onChange={(e) => {
                    const id = Number(e.target.value);
                    setCaseId(id);
                    setSelectedCaseId(id);
                    setConvId(null);
                    setMessages([]);
                  }}
                  className="bg-transparent text-[11px] text-[#35D5E8] focus:outline-none max-w-[200px] truncate"
                >
                  {cases.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#111B2E] text-white">
                      {c.case_code} — {c.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => {
                  setOpen(false);
                  navigate(caseId ? `/assistant?caseId=${caseId}` : '/assistant');
                }}
                title="Open Full Assistant"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.length === 0 ? (
              <div className="space-y-3 text-xs text-slate-300">
                <p className="text-slate-400">
                  Ask any question about the selected case. Answers are strictly grounded in
                  uploaded evidence with clickable citations.
                </p>
                <div className="space-y-1.5">
                  {[
                    'Summarize the key evidence in this case.',
                    'When was the missing item last observed?',
                    'Are there any conflicting statements?',
                  ].map((q) => (
                    <button
                      key={q}
                      onClick={() => handleAsk(undefined, q)}
                      className="w-full text-left px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700/80 text-slate-200 cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {m.role === 'user' ? (
                    <div className="max-w-[85%] bg-[#168BFF] text-white text-xs px-3 py-2 rounded-2xl rounded-br-sm">
                      {m.content}
                    </div>
                  ) : (
                    <div className="w-full bg-[#17243B] border border-slate-700/80 rounded-2xl rounded-bl-sm p-3 space-y-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#080D18] text-[#35D5E8]">
                          {m.evidence_status}
                        </span>
                        <button
                          onClick={() => handleSaveFinding(m)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-[#35D5E8] cursor-pointer"
                        >
                          {savedMsgId === m.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-400" />
                              <span className="text-emerald-400">Saved</span>
                            </>
                          ) : (
                            <>
                              <BookmarkPlus className="w-3 h-3" />
                              <span>Save</span>
                            </>
                          )}
                        </button>
                      </div>
                      <p className="text-slate-100 leading-relaxed whitespace-pre-wrap">{m.content}</p>
                      {m.citations && m.citations.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {m.citations.map((cit, idx) => (
                            <button
                              key={idx}
                              onClick={() =>
                                setViewer({ citations: m.citations || [], index: idx, answer: m.content })
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#080D18] border border-slate-700 text-[10px] text-[#35D5E8] hover:border-[#168BFF] cursor-pointer"
                            >
                              <FileText className="w-3 h-3" />
                              <span className="truncate max-w-[140px]">
                                [{idx + 1}] {cit.filename}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                      {m.suggested_followups && m.suggested_followups.length > 0 && (
                        <div className="pt-1.5 border-t border-slate-800 space-y-1">
                          <div className="text-[10px] uppercase tracking-wider text-slate-400">
                            Proactive Next
                          </div>
                          {m.suggested_followups.map((fq, i) => (
                            <button
                              key={i}
                              onClick={() => handleAsk(undefined, fq)}
                              className="block w-full text-left text-[11px] px-2.5 py-1.5 rounded-lg bg-[#080D18]/70 hover:bg-[#168BFF]/20 text-slate-200 hover:text-[#35D5E8] cursor-pointer"
                            >
                              {fq}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#35D5E8]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Searching case evidence...</span>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {error && (
            <div className="px-3 py-1.5 bg-red-500/15 text-red-300 text-[11px]">{error}</div>
          )}

          {/* Input */}
          <form onSubmit={(e) => handleAsk(e)} className="p-2.5 border-t border-slate-800 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => (listening ? stopListening() : startListening())}
              className={`p-2 rounded-xl border cursor-pointer ${
                listening
                  ? 'bg-red-500/20 border-red-500 text-red-300'
                  : 'bg-[#17243B] border-slate-700 text-slate-300'
              }`}
            >
              {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask across case evidence..."
              className="flex-1 bg-[#17243B] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-[#168BFF]"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending || !caseId}
              className="p-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 disabled:opacity-50 text-white cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {viewer && (
        <CitationViewer
          citations={viewer.citations}
          activeIndex={viewer.index}
          answerText={viewer.answer}
          onChangeIndex={(idx) => setViewer((prev) => (prev ? { ...prev, index: idx } : null))}
          onClose={() => setViewer(null)}
        />
      )}
    </>
  );
};
