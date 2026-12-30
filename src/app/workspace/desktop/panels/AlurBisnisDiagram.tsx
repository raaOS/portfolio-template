'use client';

import React from 'react';
import { ALUR_FASE, type BizActor, type BizNode, type BizPhase } from './bizMapContent';

/**
 * Diagram alur jualan — 6 fase kiri → kanan. Termasuk deteksi QRIS dan refund manual.
 *
 * Digambar sebagai SVG inline, bukan file /public: alur ini proses internal
 * owner (aturan "cek mutasi dulu", `R2_PENDING`, `media_pending`), jadi tidak
 * boleh bisa dibuka lewat URL di deployment klien.
 *
 * Mermaid tidak dipakai karena tidak bisa menata 18 langkah berurutan jadi grid:
 * TB = 1303×4532 px, LR = 5592×268 px, dan `direction` di dalam subgraph
 * diabaikan bila ada edge lintas subgraph.
 *
 * Konten (fase, kotak, teks) ada di `bizMapContent.ts` → ubah di sana.
 */

const ACTOR_STYLE: Record<BizActor, { fill: string; stroke: string; text: string; label: string }> = {
  pembeli: { fill: '#eff6ff', stroke: '#3b82f6', text: '#1e3a8a', label: '#1d4ed8' },
  sistem: { fill: '#f5f3ff', stroke: '#8b5cf6', text: '#4c1d95', label: '#6d28d9' },
  owner: { fill: '#ecfdf5', stroke: '#10b981', text: '#065f46', label: '#047857' },
  kunci: { fill: '#fef3c7', stroke: '#f59e0b', text: '#78350f', label: '#b45309' },
  cron: { fill: '#f8fafc', stroke: '#94a3b8', text: '#334155', label: '#475569' },
};

const W = 1580;
const PAD = 26;
const NODE_W = 250;
const NODE_H = 92;
const NODE_GAP = 55;
const BAND_GAP = 44;
const HEAD_H = 26;
const BAND_PAD = 14;
const BRANCH_LABEL_H = 22;
const TOP = 18;
const FONT = "Inter, 'Segoe UI', system-ui, sans-serif";

interface PlacedNode {
  x: number;
  y: number;
  cx: number;
  cy: number;
  node: BizNode;
}

interface Placed {
  phase: BizPhase;
  bandY: number;
  bandH: number;
  nodes: PlacedNode[];
  branch: PlacedNode[];
}

function placeRow(nodes: BizNode[], y: number): PlacedNode[] {
  const count = nodes.length;
  const rowW = count * NODE_W + (count - 1) * NODE_GAP;
  const startX = (W - rowW) / 2;
  return nodes.map((node, i) => {
    const x = startX + i * (NODE_W + NODE_GAP);
    return { x, y, cx: x + NODE_W / 2, cy: y + NODE_H / 2, node };
  });
}

const LAYOUT: Placed[] = (() => {
  let y = TOP;
  return ALUR_FASE.map((phase) => {
    const bandY = y;
    const nodes = placeRow(phase.nodes, bandY + HEAD_H);
    const branch = phase.branch
      ? placeRow(phase.branch.nodes, bandY + HEAD_H + NODE_H + BRANCH_LABEL_H + 18)
      : [];
    const bandH = HEAD_H + NODE_H + BAND_PAD + (phase.branch ? BRANCH_LABEL_H + 18 + NODE_H : 0);
    y += bandH + BAND_PAD + BAND_GAP;
    return { phase, bandY, bandH, nodes, branch };
  });
})();

const LEGEND_LABELS: Record<string, string> = {
  F1: 'biru = pesanan & bayar',
  F2: 'amber = verifikasi; cabang = batal/refund',
  F3: 'ungu = onboarding & deploy',
  F4: 'hijau = serah terima',
  F5: 'teal = aktivasi media',
  F6: 'abu putus-putus = otomatis harian',
};

const LEGEND = ALUR_FASE.map((phase) => ({
  label: LEGEND_LABELS[phase.id],
  color: phase.color,
  id: phase.id,
  dashed: phase.id === 'F6',
}));

