import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Send,
  Mic,
  MicOff,
  Plus,
  Copy,
  Check,
  FileText,
  Sparkles,
  AlertCircle,
  Loader2,
  ShieldAlert,
  CheckCircle2,
  HelpCircle,
  BookmarkPlus,
  Bookmark,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Pin,
  Pencil,
  Trash2,
  Paperclip,
  Square,
  Smartphone,
  RotateCcw,
  Download,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { apiRequest, getStoredToken } from '../services/api';
import { useAuth } from '../hooks/useAuth';
import { useVoiceRecognition } from '../hooks/useVoiceRecognition';
import { ForeqyLogo } from '../components/ForeqyLogo';
import { CitationViewer } from '../components/CitationViewer';
import type { CaseItem, Citation } from '../types';

type ResponseMode = 'balanced' | 'concise' | 'detailed' | 'compare';

interface MessageItem {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  supporting_evidence?: string[];
  citations?: Citation[];
  evidence_status?: string | null;
  suggested_followups?: string[];
  created_at?: string;
}

interface ConversationItem {
  id: number;
  case_id: number;
  title: string;
  is_pinned?: number;
  updated_at?: string;
  created_at: string;
  messages: MessageItem[];
}

interface AIQueryResponse {
  conversation_id: number;
  message_id: number;
  case_id: number;
  answer: string;
  supporting_evidence: string[];
  citations: Citation[];
  evidence_status: string;
  suggested_followups?: string[];
}

const EXAMPLE_QUESTIONS = [
  'When was the laptop last seen?',
  'Who saw it?',
  'Are there any differences between the witness statements?',
  'Summarize the available evidence.',
  'What is the suspect vehicle license plate?',
];

