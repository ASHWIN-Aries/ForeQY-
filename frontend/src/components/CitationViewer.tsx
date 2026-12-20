import React, { useEffect, useState } from 'react';
import { X, FileText, ChevronLeft, ChevronRight, Loader2, ShieldCheck } from 'lucide-react';
import { apiRequest } from '../services/api';
import type { Citation } from '../types';

interface CitationViewerProps {
  citations: Citation[];
  activeIndex: number;
  answerText?: string;
  onChangeIndex: (index: number) => void;
  onClose: () => void;
}

interface EvidenceDetailResponse {
  id: number;
  evidence_code: string;
  filename: string;
  category: string;
  page_count: number | null;
  extracted_text: string;
}

export const CitationViewer: React.FC<CitationViewerProps> = ({
  citations,
  activeIndex,
  answerText,
  onChangeIndex,
  onClose,
}) => {
  const citation = citations[activeIndex];
  const [detail, setDetail] = useState<EvidenceDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!citation) return;
    setLoading(true);
    apiRequest<EvidenceDetailResponse>(`/api/evidence/${citation.evidence_id}`)
      .then(setDetail)
      .catch(() => setDetail(null))
      .finally(() => setLoading(false));
  }, [citation]);

  if (!citation) return null;

  const renderHighlightedText = (fullText: string, excerpt: string) => {
    if (!excerpt || !fullText) return fullText;
    const words = excerpt.trim().split(/\s+/).slice(0, 12);
    if (words.length === 0) return fullText;
    const escaped = words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const pattern = new RegExp(escaped.join('\\s+'), 'i');
    const match = pattern.exec(fullText);
    if (!match) return fullText;
    const idx = match.index;
    const end = Math.min(idx + Math.max(match[0].length, Math.min(excerpt.length, 220)), fullText.length);
    return (
      <>
        {fullText.slice(0, idx)}
        <mark className="bg-[#35D5E8]/25 text-[#35D5E8] px-1 rounded border border-[#35D5E8]/40">
          {fullText.slice(idx, end)}
        </mark>
        {fullText.slice(end)}
      </>
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
      <div
        className={`w-full ${
          answerText ? 'lg:max-w-4xl' : 'lg:max-w-xl'
        } bg-[#111B2E] border-l border-slate-800 h-full flex flex-col shadow-2xl`}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-mono text-[#35D5E8]">
              <FileText className="w-3.5 h-3.5" />
              <span>{citation.evidence_code || `EV-${citation.evidence_id}`}</span>
              {citation.page_number && <span>• Page {citation.page_number}</span>}
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-white truncate mt-0.5">
              {citation.filename}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-[#17243B] text-slate-300 hover:text-white cursor-pointer"
            aria-label="Close source viewer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation between sources */}
        {citations.length > 1 && (
          <div className="px-5 py-2.5 bg-[#080D18]/60 border-b border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-400">
              Source {activeIndex + 1} of {citations.length}
            </span>
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => onChangeIndex(Math.max(0, activeIndex - 1))}
                disabled={activeIndex === 0}
                className="p-1.5 rounded-lg bg-[#17243B] border border-slate-700 disabled:opacity-40 text-white cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => onChangeIndex(Math.min(citations.length - 1, activeIndex + 1))}
                disabled={activeIndex === citations.length - 1}
                className="p-1.5 rounded-lg bg-[#17243B] border border-slate-700 disabled:opacity-40 text-white cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Side-by-Side Verification Body */}
        <div
          className={`flex-1 overflow-y-auto p-5 gap-5 ${
            answerText ? 'grid grid-cols-1 lg:grid-cols-12' : 'space-y-4'
          }`}
        >
          {answerText && (
            <div className="lg:col-span-5 space-y-3">
              <div className="bg-[#17243B] border border-slate-700 rounded-xl p-4 space-y-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#35D5E8]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>AI Answer (Verify Against Source)</span>
                </div>
                <p className="text-xs sm:text-sm text-slate-100 leading-relaxed whitespace-pre-wrap">
                  {answerText}
                </p>
              </div>
            </div>
          )}

          <div className={`${answerText ? 'lg:col-span-7' : ''} space-y-4`}>
            <div className="bg-[#17243B] border border-[#168BFF]/30 rounded-xl p-3.5 space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#35D5E8]">
                Retrieved Supporting Excerpt
              </div>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                &ldquo;{citation.excerpt}&rdquo;
              </p>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Full Evidence Document Text
              </div>
              {loading ? (
                <div className="flex items-center gap-2 text-xs text-slate-400 py-8 justify-center">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Loading source document...</span>
                </div>
              ) : (
                <pre className="whitespace-pre-wrap font-mono text-xs text-slate-200 leading-relaxed bg-[#080D18] p-4 rounded-xl border border-slate-800">
                  {detail
                    ? renderHighlightedText(detail.extracted_text, citation.excerpt)
                    : 'Unable to load full document text.'}
                </pre>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
