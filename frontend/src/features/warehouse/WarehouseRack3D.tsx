import { useMemo } from 'react';
import { Html } from '@react-three/drei';
import type { WarehouseRack } from '@/features/warehouse/warehouse.types';

interface RackProps {
  rack: WarehouseRack;
  isSelected: boolean;
  isRecommended: boolean;
  heatmapMode: boolean;
  showLabels: boolean;
  isDark: boolean;
  onClick: () => void;
}

function getAccentColor(
  rack: WarehouseRack,
  isSelected: boolean,
  isRecommended: boolean,
  heatmap: boolean,
): string {
  if (isRecommended) return '#10B981';
  if (isSelected) return '#4F46E5';
  if (!heatmap) return '#EA580C';
  if (rack.volumeUtilizationPct >= 72) return '#D97706';
  if (rack.volumeUtilizationPct >= 50) return '#0284C7';
  return '#059669';
}

interface CartonSlot {
  pos: [number, number, number];
  size: [number, number, number];
  color: string;
}

export function WarehouseRack3D({
  rack,
  isSelected,
  isRecommended,
  heatmapMode,
  showLabels,
  isDark,
  onClick,
}: RackProps) {
  const accent = getAccentColor(rack, isSelected, isRecommended, heatmapMode);
  const uprightColor = isDark ? '#475569' : '#1E3A8A';
  const deckColor = isDark ? '#334155' : '#94A3B8';
  const halfW = rack.width / 2 - 0.05;
  const halfD = rack.depth / 2 - 0.05;
  const levelStep = rack.height / Math.max(1, rack.levels);

  const uprights: Array<[number, number]> = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ];

  const shelfYs = useMemo(() => {
    const arr: number[] = [];
    for (let i = 0; i < rack.levels; i += 1) {
      arr.push(0.14 + i * levelStep);
    }
    return arr;
  }, [rack.levels, levelStep]);

  // Populate realistic wooden pallets + corrugated cardboard cartons based on utilization %
  const { pallets, cartons } = useMemo(() => {
    const bays = Math.max(2, Math.floor(rack.width / 1.1));
    const totalSlots = rack.levels * bays;
    const fillCount = Math.round((Math.min(100, rack.volumeUtilizationPct) / 100) * totalSlots);
    const pList: Array<[number, number, number]> = [];
    const cList: CartonSlot[] = [];
    const boxPalette = ['#D9AF80', '#C89968', '#E2BF95', '#B98A5B'];

    let placed = 0;
    for (let lv = 0; lv < rack.levels; lv += 1) {
      const sy = 0.14 + lv * levelStep;
      for (let b = 0; b < bays; b += 1) {
        if (placed >= fillCount) break;
        const bx = -rack.width / 2 + ((b + 0.5) / bays) * rack.width;
        const slotW = (rack.width / bays) * 0.78;
        const slotD = rack.depth * 0.72;
        const maxH = levelStep * 0.66;

        pList.push([bx, sy + 0.045, 0]);
        const stackCount = ((lv + b) % 2) + 1;
        if (stackCount === 1) {
          cList.push({
            pos: [bx, sy + 0.09 + maxH * 0.42, 0],
            size: [slotW, maxH * 0.84, slotD],
            color: boxPalette[(lv * 3 + b) % boxPalette.length],
          });
        } else {
          const wHalf = slotW * 0.47;
          cList.push({
            pos: [bx - wHalf * 0.54, sy + 0.09 + maxH * 0.36, 0],
            size: [wHalf, maxH * 0.72, slotD * 0.92],
            color: boxPalette[(lv + b) % boxPalette.length],
          });
          cList.push({
            pos: [bx + wHalf * 0.54, sy + 0.09 + maxH * 0.46, 0],
            size: [wHalf, maxH * 0.92, slotD * 0.88],
            color: boxPalette[(lv + b + 2) % boxPalette.length],
          });
        }
        placed += 1;
      }
    }
    return { pallets: pList, cartons: cList };
  }, [rack.levels, rack.width, rack.depth, rack.volumeUtilizationPct, levelStep]);

  return (
    <group
      position={[rack.x, 0, rack.z]}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {/* Active selection / optimal-fit glowing floor pad */}
      {(isSelected || isRecommended) && (
        <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[rack.width + 0.42, rack.depth + 0.42]} />
          <meshBasicMaterial
            color={isRecommended ? '#10B981' : '#4F46E5'}
            transparent
            opacity={isDark ? 0.32 : 0.22}
          />
        </mesh>
      )}

      {/* 4 Industrial Steel Upright Posts + Base Plates */}
      {uprights.map(([ux, uz], idx) => (
        <group key={idx} position={[ux, 0, uz]}>
          <mesh position={[0, rack.height / 2, 0]} castShadow>
            <boxGeometry args={[0.075, rack.height, 0.075]} />
            <meshStandardMaterial color={uprightColor} metalness={0.55} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.02, 0]}>
            <boxGeometry args={[0.15, 0.04, 0.15]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.4} />
          </mesh>
        </group>
      ))}

      {/* Side Diagonal Cross-Braces */}
      {[-halfW, halfW].map((sx, idx) => (
        <group key={`brace-${idx}`} position={[sx, rack.height * 0.5, 0]}>
          <mesh rotation={[0.52, 0, 0]}>
            <boxGeometry args={[0.028, rack.height * 0.9, 0.028]} />
            <meshStandardMaterial color={uprightColor} metalness={0.45} roughness={0.45} />
          </mesh>
          <mesh rotation={[-0.52, 0, 0]}>
            <boxGeometry args={[0.028, rack.height * 0.9, 0.028]} />
            <meshStandardMaterial color={uprightColor} metalness={0.45} roughness={0.45} />
          </mesh>
        </group>
      ))}

      {/* Horizontal Load Beams + Wire-Deck Shelf Plates */}
      {shelfYs.map((sy, idx) => (
        <group key={`shelf-${idx}`} position={[0, sy, 0]}>
          <mesh position={[0, 0, halfD]} castShadow>
            <boxGeometry args={[rack.width, 0.065, 0.055]} />
            <meshStandardMaterial color={accent} metalness={0.35} roughness={0.42} />
          </mesh>
          <mesh position={[0, 0, -halfD]} castShadow>
            <boxGeometry args={[rack.width, 0.065, 0.055]} />
            <meshStandardMaterial color={accent} metalness={0.35} roughness={0.42} />
          </mesh>
          <mesh position={[0, -0.008, 0]} receiveShadow>
            <boxGeometry args={[rack.width - 0.06, 0.024, rack.depth - 0.08]} />
            <meshStandardMaterial color={deckColor} metalness={0.3} roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Wooden Pallets */}
      {pallets.map((pos, idx) => (
        <mesh key={`pal-${idx}`} position={pos} castShadow receiveShadow>
          <boxGeometry args={[0.78, 0.06, rack.depth * 0.78]} />
          <meshStandardMaterial color="#B48A5A" roughness={0.85} />
        </mesh>
      ))}

      {/* Stacked Corrugated Cardboard Cartons with Packing Tape Strip */}
      {cartons.map((box, idx) => (
        <group key={`box-${idx}`} position={box.pos}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={box.size} />
            <meshStandardMaterial color={box.color} roughness={0.82} />
          </mesh>
          <mesh position={[0, box.size[1] / 2 + 0.003, 0]}>
            <boxGeometry args={[box.size[0] * 0.98, 0.006, 0.055]} />
            <meshStandardMaterial color="#E7DCCB" roughness={0.6} />
          </mesh>
        </group>
      ))}

      {/* Optional Floating DOM Label (zero network font fetch) */}
      {showLabels && (
        <Html position={[0, rack.height + 0.42, 0]} center distanceFactor={16}>
          <div
            style={{
              padding: '2px 8px',
              borderRadius: 999,
              // White text on these two fills passes WCAG AA for small text (5.5:1 and 6.3:1).
              background: isRecommended
                ? '#047857'
                : isSelected
                  ? '#4F46E5'
                  : isDark
                    ? 'rgba(15,23,42,0.88)'
                    : 'rgba(255,255,255,0.94)',
              color: isRecommended || isSelected ? '#FFFFFF' : isDark ? '#F8FAFC' : '#0F172A',
              border: `1.5px solid ${accent}`,
              boxShadow: '0 4px 12px rgba(15,23,42,0.14)',
              fontFamily: 'JetBrains Mono, monospace',
              fontSize: 10.5,
              fontWeight: 700,
              whiteSpace: 'nowrap',
              pointerEvents: 'none',
            }}
          >
            {rack.id} · {Math.round(rack.volumeUtilizationPct)}%
          </div>
        </Html>
      )}
    </group>
  );
}
