import { useId } from 'react';
import { Box, Typography, useMediaQuery, useTheme } from '@mui/material';
import type { ArchEdge, ArchNode } from '@/shared/types/portfolio.types';
import { clipEdgeToBoxes, describeFlow, layoutDiagram } from '@/features/systems/archGeometry';
import { usePrefersReducedMotion } from '@/shared/motion/usePrefersReducedMotion';

interface Props {
  nodes: ArchNode[];
  edges: ArchEdge[];
  title: string;
}

export function ArchitectureDiagram({ nodes, edges, title }: Props) {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const reducedMotion = usePrefersReducedMotion();
  // On a phone the flow runs top to bottom, so the boxes stay large enough to read.
  const vertical = useMediaQuery(theme.breakpoints.down('sm'), { noSsr: true });
  const layout = layoutDiagram(nodes, vertical);
  const { boxW, boxH, width: svgW, height: svgH, boxes: posMap } = layout;
  const descId = useId();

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
        aria-describedby={descId}
        data-layout={vertical ? 'vertical' : 'horizontal'}
        style={{
          width: '100%',
          maxWidth: vertical ? svgW : undefined,
          minWidth: vertical ? 0 : 420,
          height: 'auto',
          display: 'block',
          margin: '0 auto',
        }}
      >
        <desc id={descId}>{describeFlow(nodes, edges)}</desc>
        <defs>
          <marker id={arrowId} markerWidth="8" markerHeight="8" refX="7" refY="3" orient="auto">
            <path d="M0,0 L0,6 L7,3 z" fill={edgeStroke} />
          </marker>
        </defs>
        {edges.map((edge, idx) => {
          const from = posMap.get(edge.from);
          const to = posMap.get(edge.to);
          if (!from || !to) return null;
          const seg = clipEdgeToBoxes({ x: from.cx, y: from.cy }, { x: to.cx, y: to.cy }, boxW, boxH, 5);
          return (
            <g key={idx}>
              <line
                x1={seg.x1}
                y1={seg.y1}
                x2={seg.x2}
                y2={seg.y2}
                stroke={edgeStroke}
                strokeWidth={2}
                strokeDasharray="4 4"
                className="arch-edge-flow"
                markerEnd={`url(#${arrowId})`}
              />
              {!reducedMotion && (
                <circle r={3.2} fill={edgeStroke} opacity={0.9}>
                  <animateMotion
                    dur="1.9s"
                    begin={`${(idx * 0.37) % 1.9}s`}
                    repeatCount="indefinite"
                    path={`M${seg.x1},${seg.y1} L${seg.x2},${seg.y2}`}
                  />
                </circle>
              )}
            </g>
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
