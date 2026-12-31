import React, { useState } from 'react';
import { Compass, MapPin, Navigation, Volume2, X } from 'lucide-react';
import {
  ArchitecturalHotspot,
  AudioEmitterItem,
  LangCode,
  SceneLevelId,
} from '../types/sadeem';

interface MiniMap2DProps {
  lang: LangCode;
  cameraPos: [number, number, number];
  cameraYawDeg: number;
  activeLevel: SceneLevelId | 'all';
  onChangeLevel: (lvl: SceneLevelId | 'all') => void;
  audioEmitters: AudioEmitterItem[];
  hotspots: ArchitecturalHotspot[];
  onTeleport?: (worldPos: [number, number, number]) => void;
  onClose?: () => void;
  compact?: boolean;
}

/**
 * Interactive 2D top-down architectural floor plan Mini-Map (physically LTR, synced to active Level).
 * World footprint mapped: X in [-8 .. 11], Z in [-8 .. 9].
 */
export const MiniMap2D: React.FC<MiniMap2DProps> = ({
  lang,
  cameraPos,
  cameraYawDeg,
  activeLevel,
  onChangeLevel,
  audioEmitters,
  hotspots,
  onTeleport,
  onClose,
  compact = false,
}) => {
  const [clickTeleportEnabled, setClickTeleportEnabled] = useState(true);

  const minX = -8.5;
  const maxX = 11.5;
  const minZ = -8.5;
  const maxZ = 9.5;
  const vbW = 200;
  const vbH = 180;

  const toSvgX = (wx: number) => ((wx - minX) / (maxX - minX)) * vbW;
  const toSvgY = (wz: number) => ((wz - minZ) / (maxZ - minZ)) * vbH;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!clickTeleportEnabled || !onTeleport) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const nz = (e.clientY - rect.top) / rect.height;
    const wx = Number((minX + nx * (maxX - minX)).toFixed(2));
    const wz = Number((minZ + nz * (maxZ - minZ)).toFixed(2));
    onTeleport([wx, 1.65, wz]);
  };

  const px = Math.max(8, Math.min(vbW - 8, toSvgX(cameraPos[0])));
  const py = Math.max(8, Math.min(vbH - 8, toSvgY(cameraPos[2])));
  const yawRad = (cameraYawDeg * Math.PI) / 180;
  const coneLen = 28;
  const spread = 0.42;
  const fx1 = px - Math.sin(yawRad - spread) * coneLen;
  const fy1 = py - Math.cos(yawRad - spread) * coneLen;
  const fx2 = px - Math.sin(yawRad + spread) * coneLen;
  const fy2 = py - Math.cos(yawRad + spread) * coneLen;

  return (
    <div
      dir="ltr"
      className={`z-50 overflow-hidden rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]/95 shadow-xl ${
        compact ? 'w-48' : 'w-56'
      }`}
    >
      <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-2.5 py-1.5 text-[10px]">
        <div className="flex items-center gap-1.5 font-bold text-[var(--sadeem-text)]">
          <Compass className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
          <span>{lang === 'ar' ? 'خريطة الطابق' : 'Mini-Map'}</span>
        </div>
        <div className="flex items-center gap-1">
          {(['level_0', 'level_1'] as const).map((lv) => (
            <button
              key={lv}
              type="button"
              onClick={() => onChangeLevel(activeLevel === lv ? 'all' : lv)}
              className={`rounded px-1.5 py-0.5 font-mono-tabular text-[9px] font-bold ${
                activeLevel === lv
                  ? 'bg-[#4EB6F2] text-[#071A26]'
                  : 'bg-[var(--sadeem-base)] text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
              }`}
              translate="no"
            >
              {lv === 'level_0' ? 'L0' : 'L1'}
            </button>
          ))}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ar' ? 'إغلاق الخريطة' : 'Close Mini-Map'}
              className="rounded p-0.5 text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
            >
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        onClick={handleSvgClick}
        className={`block w-full bg-[#0C131A] ${clickTeleportEnabled && onTeleport ? 'cursor-crosshair' : ''}`}
        role="img"
        aria-label={lang === 'ar' ? 'مخطط الطابق التفاعلي' : 'Interactive Architectural Floor Plan'}
      >
        {/* Subtle blueprint grid */}
        <defs>
          <pattern id="mmGrid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(78,182,242,0.10)" strokeWidth="0.7" />
          </pattern>
        </defs>
        <rect width={vbW} height={vbH} fill="url(#mmGrid)" />

        {/* Limestone Courtyard Terrace */}
        <rect
          x={toSvgX(-5.8)}
          y={toSvgY(-1.8)}
          width={toSvgX(9.2) - toSvgX(-5.8)}
          height={toSvgY(7.4) - toSvgY(-1.8)}
          fill="rgba(220,214,200,0.12)"
          stroke="rgba(220,214,200,0.28)"
          strokeWidth="1"
        />

        {/* Interior Living Pavilion */}
        <rect
          x={toSvgX(-6.4)}
          y={toSvgY(-6.5)}
          width={toSvgX(2.8) - toSvgX(-6.4)}
          height={toSvgY(0.1) - toSvgY(-6.5)}
          fill="rgba(164,122,82,0.22)"
          stroke="#CBD5E1"
          strokeWidth="1.8"
        />

        {/* Sliding Walnut Grid Door Indicator */}
        <line
          x1={toSvgX(-4.35)}
          y1={toSvgY(0.1)}
          x2={toSvgX(1.2)}
          y2={toSvgY(0.1)}
          stroke="#FFD27F"
          strokeWidth="2.8"
          strokeDasharray="4 2"
        />

        {/* Sunken Turquoise Pool */}
        <rect
          x={toSvgX(1.4)}
          y={toSvgY(0.4)}
          width={toSvgX(7.2) - toSvgX(1.4)}
          height={toSvgY(5.2) - toSvgY(0.4)}
          fill="rgba(46,197,227,0.38)"
          stroke="#4EB6F2"
          strokeWidth="1.5"
        />

        {/* Curved Courtyard Wall Arc */}
        <path
          d={`M ${toSvgX(2.8)} ${toSvgY(-6.8)} A 74 74 0 0 1 ${toSvgX(9.8)} ${toSvgY(4.2)}`}
          fill="none"
          stroke="#E6EDF3"
          strokeWidth="2.2"
        />

        {/* Audio Anchors */}
        {audioEmitters.map((a) => (
          <g key={a.id}>
            <circle
              cx={toSvgX(a.position[0])}
              cy={toSvgY(a.position[2])}
              r={7}
              fill="rgba(16,185,129,0.16)"
              stroke="#10B981"
              strokeWidth="0.8"
            />
            <circle cx={toSvgX(a.position[0])} cy={toSvgY(a.position[2])} r={2.3} fill="#10B981" />
          </g>
        ))}

        {/* Architectural Hotspots */}
        {hotspots.map((h) => (
          <circle
            key={h.id}
            cx={toSvgX(h.position[0])}
            cy={toSvgY(h.position[2])}
            r={3.2}
            fill="#4EB6F2"
            stroke="#071A26"
            strokeWidth="1"
          />
        ))}

        {/* Live Camera / Player FOV Cone & Position Pin */}
        <polygon points={`${px},${py} ${fx1},${fy1} ${fx2},${fy2}`} fill="rgba(78,182,242,0.32)" />
        <circle cx={px} cy={py} r={4.2} fill="#4EB6F2" stroke="#071A26" strokeWidth="1.4" />

        {/* North indicator */}
        <text x={vbW - 14} y={14} fill="#93A2B2" fontSize="9" fontWeight="700" fontFamily="monospace">
          N
        </text>
      </svg>

      <div className="flex items-center justify-between border-t border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 text-[10px]">
        <div className="flex items-center gap-2 text-[var(--sadeem-muted)]">
          <span className="flex items-center gap-0.5">
            <MapPin className="h-2.5 w-2.5 text-[#4EB6F2]" aria-hidden="true" />
            <span>{hotspots.length}</span>
          </span>
          <span className="flex items-center gap-0.5">
            <Volume2 className="h-2.5 w-2.5 text-emerald-400" aria-hidden="true" />
            <span>{audioEmitters.length}</span>
          </span>
        </div>
        {onTeleport && (
          <button
            type="button"
            onClick={() => setClickTeleportEnabled((v) => !v)}
            className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-[9px] font-semibold ${
              clickTeleportEnabled
                ? 'bg-[#4EB6F2]/20 text-[var(--sadeem-accent-text)]'
                : 'text-[var(--sadeem-muted)]'
            }`}
          >
            <Navigation className="h-2.5 w-2.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'انتقال بالنقر' : 'Teleport'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