export const AssistantPage: React.FC = () => {
  const { user, selectedCaseId, setSelectedCaseId } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [cases, setCases] = useState<CaseItem[]>([]);
  const [activeCaseId, setActiveCaseId] = useState<number | null>(() => {
    const param = searchParams.get('caseId');
    return param ? Number(param) : selectedCaseId;
  });

  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(() => {
    const param = searchParams.get('conversationId');
    return param ? Number(param) : null;
  });
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [savedCount, setSavedCount] = useState<number>(0);

  // Sidebar & search (closed by default on small screens, open on md+)
  const [chatSidebarOpen, setChatSidebarOpen] = useState<boolean>(() => window.innerWidth >= 768);
  const [convSearch, setConvSearch] = useState('');
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renameText, setRenameText] = useState('');

  // Composer & New Features
  const [question, setQuestion] = useState('');
  const [responseMode, setResponseMode] = useState<ResponseMode>('balanced');
  const [sending, setSending] = useState(false);
  const [uploadingEv, setUploadingEv] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [speakingId, setSpeakingId] = useState<number | null>(null);

  // Citation viewer state
  const [viewerCitations, setViewerCitations] = useState<Citation[] | null>(null);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [viewerAnswer, setViewerAnswer] = useState<string>('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleVoiceTranscript = useCallback((text: string) => {
    setQuestion(text);
  }, []);

  const {
    supported: voiceSupported,
    listening,
    error: voiceError,
    startListening,
    stopListening,
  } = useVoiceRecognition(handleVoiceTranscript);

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
    return () => {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refreshConversationsAndNotes = useCallback(
    async (cId: number, targetConvId?: number | null) => {
      try {
        const [convs, notes] = await Promise.all([
          apiRequest<ConversationItem[]>(`/api/cases/${cId}/conversations`),
          apiRequest<unknown[]>(`/api/cases/${cId}/notes`).catch(() => []),
        ]);
        setConversations(convs);
        setSavedCount(notes.length);
        const lookupId = targetConvId !== undefined ? targetConvId : activeConvId;
        if (lookupId) {
          const match = convs.find((c) => c.id === lookupId);
          if (match) {
            setMessages(match.messages);
            return;
          }
        }
        setActiveConvId(null);
        setMessages([]);
      } catch {
        // ignore
      }
    },
    [activeConvId]
  );

  useEffect(() => {
    if (!activeCaseId) return;
    setSelectedCaseId(activeCaseId);
    refreshConversationsAndNotes(activeCaseId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeCaseId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const activeCase = cases.find((c) => c.id === activeCaseId) || null;

  const groupedConversations = useMemo(() => {
    const filtered = conversations.filter(
      (c) => !convSearch.trim() || c.title.toLowerCase().includes(convSearch.toLowerCase())
    );
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yestStr = yest.toISOString().slice(0, 10);

    const pinned: ConversationItem[] = [];
    const today: ConversationItem[] = [];
    const yesterday: ConversationItem[] = [];
    const previous: ConversationItem[] = [];

    filtered.forEach((c) => {
      if (c.is_pinned) {
        pinned.push(c);
        return;
      }
      const dStr = (c.updated_at || c.created_at || '').slice(0, 10);
      if (dStr === todayStr) today.push(c);
      else if (dStr === yestStr) yesterday.push(c);
      else previous.push(c);
    });

    return { pinned, today, yesterday, previous };
  }, [conversations, convSearch]);

  const handleNewConversation = () => {
    setActiveConvId(null);
    setMessages([]);
    setError(null);
    if (window.innerWidth < 768) setChatSidebarOpen(false);
  };

  const selectConversation = (conv: ConversationItem) => {
    setActiveConvId(conv.id);
    setMessages(conv.messages);
    setError(null);
    if (window.innerWidth < 768) setChatSidebarOpen(false);
  };

  const handleTogglePin = async (conv: ConversationItem, e: React.MouseEvent) => {
    e.stopPropagation();
    await apiRequest(`/api/conversations/${conv.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_pinned: !conv.is_pinned }),
    });
    if (activeCaseId) refreshConversationsAndNotes(activeCaseId, activeConvId);
  };

  const handleDeleteConv = async (convId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    await apiRequest(`/api/conversations/${convId}`, { method: 'DELETE' });
    if (convId === activeConvId) {
      setActiveConvId(null);
      setMessages([]);
    }
    if (activeCaseId) {
      refreshConversationsAndNotes(activeCaseId, convId === activeConvId ? null : activeConvId);
    }
  };

  const handleSaveRename = async (convId: number) => {
    if (!renameText.trim()) {
      setRenamingId(null);
      return;
    }
    await apiRequest(`/api/conversations/${convId}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: renameText.trim() }),
    });
    setRenamingId(null);
    if (activeCaseId) refreshConversationsAndNotes(activeCaseId, activeConvId);
  };

  const handleStopGeneration = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setSending(false);
  };

  const handleSend = async (e?: React.FormEvent, overrideText?: string) => {
    if (e) e.preventDefault();
    const q = (overrideText ?? question).trim();
    if (!q || !activeCaseId || sending) return;

    if (listening) stopListening();
    setError(null);
    setSending(true);
    if (!overrideText) setQuestion('');

    const tempUserMsg: MessageItem = {
      id: Date.now(),
      role: 'user',
      content: q,
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const token = getStoredToken();
      const resp = await fetch('/api/ai/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          case_id: activeCaseId,
          question: q,
          conversation_id: activeConvId,
          response_mode: responseMode,
        }),
        signal: controller.signal,
      });

      if (!resp.ok) {
        const errBody = await resp.json().catch(() => ({}));
        throw new Error(errBody?.detail || `Request failed (${resp.status})`);
      }

      const res = (await resp.json()) as AIQueryResponse;
      setActiveConvId(res.conversation_id);
      const asstMsg: MessageItem = {
        id: res.message_id,
        role: 'assistant',
        content: res.answer,
        supporting_evidence: res.supporting_evidence,
        citations: res.citations,
        evidence_status: res.evidence_status,
        suggested_followups: res.suggested_followups,
      };
      setMessages((prev) => [...prev, asstMsg]);

      apiRequest<ConversationItem[]>(`/api/cases/${activeCaseId}/conversations`)
        .then(setConversations)
        .catch(() => {});
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setError('Generation stopped by investigator.');
      } else {
        setError(err?.message || 'Failed to query ForeQY AI.');
        setMessages((prev) => prev.filter((m) => m.id !== tempUserMsg.id));
        if (!overrideText) setQuestion(q);
      }
    } finally {
      abortRef.current = null;
      setSending(false);
    }
  };

  const handleRegenerateLast = () => {
    const lastUser = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      handleSend(undefined, lastUser.content);
    }
  };

  const handleExportTranscript = () => {
    if (!messages.length) return;
    const lines = [
      `# ForeQY AI Investigation Transcript`,
      `Case: ${activeCase ? `${activeCase.case_code} — ${activeCase.title}` : activeCaseId}`,
      `Exported: ${new Date().toLocaleString()}`,
      '',
      ...messages.flatMap((m) => {
        const who = m.role === 'user' ? 'Investigator' : `ForeQY AI (${m.evidence_status || 'AI'})`;
        const cits = m.citations?.length
          ? '\nSources:\n' + m.citations.map((c, i) => `- [${i + 1}] ${c.filename} (Page ${c.page_number ?? 1})`).join('\n')
          : '';
        return [`### ${who}`, m.content + cits, ''];
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeCase?.case_code || 'foreqy'}_transcript.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSpeak = (m: MessageItem) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingId === m.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(m.content);
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(m.id);
    window.speechSynthesis.speak(utter);
  };

  const handleAttachEvidence = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeCaseId) return;
    setUploadingEv(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('category', 'Supporting Document');
      const created = await apiRequest<{ filename: string; evidence_code: string }>(
        `/api/cases/${activeCaseId}/evidence`,
        { method: 'POST', body: formData }
      );
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          role: 'assistant',
          content: `Uploaded and indexed "${created.filename}" (${created.evidence_code}) into ${activeCase?.case_code || 'this case'}. You can now ask questions about it.`,
          evidence_status: 'Supported by evidence',
        },
      ]);
    } catch (err: any) {
      setError(err?.message || 'Failed to attach evidence file.');
    } finally {
      setUploadingEv(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCopy = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleSaveFinding = async (m: MessageItem) => {
    if (!activeCaseId) return;
    try {
      await apiRequest(`/api/cases/${activeCaseId}/notes`, {
        method: 'POST',
        body: JSON.stringify({
          title: `Saved AI Finding (${m.evidence_status || 'AI'})`,
          content: m.content,
          note_type: 'saved_ai',
          source_filename: m.citations?.[0]?.filename || null,
          evidence_id: m.citations?.[0]?.evidence_id || null,
        }),
      });
      setSavedId(m.id);
      setSavedCount((c) => c + 1);
      setTimeout(() => setSavedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const statusBadge = (status?: string | null) => {
    if (!status) return null;
    if (status === 'Supported by evidence') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
          <CheckCircle2 className="w-3 h-3" /> {status}
        </span>
      );
    }
    if (status === 'Conflicting evidence') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
          <ShieldAlert className="w-3 h-3" /> {status}
        </span>
      );
    }
    if (status === 'Insufficient evidence') {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-red-500/15 text-red-300 border border-red-500/30">
          <HelpCircle className="w-3 h-3" /> {status}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#168BFF]/15 text-[#35D5E8] border border-[#168BFF]/30">
        {status}
      </span>
    );
  };

  const renderGroup = (label: string, items: ConversationItem[]) => {
    if (!items.length) return null;
    return (
      <div className="space-y-1">
        <div className="px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
          {label}
        </div>
        {items.map((conv) => (
          <div
            key={conv.id}
            onClick={() => selectConversation(conv)}
            className={`group flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-xl text-xs cursor-pointer transition-all duration-150 ${
              conv.id === activeConvId
                ? 'bg-[#168BFF]/20 text-[#35D5E8] border border-[#168BFF]/30 font-semibold'
                : 'text-slate-300 hover:bg-[#17243B] border border-transparent'
            }`}
          >
            {renamingId === conv.id ? (
              <input
                autoFocus
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveRename(conv.id);
                  if (e.key === 'Escape') setRenamingId(null);
                }}
                onBlur={() => handleSaveRename(conv.id)}
                className="flex-1 bg-[#080D18] border border-[#168BFF] rounded px-1.5 py-0.5 text-xs text-white focus:outline-none"
              />
            ) : (
              <span className="truncate flex-1">{conv.title}</span>
            )}

            <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
              <button
                type="button"
                onClick={(e) => handleTogglePin(conv, e)}
                title={conv.is_pinned ? 'Unpin' : 'Pin'}
                className={`p-1 rounded hover:bg-[#080D18] ${conv.is_pinned ? 'text-[#35D5E8]' : 'text-slate-400'}`}
              >
                <Pin className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRenamingId(conv.id);
                  setRenameText(conv.title);
                }}
                title="Rename"
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-[#080D18]"
              >
                <Pencil className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => handleDeleteConv(conv.id, e)}
                title="Delete"
                className="p-1 rounded text-slate-400 hover:text-red-400 hover:bg-[#080D18]"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const sidebarContent = (
    <div className="w-72 h-full bg-[#111B2E] border-r border-slate-800 flex flex-col">
      <div className="p-3.5 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ForeqyLogo size={26} showText={false} />
          <span className="text-sm font-bold text-white">ForeQY Chats</span>
        </div>
        <button
          onClick={() => setChatSidebarOpen(false)}
          title="Close chat sidebar"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#17243B] cursor-pointer transition-colors"
        >
          <PanelLeftClose className="w-4 h-4 hidden md:block" />
          <X className="w-4 h-4 md:hidden" />
        </button>
      </div>

      <div className="p-3 space-y-2.5 border-b border-slate-800">
        <button
          onClick={handleNewConversation}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 active:scale-[0.98] text-white text-xs font-semibold transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>New Investigation Chat</span>
        </button>

        <select
          value={activeCaseId ?? ''}
          onChange={(e) => {
            setActiveConvId(null);
            setActiveCaseId(Number(e.target.value));
          }}
          className="w-full bg-[#17243B] border border-slate-700 rounded-xl px-2.5 py-2 text-xs font-medium text-[#35D5E8] focus:outline-none focus:border-[#168BFF]"
        >
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.case_code} — {c.title}
            </option>
          ))}
        </select>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={convSearch}
            onChange={(e) => setConvSearch(e.target.value)}
            placeholder="Search conversations..."
            className="w-full bg-[#080D18] border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-[#168BFF]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-4">
        {renderGroup('Pinned', groupedConversations.pinned)}
        {renderGroup('Today', groupedConversations.today)}
        {renderGroup('Yesterday', groupedConversations.yesterday)}
        {renderGroup('Previous', groupedConversations.previous)}
        {conversations.length === 0 && (
          <p className="text-xs text-slate-500 text-center py-6">
            No conversations yet for this case.
          </p>
        )}
      </div>

      <div className="p-3 border-t border-slate-800">
        <button
          onClick={() => activeCaseId && navigate(`/cases/${activeCaseId}?tab=notes`)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Bookmark className="w-3.5 h-3.5 text-[#35D5E8]" />
            <span>Saved Findings</span>
          </span>
          <span className="px-2 py-0.5 rounded-full bg-[#080D18] text-[#35D5E8] font-semibold border border-slate-700">
            {savedCount}
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100vh-8.5rem)] lg:h-[calc(100vh-5.5rem)] rounded-2xl overflow-hidden border border-slate-800 bg-[#080D18] text-[#F1F5F9] shadow-2xl">
      {/* Desktop Inline Sidebar */}
      {chatSidebarOpen && (
        <aside className="hidden md:block shrink-0 transition-all duration-200">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Slide-Over Drawer */}
      {chatSidebarOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setChatSidebarOpen(false)}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#080D18]">
        {/* Top Navigation Bar */}
        <div className="h-14 px-3 sm:px-4 bg-[#111B2E]/90 backdrop-blur border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {!chatSidebarOpen && (
              <button
                onClick={() => setChatSidebarOpen(true)}
                title="Open chat sidebar"
                className="p-1.5 rounded-lg bg-[#17243B] border border-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-white truncate">ForeQY AI Assistant</h1>
                <span
                  className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border transition-colors ${
                    sending
                      ? 'bg-[#168BFF]/15 text-[#35D5E8] border-[#168BFF]/40'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  }`}
                >
                  {sending ? 'Analyzing...' : 'Ready'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 truncate">
                {activeCase ? `${activeCase.case_code} — ${activeCase.title}` : 'Select a case'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {messages.length > 0 && (
              <button
                onClick={handleExportTranscript}
                title="Export transcript (.md)"
                className="p-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
            )}
            <span className="hidden lg:inline-block px-2.5 py-1 rounded-full bg-[#17243B] border border-slate-700 text-[11px] font-medium text-[#35D5E8]">
              {user?.role}
            </span>
            <button
              onClick={() => navigate('/field')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 active:scale-[0.98] text-xs font-semibold text-white cursor-pointer transition-all"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Field Mode</span>
            </button>
          </div>
        </div>

        {/* Scrollable Message History */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-5 space-y-5">
          {messages.length === 0 ? (
            <div className="max-w-2xl mx-auto my-6 bg-[#111B2E] border border-slate-800 rounded-3xl p-5 sm:p-8 shadow-xl space-y-6 animate-msg-in">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-[#168BFF]/15 border border-[#168BFF]/30 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-[#35D5E8]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    Ask anything about {activeCase?.case_code || 'this case'}
                  </h2>
                  <p className="text-xs text-slate-400">
                    Multi-turn conversational forensic AI grounded strictly in uploaded case evidence.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {EXAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => handleSend(undefined, q)}
                    className="text-left text-xs px-3.5 py-3 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] hover:-translate-y-0.5 border border-slate-700/80 hover:border-[#168BFF]/50 text-slate-200 hover:text-[#35D5E8] transition-all cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.map((m, mIdx) => {
                const isLastAssistant =
                  m.role === 'assistant' && mIdx === messages.length - 1;
                return (
                  <div
                    key={m.id}
                    className={`animate-msg-in flex ${
                      m.role === 'user' ? 'justify-end' : 'justify-start items-start gap-2.5 sm:gap-3'
                    }`}
                  >
                    {m.role === 'assistant' && (
                      <div className="w-8 h-8 rounded-xl bg-[#17243B] border border-[#168BFF]/40 flex items-center justify-center shrink-0 mt-1">
                        <Sparkles className="w-4 h-4 text-[#35D5E8]" />
                      </div>
                    )}

                    {m.role === 'user' ? (
                      <div className="max-w-[85%] sm:max-w-xl bg-[#168BFF] text-white rounded-2xl rounded-br-sm px-4 py-3 text-sm shadow-md leading-relaxed">
                        {m.content}
                      </div>
                    ) : (
                      <div className="flex-1 min-w-0 bg-[#111B2E] border border-slate-800 rounded-2xl rounded-tl-sm p-4 sm:p-5 shadow-lg space-y-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {statusBadge(m.evidence_status)}
                          <div className="flex flex-wrap items-center gap-2.5">
                            {'speechSynthesis' in window && (
                              <button
                                onClick={() => handleSpeak(m)}
                                title={speakingId === m.id ? 'Stop reading' : 'Read aloud'}
                                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#35D5E8] cursor-pointer"
                              >
                                {speakingId === m.id ? (
                                  <VolumeX className="w-3.5 h-3.5 text-[#35D5E8]" />
                                ) : (
                                  <Volume2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                            {isLastAssistant && !sending && (
                              <button
                                onClick={handleRegenerateLast}
                                title="Regenerate response"
                                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#35D5E8] cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Regenerate</span>
                              </button>
                            )}
                            <button
                              onClick={() => handleSaveFinding(m)}
                              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-[#35D5E8] cursor-pointer"
                            >
                              {savedId === m.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  <span className="text-emerald-400">Saved</span>
                                </>
                              ) : (
                                <>
                                  <BookmarkPlus className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Save</span>
                                </>
                              )}
                            </button>
                            <button
                              onClick={() => handleCopy(m.id, m.content)}
                              className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white cursor-pointer"
                            >
                              {copiedId === m.id ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                                  <span className="text-emerald-400">Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">Copy</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                          {m.content}
                        </div>

                        {m.supporting_evidence && m.supporting_evidence.length > 0 && (
                          <div className="bg-[#080D18]/80 border border-slate-800 rounded-xl p-3 space-y-1">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                              Supporting Evidence
                            </div>
                            <ul className="list-disc list-inside space-y-1 text-xs text-slate-300">
                              {m.supporting_evidence.map((fact, idx) => (
                                <li key={idx}>{fact}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {m.citations && m.citations.length > 0 && (
                          <div className="space-y-2">
                            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#35D5E8]">
                              Sources ({m.citations.length})
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {m.citations.map((cit, idx) => (
                                <button
                                  key={`${cit.evidence_id}-${idx}`}
                                  onClick={() => {
                                    setViewerCitations(m.citations || []);
                                    setViewerIndex(idx);
                                    setViewerAnswer(m.content);
                                  }}
                                  className="text-left p-2.5 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700/80 hover:border-[#168BFF]/50 transition-all cursor-pointer space-y-0.5"
                                >
                                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#35D5E8]">
                                    <span className="flex items-center gap-1">
                                      <FileText className="w-3 h-3" />[{idx + 1}] {cit.evidence_code || `EV-${cit.evidence_id}`}
                                    </span>
                                    {cit.page_number && <span className="text-slate-400">Page {cit.page_number}</span>}
                                  </div>
                                  <div className="text-xs font-semibold text-white truncate">
                                    {cit.filename}
                                  </div>
                                  <div className="text-[11px] text-slate-400 line-clamp-1">{cit.excerpt}</div>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {m.suggested_followups && m.suggested_followups.length > 0 && (
                          <div className="pt-2 border-t border-slate-800 space-y-1.5">
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                              Continue Investigating
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {m.suggested_followups.map((fq, idx) => (
                                <button
                                  key={idx}
                                  onClick={() => handleSend(undefined, fq)}
                                  className="text-left text-xs px-3 py-1.5 rounded-full bg-[#17243B] hover:bg-[#168BFF]/20 border border-slate-700 hover:border-[#168BFF]/50 text-slate-200 hover:text-[#35D5E8] transition-all cursor-pointer"
                                >
                                  {fq}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {sending && (
                <div className="flex items-center gap-3 animate-msg-in">
                  <div className="w-8 h-8 rounded-xl bg-[#17243B] border border-[#168BFF]/40 flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4 text-[#35D5E8]" />
                  </div>
                  <div className="bg-[#111B2E] border border-slate-800 rounded-2xl px-4 py-3 flex items-center gap-2 text-xs text-slate-300">
                    <span>Searching case evidence</span>
                    <span className="inline-flex gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#35D5E8] typing-dot" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#35D5E8] typing-dot" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#35D5E8] typing-dot" />
                    </span>
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Bottom Input Area */}
        <div className="px-3 sm:px-6 pb-3 sm:pb-4 pt-2 bg-gradient-to-t from-[#080D18] via-[#080D18] to-transparent">
          {(error || voiceError) && (
            <div className="max-w-3xl mx-auto mb-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center gap-2 animate-msg-in">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error || voiceError}</span>
            </div>
          )}

          <form
            onSubmit={(e) => handleSend(e)}
            className="max-w-3xl mx-auto bg-[#111B2E] border border-slate-800 focus-within:border-[#168BFF]/70 rounded-2xl p-2.5 shadow-xl space-y-2 transition-colors"
          >
            {/* Response Mode Selector */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1 overflow-x-auto">
                {(
                  [
                    ['balanced', 'Balanced'],
                    ['concise', 'Concise'],
                    ['detailed', 'Detailed'],
                    ['compare', 'Compare'],
                  ] as [ResponseMode, string][]
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setResponseMode(mode)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors cursor-pointer ${
                      responseMode === mode
                        ? 'bg-[#168BFF]/20 text-[#35D5E8] border border-[#168BFF]/40'
                        : 'text-slate-400 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <span className="hidden sm:inline text-[11px] text-slate-500">
                Enter to send • Shift+Enter newline
              </span>
            </div>

            <textarea
              rows={2}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={
                listening
                  ? 'Listening... speak now, then review before sending'
                  : 'Ask anything about this case...'
              }
              className="w-full resize-none bg-transparent px-2 py-1 text-sm text-white placeholder-slate-500 focus:outline-none"
            />

            <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.docx"
                  onChange={handleAttachEvidence}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingEv || !activeCaseId}
                  onClick={() => fileInputRef.current?.click()}
                  title="Attach & index evidence document (PDF, TXT, DOCX)"
                  className="p-2 rounded-xl bg-[#17243B] hover:bg-[#1d2d4a] border border-slate-700 text-slate-300 hover:text-[#35D5E8] cursor-pointer disabled:opacity-50 transition-colors"
                >
                  {uploadingEv ? <Loader2 className="w-4 h-4 animate-spin" /> : <Paperclip className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => (listening ? stopListening() : startListening())}
                  title={voiceSupported ? 'Voice input' : 'Voice input unsupported'}
                  className={`p-2 rounded-xl border cursor-pointer transition-colors ${
                    listening
                      ? 'bg-red-500/20 border-red-500 text-red-300 animate-pulse'
                      : 'bg-[#17243B] hover:bg-[#1d2d4a] border-slate-700 text-slate-300 hover:text-[#35D5E8]'
                  }`}
                >
                  {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                </button>
              </div>

              {sending ? (
                <button
                  type="button"
                  onClick={handleStopGeneration}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 active:scale-[0.98] text-white text-xs font-semibold cursor-pointer transition-all"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!question.trim() || !activeCaseId}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#168BFF] hover:bg-[#168BFF]/90 active:scale-[0.98] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer transition-all"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      {viewerCitations && (
        <CitationViewer
          citations={viewerCitations}
          activeIndex={viewerIndex}
          answerText={viewerAnswer}
          onChangeIndex={setViewerIndex}
          onClose={() => setViewerCitations(null)}
        />
      )}
    </div>
  );
};
