import React, { useMemo, useState } from 'react';
import { User, MapPin, Laptop, Calendar, FileText } from 'lucide-react';

export interface GraphNode {
  id: string;
  label: string;
  type: 'Person' | 'Location' | 'Object' | 'Event' | 'Document';
  supporting_evidence: string[];
}

export interface GraphEdge {
  source: string;
  target: string;
  relation: string;
  source_doc: string;
}

interface RelationshipGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

const TYPE_STYLE: Record<string, { bg: string; border: string; text: string; icon: React.FC<{ className?: string }> }> = {
  Person: { bg: '#168BFF22', border: '#168BFF', text: '#60A5FA', icon: User },
  Location: { bg: '#35D5E822', border: '#35D5E8', text: '#35D5E8', icon: MapPin },
  Object: { bg: '#F59E0B22', border: '#F59E0B', text: '#FBBF24', icon: Laptop },
  Event: { bg: '#10B98122', border: '#10B981', text: '#34D399', icon: Calendar },
  Document: { bg: '#94A3B822', border: '#94A3B8', text: '#CBD5E1', icon: FileText },
};

export const RelationshipGraph: React.FC<RelationshipGraphProps> = ({ nodes, edges }) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(nodes[0]?.id || null);

  const positions = useMemo(() => {
    const map: Record<string, { x: number; y: number }> = {};
    const count = Math.max(nodes.length, 1);
    const cx = 360;
    const cy = 200;
    const rx = 250;
    const ry = 140;
    nodes.forEach((n, idx) => {
      const angle = (2 * Math.PI * idx) / count - Math.PI / 2;
      map[n.id] = {
        x: cx + rx * Math.cos(angle),
        y: cy + ry * Math.sin(angle),
      };
    });
    return map;
  }, [nodes]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;
  const connectedEdges = edges.filter(
    (e) => e.source === selectedNodeId || e.target === selectedNodeId
  );

  if (!nodes.length) {
    return (
      <p className="text-sm text-slate-400">
        No entity relationships extracted yet. Click &ldquo;Generate Relationship Map&rdquo; above.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Interactive SVG Graph */}
      <div className="lg:col-span-8 bg-[#080D18] border border-slate-800 rounded-2xl p-3 overflow-x-auto">
        <div className="flex flex-wrap gap-2 mb-2 px-1">
          {Object.entries(TYPE_STYLE).map(([type, st]) => {
            const Icon = st.icon;
            return (
              <span
                key={type}
                className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full border"
                style={{ backgroundColor: st.bg, borderColor: st.border, color: st.text }}
              >
                <Icon className="w-3 h-3" />
                <span>{type}</span>
              </span>
            );
          })}
        </div>

        <svg viewBox="0 0 720 400" className="w-full h-[340px] sm:h-[380px]">
          {edges.map((e, idx) => {
            const p1 = positions[e.source];
            const p2 = positions[e.target];
            if (!p1 || !p2) return null;
            const highlighted = e.source === selectedNodeId || e.target === selectedNodeId;
            return (
              <g key={idx}>
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke={highlighted ? '#35D5E8' : '#334155'}
                  strokeWidth={highlighted ? 2 : 1.2}
                  strokeOpacity={highlighted ? 0.95 : 0.6}
                />
                {highlighted && (
                  <text
                    x={(p1.x + p2.x) / 2}
                    y={(p1.y + p2.y) / 2 - 4}
                    fill="#94A3B8"
                    fontSize="10"
                    textAnchor="middle"
                  >
                    {e.relation}
                  </text>
                )}
              </g>
            );
          })}

          {nodes.map((n) => {
            const pos = positions[n.id];
            if (!pos) return null;
            const st = TYPE_STYLE[n.type] || TYPE_STYLE.Document;
            const isSelected = n.id === selectedNodeId;
            return (
              <g
                key={n.id}
                onClick={() => setSelectedNodeId(n.id)}
                className="cursor-pointer"
              >
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={isSelected ? 22 : 17}
                  fill="#111B2E"
                  stroke={st.border}
                  strokeWidth={isSelected ? 3 : 2}
                />
                <text
                  x={pos.x}
                  y={pos.y + 32}
                  fill="#F1F5F9"
                  fontSize="11"
                  fontWeight={isSelected ? '700' : '500'}
                  textAnchor="middle"
                >
                  {n.label.length > 20 ? `${n.label.slice(0, 18)}…` : n.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Evidence Panel */}
      <div className="lg:col-span-4 bg-[#17243B] border border-slate-700/70 rounded-2xl p-4 space-y-3">
        {selectedNode ? (
          <>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#35D5E8]">
                {selectedNode.type}
              </span>
              <h3 className="text-base font-bold text-white mt-0.5">{selectedNode.label}</h3>
            </div>

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Supporting Evidence
              </div>
              {selectedNode.supporting_evidence?.length ? (
                <ul className="list-disc list-inside space-y-1 text-xs text-slate-200">
                  {selectedNode.supporting_evidence.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-400">No direct notes attached.</p>
              )}
            </div>

            {connectedEdges.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-700/60">
                <div className="text-[11px] font-semibold uppercase text-slate-400">
                  Documented Links ({connectedEdges.length})
                </div>
                <div className="space-y-1.5 text-xs">
                  {connectedEdges.map((e, idx) => (
                    <div key={idx} className="bg-[#080D18]/60 p-2 rounded-lg text-slate-300">
                      <span className="text-[#35D5E8]">{e.relation}</span> —{' '}
                      <span>{e.source === selectedNode.id ? e.target : e.source}</span>
                      <div className="text-[10px] text-slate-400 mt-0.5">Source: {e.source_doc}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-slate-400 pt-2 border-t border-slate-700/60">
              Note: Documented entity links represent recorded associations only, not proof of wrongdoing.
            </p>
          </>
        ) : (
          <p className="text-xs text-slate-400">Select a node on the graph to inspect supporting evidence.</p>
        )}
      </div>
    </div>
  );
};