const LEGEND_Y = LAYOUT[LAYOUT.length - 1].bandY + LAYOUT[LAYOUT.length - 1].bandH + BAND_PAD + BAND_GAP + 10;
const HEIGHT = LEGEND_Y + 40;

const LEGEND_ITEMS = (() => {
  let x = PAD + 104;
  return LEGEND.map((item) => {
    const at = x;
    x += 32 + item.label.length * 5.5 + 24;
    return { ...item, x: at };
  });
})();

function phaseArrow(from: { cx: number; y: number }, to: { cx: number; y: number }) {
  const y1 = from.y + NODE_H + 2;
  const y2 = to.y - 6;
  const midY = from.y + NODE_H + BAND_PAD + BAND_GAP / 2;
  const dir = to.cx > from.cx ? 1 : -1;
  return [
    `M ${from.cx} ${y1}`,
    `L ${from.cx} ${midY - 10}`,
    `Q ${from.cx} ${midY} ${from.cx + 12 * dir} ${midY}`,
    `L ${to.cx - 12 * dir} ${midY}`,
    `Q ${to.cx} ${midY} ${to.cx} ${midY + 10}`,
    `L ${to.cx} ${y2}`,
  ].join(' ');
}

function NodeBox({
  placed,
  dimmed,
  selected,
  onSelect,
}: {
  placed: PlacedNode;
  dimmed: boolean;
  selected: boolean;
  onSelect: (node: BizNode) => void;
}) {
  const a = ACTOR_STYLE[placed.node.actor];
  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={`${placed.node.head}: ${placed.node.lines.join(' ')}`}
      opacity={dimmed ? 0.28 : 1}
      className="cursor-pointer"
      onClick={() => onSelect(placed.node)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelect(placed.node);
        }
      }}
    >
      <rect
        x={placed.x}
        y={placed.y}
        width={NODE_W}
        height={NODE_H}
        rx={10}
        fill={a.fill}
        stroke={selected ? '#2563eb' : a.stroke}
        strokeWidth={selected ? 3 : 1.5}
      />
      <text x={placed.x + 12} y={placed.y + 20} fontFamily={FONT} fontSize={11} fontWeight={700} fill={a.label}>
        {placed.node.head}
      </text>
      {placed.node.lines.map((line, i) => (
        <text
          key={line}
          x={placed.x + 12}
          y={placed.y + 38 + i * 15}
          fontFamily={FONT}
          fontSize={11.5}
          fill={a.text}
        >
          {line}
        </text>
      ))}
    </g>
  );
}

