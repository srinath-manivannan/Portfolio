import { Box, Typography, useTheme } from '@mui/material';
import type { WarehouseRack } from '@/features/warehouse/warehouse.types';

interface Props {
  racks: WarehouseRack[];
  selectedRackId: string;
  recommendedRackId: string | null;
  showAmr: boolean;
  onSelectRack: (id: string) => void;
}

export function WarehouseBlueprint2D({
  racks,
  selectedRackId,
  recommendedRackId,
  showAmr,
  onSelectRack,
}: Props) {
  const isDark = useTheme().palette.mode === 'dark';
  const targetRack =
    racks.find((r) => r.id === (recommendedRackId ?? selectedRackId)) ?? racks[0] ?? null;

  return (
    <Box
      sx={{
        p: 1.8,
        borderRadius: 3,
        bgcolor: isDark ? '#07090D' : '#F8FAFC',
        border: isDark ? '1px solid rgba(255,255,255,0.08)' : '1px solid #E2E8F0',
      }}
    >
      <Typography
        variant="caption"
        className="mono"
        sx={{ color: isDark ? '#94A3B8' : '#475569', mb: 1, display: 'block' }}
      >
        2D FLOOR PLAN · ZONES, LOADING DOCKS AND ROBOT PICK PATH
      </Typography>
      {/* On a narrow screen the plan keeps a readable size and scrolls sideways. */}
      <Box sx={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Warehouse floor plan, scrolls sideways on small screens">
      {/* The longer wording for each rack button. It sits outside the drawing, hidden, and each
          button points to its own line, so a screen reader reads it after the button's name. */}
      <div hidden>
        {racks.map((r) => (
          <span key={r.id} id={`rack-desc-${r.id}`}>
            {`Rack in ${r.zone}. ${Math.round(r.volumeUtilizationPct)}% of its volume and ${Math.round(
              r.weightUtilizationPct,
            )}% of its weight limit are used.${recommendedRackId === r.id ? ' Recommended for this item.' : ''}`}
          </span>
        ))}
      </div>
      <svg
        viewBox="-10.5 -5.8 21.8 11.6"
        role="group"
        aria-label="2D warehouse floor plan. Each rack is a button."
        style={{ width: '100%', minWidth: 620, aspectRatio: '21.8 / 11.6', display: 'block' }}
      >
        <defs>
          <pattern id={isDark ? 'wh-grid-d' : 'wh-grid-l'} width="1" height="1" patternUnits="userSpaceOnUse">
            <path
              d="M 1 0 L 0 0 0 1"
              fill="none"
              stroke={isDark ? 'rgba(148,163,184,0.12)' : '#CBD5E1'}
              strokeWidth="0.04"
            />
          </pattern>
        </defs>
        <rect x="-10.5" y="-5.8" width="21.8" height="11.6" fill={`url(#${isDark ? 'wh-grid-d' : 'wh-grid-l'})`} />

        {/* Zone Bay Overlays */}
        <rect x="-7.9" y="-4.3" width="11.1" height="2.7" rx="0.2" fill={isDark ? 'rgba(16,185,129,0.07)' : 'rgba(5,150,105,0.06)'} />
        <text x="-7.7" y="-4.5" fill={isDark ? '#34D399' : '#059669'} fontSize="0.34" fontWeight="700">ZONE A · MOBILES</text>
        <rect x="-8.0" y="-0.1" width="8.3" height="2.8" rx="0.2" fill={isDark ? 'rgba(56,189,248,0.07)' : 'rgba(2,132,199,0.06)'} />
        <text x="-7.8" y="3.05" fill={isDark ? '#38BDF8' : '#0284C7'} fontSize="0.34" fontWeight="700">ZONE B · LAPTOPS</text>
        <rect x="1.1" y="-2.5" width="6.2" height="4.9" rx="0.2" fill={isDark ? 'rgba(245,158,11,0.07)' : 'rgba(217,119,6,0.06)'} />
        <text x="1.3" y="3.05" fill={isDark ? '#FBBF24' : '#D97706'} fontSize="0.34" fontWeight="700">ZONE C · DISPATCH</text>

        {/* East Loading Docks */}
        {[-2.8, 1.6].map((dy, idx) => (
          <g key={dy}>
            <rect
              x="9.3"
              y={dy - 1.1}
              width="1.4"
              height="2.2"
              rx="0.1"
              fill={isDark ? 'rgba(16,185,129,0.18)' : 'rgba(5,150,105,0.14)'}
              stroke="#059669"
              strokeWidth="0.06"
            />
            <text x="10.0" y={dy + 0.12} textAnchor="middle" fill={isDark ? '#34D399' : '#047857'} fontSize="0.3" fontWeight="700">
              DOCK {idx + 1}
            </text>
          </g>
        ))}

        {/* The robot's pick path: loading dock, along the aisle, to the target rack. */}
        {showAmr && targetRack && (
          <polyline
            data-pick-path
            aria-hidden
            points={`9.3,-0.9 ${targetRack.x},-0.9 ${targetRack.x},${targetRack.z}`}
            fill="none"
            stroke="#10B981"
            strokeWidth="0.1"
            strokeDasharray="0.26 0.18"
          />
        )}

        {/* Clickable Racks */}
        {racks.map((r) => {
          const isRec = recommendedRackId === r.id;
          const isSel = selectedRackId === r.id;
          const fill = isRec
            ? isDark ? 'rgba(16,185,129,0.45)' : 'rgba(5,150,105,0.22)'
            : isSel
              ? isDark ? 'rgba(129,140,248,0.4)' : 'rgba(79,70,229,0.18)'
              : r.volumeUtilizationPct >= 72
                ? isDark ? 'rgba(245,158,11,0.3)' : 'rgba(217,119,6,0.16)'
                : isDark ? 'rgba(56,189,248,0.22)' : 'rgba(14,165,233,0.14)';
          const stroke = isRec
            ? isDark ? '#10B981' : '#059669'
            : isSel
              ? isDark ? '#818CF8' : '#4F46E5'
              : '#64748B';

          // The name a screen reader says is the text printed on the rack, so a visitor using
          // voice control can say what they see. The longer wording is the description.
          const printed = `V:${Math.round(r.volumeUtilizationPct)}% · W:${Math.round(r.weightUtilizationPct)}%`;
          const descId = `rack-desc-${r.id}`;

          return (
            <g
              key={r.id}
              className="rack-hit"
              role="button"
              tabIndex={0}
              aria-pressed={isSel}
              aria-label={`${r.id} ${printed}`}
              aria-describedby={descId}
              onClick={() => onSelectRack(r.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectRack(r.id);
                }
              }}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={r.x - r.width / 2}
                y={r.z - r.depth / 2}
                width={r.width}
                height={r.depth}
                rx={0.14}
                fill={fill}
                stroke={stroke}
                strokeWidth={isSel || isRec ? 0.12 : 0.06}
              />
              <text
                x={r.x}
                y={r.z - 0.14}
                textAnchor="middle"
                fill={isDark ? '#F4F6FA' : '#0F172A'}
                fontSize="0.48"
                fontWeight="700"
              >
                {/* The space keeps the two printed lines apart when they are read as one name. */}
                {`${r.id} `}
              </text>
              <text
                x={r.x}
                y={r.z + 0.38}
                textAnchor="middle"
                fill={isDark ? '#CBD5E1' : '#334155'}
                fontSize="0.27"
              >
                {printed}
              </text>
            </g>
          );
        })}
      </svg>
      </Box>
    </Box>
  );
}
