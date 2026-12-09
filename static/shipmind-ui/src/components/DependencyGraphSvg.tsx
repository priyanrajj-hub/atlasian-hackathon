import React from 'react';
import type { DependencyAnalysis, DependencyNode } from '../types';

export function DependencyGraphSvg({
  analysis,
  onSelectIssue,
}: {
  analysis: DependencyAnalysis;
  onSelectIssue?: (issueKey: string) => void;
}) {
  const nodes = analysis.nodes.slice(0, 12);
  if (nodes.length === 0) {
    return (
      <div style={{ padding: 24, textAlign: 'center', color: '#626F86' }}>
        No dependency nodes found for {analysis.targetKey}.
      </div>
    );
  }

  // Deterministic topological column layout
  const incomingCount = new Map<string, number>();
  for (const n of nodes) incomingCount.set(n.key, 0);
  for (const e of analysis.edges) {
    if (e.relation !== 'relates_to') {
      incomingCount.set(e.to, (incomingCount.get(e.to) ?? 0) + 1);
    }
  }

  const columns = new Map<string, number>();
  for (const n of nodes) {
    const inc = incomingCount.get(n.key) ?? 0;
    const hasOut = analysis.edges.some((e) => e.from === n.key && e.relation !== 'relates_to');
    if (inc === 0 && hasOut) columns.set(n.key, 0);
    else if (inc > 0 && hasOut) columns.set(n.key, 1);
    else if (inc > 0) columns.set(n.key, 2);
    else columns.set(n.key, 3);
  }

  const buckets: DependencyNode[][] = [[], [], [], []];
  for (const n of nodes) {
    buckets[columns.get(n.key) ?? 3].push(n);
  }
  const nonEmptyBuckets = buckets.filter((b) => b.length > 0);
  const colWidth = 220;
  const rowHeight = 92;
  const svgWidth = Math.max(640, nonEmptyBuckets.length * colWidth + 60);
  const maxRows = Math.max(1, ...nonEmptyBuckets.map((b) => b.length));
  const svgHeight = Math.max(260, maxRows * rowHeight + 60);

  const positions = new Map<string, { x: number; y: number }>();
  nonEmptyBuckets.forEach((bucket, cIdx) => {
    bucket.forEach((node, rIdx) => {
      positions.set(node.key, {
        x: 40 + cIdx * colWidth,
        y: 35 + rIdx * rowHeight,
      });
    });
  });

  const nodeW = 176;
  const nodeH = 62;

  return (
    <div style={{ overflowX: 'auto', border: '1px solid #DFE1E6', borderRadius: 8, background: '#FAFBFC' }}>
      <svg width={svgWidth} height={svgHeight} role="img" aria-label="Dependency graph">
        <defs>
          <marker
            id="arrow-block"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#C9372C" />
          </marker>
          <marker
            id="arrow-relate"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="6"
            markerHeight="6"
            orient="auto-start-reverse"
          >
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#626F86" />
          </marker>
        </defs>

        {analysis.edges.map((edge, idx) => {
          const fromPos = positions.get(edge.from);
          const toPos = positions.get(edge.to);
          if (!fromPos || !toPos) return null;
          const x1 = fromPos.x + nodeW;
          const y1 = fromPos.y + nodeH / 2;
          const x2 = toPos.x;
          const y2 = toPos.y + nodeH / 2;
          const isBlocking = edge.relation !== 'relates_to';
          return (
            <g key={`${edge.from}-${edge.to}-${idx}`}>
              <path
                d={`M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={isBlocking ? '#C9372C' : '#8590A2'}
                strokeWidth={isBlocking ? 2 : 1.5}
                strokeDasharray={isBlocking ? undefined : '4 4'}
                markerEnd={isBlocking ? 'url(#arrow-block)' : 'url(#arrow-relate)'}
              />
            </g>
          );
        })}

        {nodes.map((node) => {
          const pos = positions.get(node.key);
          if (!pos) return null;
          const isBlocked = node.status.toLowerCase().includes('blocked');
          const isDone = node.statusCategory === 'Done';
          const isTarget = node.key === analysis.targetKey;
          const stroke = isTarget
            ? '#0C66E4'
            : isBlocked
              ? '#C9372C'
              : isDone
                ? '#1F845A'
                : '#C1C7D0';

          return (
            <g
              key={node.key}
              transform={`translate(${pos.x}, ${pos.y})`}
              style={{ cursor: onSelectIssue ? 'pointer' : 'default' }}
              onClick={() => onSelectIssue?.(node.key)}
            >
              <rect
                width={nodeW}
                height={nodeH}
                rx="6"
                fill="#FFFFFF"
                stroke={stroke}
                strokeWidth={isTarget ? 2.5 : 1.5}
              />
              <text x="10" y="20" fontSize="12" fontWeight="700" fill="#0C66E4">
                {node.key}
              </text>
              <text x={nodeW - 10} y="20" textAnchor="end" fontSize="10.5" fontWeight="600" fill={isBlocked ? '#AE2E24' : '#44546F'}>
                {node.status}
              </text>
              <text x="10" y="38" fontSize="11" fill="#172B4D">
                {node.summary.length > 26 ? `${node.summary.slice(0, 24)}...` : node.summary}
              </text>
              <text x="10" y="53" fontSize="10" fill="#626F86">
                {node.assignee ?? 'Unassigned'} · {node.priority}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
