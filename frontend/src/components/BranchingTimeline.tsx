import React from 'react';
import { FileText, GitBranch, ShieldCheck, AlertTriangle } from 'lucide-react';

export interface TimelineEventItem {
  id: number;
  event_date: string;
  event_time: string | null;
  description: string;
  evidence_id: number;
  evidence_code: string;
  filename: string;
  is_uncertain: number;
}

interface BranchingTimelineProps {
  events: TimelineEventItem[];
  onInspectDocument: (evidenceId: number) => void;
}

export const BranchingTimeline: React.FC<BranchingTimelineProps> = ({
  events,
  onInspectDocument,
}) => {
  if (!events.length) {
    return (
      <p className="text-sm text-slate-400">
        No timeline events match the current filter.
      </p>
    );
  }

  return (
    <div className="bg-[#080D18] border border-slate-800 rounded-2xl p-4 sm:p-6 space-y-5 overflow-x-hidden">
      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-800/80">
        <div className="flex items-center gap-2 text-xs font-semibold text-white">
          <GitBranch className="w-4 h-4 text-[#35D5E8]" />
          <span>Forensic Branching Timeline (TVA Divergence View)</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-[#35D5E8]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#35D5E8]" />
            Verified Main Trunk
          </span>
          <span className="inline-flex items-center gap-1.5 text-amber-300">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            Divergent / Reported Branch
          </span>
        </div>
      </div>

      {/* Main Trunk + Branches */}
      <div className="relative space-y-4">
        {/* Vertical Main Trunk Line */}
        <div className="hidden md:block absolute left-6 top-3 bottom-3 w-0.5 bg-gradient-to-b from-[#168BFF] via-[#35D5E8] to-[#168BFF]" />

        {events.map((ev, idx) => {
          const isBranch = ev.is_uncertain === 1;
          return (
            <div
              key={ev.id}
              className={`relative flex items-start gap-4 ${
                isBranch ? 'md:pl-20' : 'md:pl-14'
              }`}
            >
              {/* Node & SVG Branch Connector on Desktop */}
              <div className="hidden md:block absolute left-6 top-5 -translate-x-1/2">
                <span
                  className={`block w-3.5 h-3.5 rounded-full ring-4 ring-[#080D18] ${
                    isBranch ? 'bg-amber-400' : 'bg-[#35D5E8]'
                  }`}
                />
              </div>

              {isBranch && (
                <svg
                  className="hidden md:block absolute left-6 top-5 w-14 h-8 pointer-events-none"
                  viewBox="0 0 56 32"
                  fill="none"
                >
                  <path
                    d="M0 2 C 24 2, 24 18, 54 18"
                    stroke="#F59E0B"
                    strokeWidth="2"
                    strokeDasharray="4 3"
                  />
                </svg>
              )}

              {/* Event Card */}
              <div
                className={`flex-1 rounded-2xl p-4 border transition-colors ${
                  isBranch
                    ? 'bg-[#1A1610]/80 border-amber-500/40 hover:border-amber-400'
                    : 'bg-[#111B2E] border-[#168BFF]/30 hover:border-[#35D5E8]/60'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#35D5E8]">
                      #{idx + 1} • {ev.event_date} {ev.event_time ? `@ ${ev.event_time}` : ''}
                    </span>
                  </div>
                  {isBranch ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[11px] font-medium">
                      <AlertTriangle className="w-3 h-3" />
                      Branch Divergence • Needs Review
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[11px] font-medium">
                      <ShieldCheck className="w-3 h-3" />
                      Verified Trunk Event
                    </span>
                  )}
                </div>

                <p className="text-sm text-slate-100 leading-relaxed">{ev.description}</p>

                <button
                  type="button"
                  onClick={() => onInspectDocument(ev.evidence_id)}
                  className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-[#35D5E8] hover:underline cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>
                    Source: {ev.filename} ({ev.evidence_code})
                  </span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