export default function AlurBisnisDiagram({
  actorFilter = 'semua',
  selectedHead = null,
  onSelect,
}: {
  actorFilter?: BizActor | 'semua';
  selectedHead?: string | null;
  onSelect?: (node: BizNode) => void;
}) {
  const select = onSelect ?? (() => undefined);

  return (
    <svg
      viewBox={`0 0 ${W} ${HEIGHT}`}
      role="img"
      aria-label="Diagram alur bisnis: pembeli, sistem, dan owner per fase"
      className="h-auto w-full min-w-[900px]"
    >
      <style>{`
        @media (prefers-reduced-motion: no-preference) {
          .alur-arrow-flow { animation: alur-dash 1.1s linear infinite; }
        }
        @keyframes alur-dash { to { stroke-dashoffset: -28; } }
      `}</style>
      <defs>
        {ALUR_FASE.map((p) => (
          <marker
            key={p.id}
            id={`alur-arw-${p.id}`}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill={p.color} />
          </marker>
        ))}
      </defs>

      {LAYOUT.map(({ phase, bandY, bandH, nodes, branch }) => (
        <g key={phase.id}>
          <rect
            x={PAD}
            y={bandY}
            width={W - PAD * 2}
            height={bandH + BAND_PAD}
            fill={phase.bg}
            stroke={phase.border}
            strokeWidth={1.5}
            rx={12}
          />
          <text
            x={W - PAD - 16}
            y={bandY + 20}
            textAnchor="end"
            fontFamily={FONT}
            fontSize={12}
            fontWeight={700}
            fill={phase.color}
            letterSpacing="0.06em"
          >
            {phase.title}
          </text>

          {nodes.map((placed) => (
            <NodeBox
              key={placed.node.head}
              placed={placed}
              dimmed={actorFilter !== 'semua' && placed.node.actor !== actorFilter}
              selected={selectedHead === placed.node.head}
              onSelect={select}
            />
          ))}

          {nodes.slice(0, -1).map((n, i) => {
            const next = nodes[i + 1];
            return (
              <line
                key={`${phase.id}-link-${i}`}
                x1={n.x + NODE_W + 3}
                y1={n.cy}
                x2={next.x - 6}
                y2={next.cy}
                stroke={phase.color}
                strokeWidth={2.5}
                strokeDasharray="8 6"
                className="alur-arrow-flow"
                markerEnd={`url(#alur-arw-${phase.id})`}
              />
            );
          })}

          {phase.branch && branch.length > 0 && (
            <g>
              <text
                x={PAD + 16}
                y={nodes[0].y + NODE_H + 16}
                fontFamily={FONT}
                fontSize={11}
                fontWeight={700}
                fill="#334155"
              >
                {phase.branch.label}
              </text>
              <path
                d={`M ${nodes[0].cx} ${nodes[0].y + NODE_H} L ${nodes[0].cx} ${branch[0].y - 8}`}
                fill="none"
                stroke="#d97706"
                strokeWidth={2}
                strokeDasharray="6 5"
                className="alur-arrow-flow"
                markerEnd={`url(#alur-arw-${phase.id})`}
              />
              {branch.map((placed) => (
                <NodeBox
                  key={placed.node.head}
                  placed={placed}
                  dimmed={actorFilter !== 'semua' && placed.node.actor !== actorFilter}
                  selected={selectedHead === placed.node.head}
                  onSelect={select}
                />
              ))}
              {branch.slice(0, -1).map((n, i) => {
                const next = branch[i + 1];
                return (
                  <line
                    key={`${phase.id}-branch-${i}`}
                    x1={n.x + NODE_W + 3}
                    y1={n.cy}
                    x2={next.x - 6}
                    y2={next.cy}
                    stroke="#d97706"
                    strokeWidth={2.5}
                    strokeDasharray="8 6"
                    className="alur-arrow-flow"
                    markerEnd={`url(#alur-arw-${phase.id})`}
                  />
                );
              })}
            </g>
          )}
        </g>
      ))}

      {LAYOUT.slice(0, -1).map((row, i) => {
        const next = LAYOUT[i + 1];
        const lastHappy = row.nodes[row.nodes.length - 1];
        const from = {
          cx: lastHappy.cx,
          y: row.bandY + row.bandH - NODE_H,
        };
        const to = next.nodes[0];
        return (
          <path
            key={`${row.phase.id}-to-${next.phase.id}`}
            d={phaseArrow(from, to)}
            fill="none"
            stroke={next.phase.color}
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeDasharray="8 6"
            className="alur-arrow-flow"
            markerEnd={`url(#alur-arw-${next.phase.id})`}
          />
        );
      })}

      <text x={PAD + 4} y={LEGEND_Y} fontFamily={FONT} fontSize={11.5} fontWeight={700} fill="#334155">
        KETERANGAN
      </text>
      {LEGEND_ITEMS.map((item) => (
        <g key={item.label}>
          <line
            x1={item.x}
            y1={LEGEND_Y - 4}
            x2={item.x + 24}
            y2={LEGEND_Y - 4}
            stroke={item.color}
            strokeWidth={3}
            strokeDasharray={item.dashed ? '6 4' : undefined}
            markerEnd={`url(#alur-arw-${item.id})`}
          />
          <text x={item.x + 32} y={LEGEND_Y} fontFamily={FONT} fontSize={11} fill="#475569">
            {item.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
