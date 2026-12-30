import { Box, Typography, useTheme } from '@mui/material';
import type { ArchEdge, ArchNode } from '@/shared/types/portfolio.types';

interface Props {
  nodes: ArchNode[];
  edges: ArchEdge[];
  title: string;
}

export function ArchitectureDiagram({ nodes, edges, title }: Props) {
  const isDark = useTheme().palette.mode === 'dark';
  const maxCol = Math.max(2, ...nodes.map((n) => n.col));
  const maxRow = Math.max(1, ...nodes.map((n) => n.row));
  const colW = 190;
  const rowH = 92;
  const padX = 24;
  const padY = 20;
  const boxW = 152;
  const boxH = 58;
  const svgW = padX * 2 + maxCol * colW + boxW;
  const svgH = padY * 2 + maxRow * rowH + boxH;

  const posMap = new Map<string, { cx: number; cy: number; x: number; y: number }>();
  nodes.forEach((n) => {
    const x = padX + n.col * colW;
    const y = padY + n.row * rowH;
    posMap.set(n.id, { x, y, cx: x + boxW / 2, cy: y + boxH / 2 });
  });

  const bg = isDark ? '#07090D' : '#F8FAFC';
  const border = isDark ? 'rgba(255,255,255,0.08)' : '#E2E8F0';
  const nodeFill = isDark ? '#0E131B' : '#FFFFFF';
  const nodeStroke = isDark ? 'rgba(129, 140, 248, 0.55)' : '#4F46E5';
  const titleFill = isDark ? '#F4F6FA' : '#0F172A';
  const subFill = isDark ? '#98A4B8' : '#475569';
  const edgeStroke = isDark ? 'rgba(16, 185, 129, 0.55)' : '#059669';
  const arrowId = isDark ? 'arch-arrow-dark' : 'arch-arrow-light';

  return (
    <Box
      sx={{
        p: 1.8,
        borderRadius: 2.5,
        bgcolor: bg,
        border: `1px solid ${border}`,
        overflowX: 'auto',
      }}
    >
      <Typography
        variant="caption"
        className="mono"
        sx={{ color: isDark ? '#94A3B8' : '#475569', display: 'block', mb: 1 }}
      >
        SYSTEM BLUEPRINT · {title.toUpperCase()}
      </Typography>
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        role="img"
        aria-label={`Architecture diagram for ${title}`}
        style={{ width: '100%', minWidth: 420, height: 'auto', display: 'block' }}
      >
        <defs>
          <marker id={arrowId} markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 z" fill={edgeStroke} />
          </marker>
        </defs>
        {edges.map((edge, idx) => {
          const from = posMap.get(edge.from);
          const to = posMap.get(edge.to);
          if (!from || !to) return null;
          return (
            <line
              key={idx}
              x1={from.cx}
              y1={from.cy}
              x2={to.cx}
              y2={to.cy}
              stroke={edgeStroke}
              strokeWidth={2}
              strokeDasharray="4 4"
              markerEnd={`url(#${arrowId})`}
            />
          );
        })}
        {nodes.map((node) => {
          const p = posMap.get(node.id);
          if (!p) return null;
          return (
            <g key={node.id}>
              <rect
                x={p.x}
                y={p.y}
                width={boxW}
                height={boxH}
                rx={10}
                fill={nodeFill}
                stroke={nodeStroke}
                strokeWidth={1.5}
              />
              <text x={p.cx} y={p.y + 24} textAnchor="middle" fill={titleFill} fontSize="13" fontWeight="700">
                {node.label}
              </text>
              <text x={p.cx} y={p.y + 42} textAnchor="middle" fill={subFill} fontSize="11">
                {node.sub}
              </text>
            </g>
          );
        })}
      </svg>
    </Box>
  );
}
