import { Box, Typography } from '@mui/material';
import type { WarehouseRack } from '@/features/warehouse/warehouse.types';

interface Props {
  racks: WarehouseRack[];
  selectedRackId: string;
  recommendedRackId: string | null;
  onSelectRack: (id: string) => void;
}

export function WarehouseBlueprint2D({
  racks,
  selectedRackId,
  recommendedRackId,
  onSelectRack,
}: Props) {
  return (
    <Box
      sx={{
        p: 1.5,
        borderRadius: 3,
        bgcolor: '#07090D',
        border: '1px solid rgba(255,255,255,0.08)',
      }}
    >
      <Typography variant="caption" className="mono" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
        2D FLOOR BLUEPRINT (CLICK RACK TO INSPECT)
      </Typography>
      <svg
        viewBox="-9 -5.5 18 11"
        role="img"
        aria-label="2D Warehouse rack floor blueprint"
        style={{ width: '100%', height: 220, display: 'block' }}
      >
        <defs>
          <pattern id="wh-grid" width="1" height="1" patternUnits="userSpaceOnUse">
            <path d="M 1 0 L 0 0 0 1" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="0.04" />
          </pattern>
        </defs>
        <rect x="-9" y="-5.5" width="18" height="11" fill="url(#wh-grid)" />
        {racks.map((r) => {
          const isRec = recommendedRackId === r.id;
          const isSel = selectedRackId === r.id;
          const fill = isRec
            ? 'rgba(16,185,129,0.45)'
            : isSel
              ? 'rgba(129,140,248,0.4)'
              : r.volumeUtilizationPct >= 72
                ? 'rgba(245,158,11,0.3)'
                : 'rgba(56,189,248,0.22)';
          const stroke = isRec ? '#10B981' : isSel ? '#818CF8' : '#64748B';

          return (
            <g
              key={r.id}
              onClick={() => onSelectRack(r.id)}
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
                y={r.z - 0.12}
                textAnchor="middle"
                fill="#F4F6FA"
                fontSize="0.52"
                fontWeight="700"
              >
                {r.id}
              </text>
              <text
                x={r.x}
                y={r.z + 0.45}
                textAnchor="middle"
                fill="#CBD5E1"
                fontSize="0.38"
              >
                {Math.round(r.volumeUtilizationPct)}%
              </text>
            </g>
          );
        })}
      </svg>
    </Box>
  );
}
