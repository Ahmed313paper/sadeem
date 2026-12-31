import React from 'react';
import { LangCode } from '../types/sadeem';

export const BRAND_ASSETS = {
  icon: '/assets/aistudio/WhatsApp_Image_2026-12-31_at_9.26.59_PM_ebd1c46f.jpeg',
  wordmarkAr: '/assets/aistudio/WhatsApp_Image_2026-12-31_at_9.26.59_PM__2__2d04d87a.jpeg',
  wordmarkEn: '/assets/aistudio/WhatsApp_Image_2026-12-31_at_9.26.59_PM__1__c076f07b.jpeg',
} as const;

export const MirvaLeafIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <g className="svg-transform-group">
      <path
        d="M12 21V11M12 11C12 6.8 15.2 3.8 19.5 3.5C19.2 7.8 16.2 11 12 11ZM12 13C12 9.4 9.2 6.8 5.5 6.5C5.8 10.2 8.4 13 12 13Z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  </svg>
);

export const SadeemIconMark: React.FC<{ size?: number; className?: string }> = ({
  size = 32,
  className = '',
}) => (
  <div
    className={`relative overflow-hidden rounded-lg border border-black/15 bg-white shrink-0 ${className}`}
    style={{ width: size, height: size }}
  >
    <img
      src={BRAND_ASSETS.icon}
      alt="SADEEM icon"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className="h-full w-full object-contain p-0.5"
    />
  </div>
);

export const BlueprintReticleBackdrop: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 960 300"
    preserveAspectRatio="xMidYMid slice"
    className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    aria-hidden="true"
  >
    <g stroke="rgba(7, 26, 38, 0.14)" fill="none" strokeWidth="1">
      <circle cx="760" cy="150" r="64" />
      <circle cx="760" cy="150" r="108" />
      <circle cx="760" cy="150" r="152" />
      <circle cx="760" cy="150" r="196" />
      <line x1="540" y1="150" x2="960" y2="150" />
      <line x1="760" y1="0" x2="760" y2="300" />
      <line x1="600" y1="16" x2="920" y2="284" strokeDasharray="3 5" />
    </g>
    {/* Subtle Pixel Dissolve accents */}
    <g fill="rgba(7, 26, 38, 0.18)">
      <rect x="24" y="236" width="10" height="10" />
      <rect x="38" y="250" width="10" height="10" />
      <rect x="18" y="264" width="8" height="8" />
      <rect x="52" y="236" width="8" height="8" />
      <rect x="912" y="24" width="10" height="10" />
      <rect x="928" y="38" width="8" height="8" />
      <rect x="898" y="42" width="7" height="7" />
    </g>
  </svg>
);

export const MirvaFooterCard: React.FC<{ lang: LangCode }> = ({ lang }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-4 py-3 text-xs">
    <div className="flex items-center gap-2.5 text-[var(--sadeem-text)]">
      <MirvaLeafIcon className="h-4 w-4 text-[var(--sadeem-accent-text)]" />
      <span className="font-semibold" translate="no">
        MIRVA • منظومة V1.0
      </span>
      <span className="text-[var(--sadeem-muted)]" aria-hidden="true">
        ·
      </span>
      <span className="text-[var(--sadeem-muted)]">
        {lang === 'ar' ? 'ميرفا للتطبيقات المحلية' : 'MIRVA Local-First Ecosystem'}
      </span>
    </div>
    <div className="flex items-center gap-3 font-mono-tabular text-[11px] text-[var(--sadeem-muted)]">
      <span translate="no">com.mirva.sadeem</span>
      <span aria-hidden="true">·</span>
      <span translate="no">Build: prototype</span>
    </div>
  </div>
);

/**
 * Clean architectural SVG thumbnail preview for Hub Project Cards (16:9).
 */
export const ProjectPreviewGraphic: React.FC<{
  theme: 'villa' | 'atrium' | 'courtyard' | 'empty';
  name: string;
}> = ({ theme, name }) => {
  const palettes = {
    villa: { sky: '#1E2F42', wall: '#EAE4DA', wood: '#7A5236', water: '#2CB7C9', ground: '#C8BFB2' },
    courtyard: { sky: '#2B3644', wall: '#D9CBB8', wood: '#5B3D28', water: '#269BB0', ground: '#B7B0A2' },
    atrium: { sky: '#1A2430', wall: '#9EA3A8', wood: '#C5A680', water: '#4EB6F2', ground: '#64707D' },
    empty: { sky: '#141B23', wall: '#27323F', wood: '#4EB6F2', water: '#1C2530', ground: '#1C2530' },
  }[theme];

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-[var(--sadeem-base)]">
      <svg
        viewBox="0 0 320 180"
        width="320"
        height="180"
        className="h-full w-full object-cover"
        aria-label={name}
      >
        <rect width="320" height="180" fill={palettes.sky} />
        {/* Subtle blueprint sky lines */}
        <g stroke="rgba(255,255,255,0.06)" strokeWidth="1">
          <line x1="0" y1="60" x2="320" y2="60" />
          <line x1="0" y1="120" x2="320" y2="120" />
          <line x1="160" y1="0" x2="160" y2="180" />
        </g>
        {/* Ground Terrace */}
        <polygon points="0,124 320,124 320,180 0,180" fill={palettes.ground} />
        {/* Sunken Turquoise Pool */}
        <polygon points="168,134 294,134 276,166 156,166" fill={palettes.water} opacity="0.9" />
        <polygon points="168,134 294,134 290,138 164,138" fill="#84E8F5" opacity="0.45" />
        {/* Curved Courtyard Wall */}
        <path
          d="M172 124 L172 64 Q246 58 292 78 L292 124 Z"
          fill={palettes.wall}
          opacity="0.95"
        />
        {/* Main Villa Living Volume */}
        <rect x="28" y="48" width="154" height="76" fill={palettes.wall} />
        {/* Floating Roof Canopy */}
        <rect x="18" y="40" width="174" height="10" fill="#F1EEE8" />
        <rect x="18" y="38" width="174" height="3" fill="#4E3E30" />
        {/* Recessed Walnut Sliding Grid Door 3x4 */}
        <rect x="52" y="64" width="96" height="60" fill="#233748" />
        <g stroke={palettes.wood} strokeWidth="2.4">
          <rect x="52" y="64" width="96" height="60" fill="none" />
          <line x1="84" y1="64" x2="84" y2="124" />
          <line x1="116" y1="64" x2="116" y2="124" />
          <line x1="52" y1="84" x2="148" y2="84" />
          <line x1="52" y1="104" x2="148" y2="104" />
        </g>
        {/* Warm Interior Glow */}
        <rect x="54" y="66" width="92" height="56" fill="#FFD699" opacity="0.16" />
        {/* Cove LED glow line */}
        <line x1="176" y1="121" x2="286" y2="121" stroke="#FFD699" strokeWidth="2" />
      </svg>
    </div>
  );
};
