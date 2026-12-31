import React, { useState } from 'react';
import {
  Compass,
  DoorOpen,
  Eye,
  Gamepad2,
  HelpCircle,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sun,
  Video,
  Waves,
  X,
} from 'lucide-react';
import {
  ArchitecturalHotspot,
  AudioEmitterItem,
  InputDeviceKind,
  InputGlyphStyle,
  LangCode,
  LaunchScreenConfig,
  LightingPreset,
  SavedCameraItem,
  SceneLevelId,
  ViewportTelemetry,
} from '../types/sadeem';
import { computeContrastTextColor } from '../utils/phase2Logic';
import { BlueprintReticleBackdrop, SadeemIconMark } from './BrandMark';
import { MiniMap2D } from './MiniMap2D';

interface LaunchScreenSplashProps {
  lang: LangCode;
  config: LaunchScreenConfig;
  cameras: SavedCameraItem[];
  onStartWalkthrough: () => void;
  onStartDroneTour: () => void;
  onSelectRoomCamera: (cam: SavedCameraItem) => void;
  onOpenSettings: () => void;
  onExit: () => void;
}

/**
 * Feature 4: Customizable Branded Launch Screen (Finished Project Splash)
 */
export const LaunchScreenSplash: React.FC<LaunchScreenSplashProps> = ({
  lang,
  config,
  cameras,
  onStartWalkthrough,
  onStartDroneTour,
  onSelectRoomCamera,
  onOpenSettings,
  onExit,
}) => {
  const [roomPickerOpen, setRoomPickerOpen] = useState(false);
  const accentText = computeContrastTextColor(config.accentColor);

  return (
    <div
      className="fixed inset-0 z-110 flex items-center justify-center bg-[#070C12] text-[#E6EDF3] p-6"
      role="dialog"
      aria-modal="true"
      aria-label={config.title}
    >
      {/* Background cover image or blueprint architectural grid */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        {config.coverImageUrl ? (
          <img
            src={config.coverImageUrl}
            alt=""
            className="h-full w-full object-cover opacity-35"
          />
        ) : (
          <div className="h-full w-full blueprint-grid-bg opacity-25" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#070C12] via-[#070C12]/70 to-[#070C12]/40" />
        <BlueprintReticleBackdrop />
      </div>

      <div className="relative z-10 flex w-full max-w-2xl flex-col items-center text-center space-y-6">
        <div className="flex items-center gap-3">
          <SadeemIconMark size={48} />
          <div className="text-start">
            <div className="text-xs font-mono-tabular tracking-widest uppercase text-[#93A2B2]" translate="no">
              {config.architect || 'MIRVA ARCHITECTURAL STUDIO'}
            </div>
            <div className="text-xs font-semibold text-[#4EB6F2]" translate="no">
              SADEEM V1.0 · Godot 4.8 Presentation Preview
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight text-white md:text-5xl [text-wrap:balance]">
            {config.title}
          </h1>
          <p className="text-sm text-[#93A2B2] md:text-base">{config.subtitle}</p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {config.showWalkthroughBtn && (
            <button
              type="button"
              onClick={onStartWalkthrough}
              style={{ backgroundColor: config.accentColor, color: accentText }}
              className="flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold shadow-lg hover:opacity-95"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'ابدأ التجول التفاعلي' : 'Start Walkthrough'}</span>
            </button>
          )}
          {config.showDroneTourBtn && (
            <button
              type="button"
              onClick={onStartDroneTour}
              className="flex items-center gap-2 rounded-xl border border-[#27323F] bg-[#151C24] px-5 py-3 text-sm font-semibold text-[#E6EDF3] hover:bg-[#1C2530]"
            >
              <Video className="h-4 w-4 text-[#4EB6F2]" aria-hidden="true" />
              <span>{lang === 'ar' ? 'جولة درون سينمائية' : 'Start Drone Tour'}</span>
            </button>
          )}
          {config.showRoomSelectBtn && (
            <button
              type="button"
              onClick={() => setRoomPickerOpen((v) => !v)}
              className="flex items-center gap-2 rounded-xl border border-[#27323F] bg-[#151C24] px-4 py-3 text-sm font-semibold text-[#E6EDF3] hover:bg-[#1C2530]"
            >
              <DoorOpen className="h-4 w-4 text-[#4EB6F2]" aria-hidden="true" />
              <span>{lang === 'ar' ? 'اختر غرفة البداية' : 'Select Starting Room'}</span>
            </button>
          )}
          {config.showSettingsBtn && (
            <button
              type="button"
              onClick={onOpenSettings}
              className="flex items-center gap-2 rounded-xl border border-[#27323F] bg-[#151C24] px-4 py-3 text-sm font-semibold text-[#E6EDF3] hover:bg-[#1C2530]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'الإعدادات' : 'Settings'}</span>
            </button>
          )}
          {config.showExitBtn && (
            <button
              type="button"
              onClick={onExit}
              className="flex items-center gap-1.5 rounded-xl border border-[#27323F] px-4 py-3 text-sm font-semibold text-[#93A2B2] hover:bg-[#151C24] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>{lang === 'ar' ? 'العودة للاستوديو' : 'Exit'}</span>
            </button>
          )}
        </div>

        {roomPickerOpen && (
          <div className="grid w-full max-w-xl grid-cols-1 gap-2 rounded-xl border border-[#27323F] bg-[#151C24]/95 p-3 sm:grid-cols-2">
            {cameras.map((cam) => (
              <button
                key={cam.id}
                type="button"
                onClick={() => onSelectRoomCamera(cam)}
                className="flex items-center justify-between rounded-lg border border-[#27323F] bg-[#0F1419] px-3 py-2 text-xs font-semibold hover:border-[#4EB6F2]"
              >
                <span className="truncate">{lang === 'ar' ? cam.nameAr : cam.nameEn}</span>
                <span className="font-mono-tabular text-[10px] text-[#4EB6F2]" translate="no">
                  {cam.preset.toUpperCase()}
                </span>
              </button>
            ))}
          </div>
        )}

        <div className="pt-4 font-mono-tabular text-[11px] text-[#93A2B2]" translate="no">
          MIRVA • منظومة V1.0 · com.mirva.sadeem · Build: prototype
        </div>
      </div>
    </div>
  );
};

interface PlayModeHudProps {
  lang: LangCode;
  telemetry: ViewportTelemetry;
  lightingPreset: LightingPreset;
  gamepadName: string | null;
  activeDevice: InputDeviceKind;
  glyphStyle: InputGlyphStyle;
  pauseOpen: boolean;
  onTogglePause: () => void;
  onResetSpawn: () => void;
  walkFlyMode: boolean;
  onToggleFlyMode: () => void;
  onCycleLighting: () => void;
  onOpenInputSettings: () => void;
  onReturnToStudio: () => void;
  eyeHeightM: number;
  onSetEyeHeight: (h: number) => void;
  showMiniMap: boolean;
  onToggleMiniMap: () => void;
  activeLevel: SceneLevelId | 'all';
  onChangeLevel: (lv: SceneLevelId | 'all') => void;
  audioEmitters: AudioEmitterItem[];
  hotspots: ArchitecturalHotspot[];
  activeHotspot: ArchitecturalHotspot | null;
  onDismissHotspot: () => void;
  onTeleport: (pos: [number, number, number]) => void;
  kioskActive: boolean;
  kioskIdleSec: number;
  kioskCountdownSec: number | null;
}

export const PlayModeHud: React.FC<PlayModeHudProps> = ({
  lang,
  telemetry,
  lightingPreset,
  gamepadName,
  activeDevice,
  glyphStyle,
  pauseOpen,
  onTogglePause,
  onResetSpawn,
  walkFlyMode,
  onToggleFlyMode,
  onCycleLighting,
  onOpenInputSettings,
  onReturnToStudio,
  eyeHeightM,
  onSetEyeHeight,
  showMiniMap,
  onToggleMiniMap,
  activeLevel,
  onChangeLevel,
  audioEmitters,
  hotspots,
  activeHotspot,
  onDismissHotspot,
  onTeleport,
  kioskActive,
  kioskIdleSec,
  kioskCountdownSec,
}) => {
  const [controlsHelpOpen, setControlsHelpOpen] = useState(false);

  const effectiveDevice: InputDeviceKind =
    glyphStyle === 'auto' ? activeDevice : glyphStyle;

  const glyph = (action: 'interact' | 'fly' | 'light' | 'pause' | 'help') => {
    if (effectiveDevice === 'xbox') {
      return { interact: '[X]', fly: '[Y]', light: '[D-Pad ↑]', pause: '[Menu]', help: '[View]' }[action];
    }
    if (effectiveDevice === 'playstation') {
      return { interact: '[□]', fly: '[△]', light: '[D-Pad ↑]', pause: '[Options]', help: '[Share]' }[action];
    }
    return { interact: '[E]', fly: '[V]', light: '[N]', pause: '[Esc]', help: '[H]' }[action];
  };

  const moodLabel = {
    morning: lang === 'ar' ? 'صباح' : 'Morning',
    day: lang === 'ar' ? 'نهار' : 'Noon',
    evening: lang === 'ar' ? 'مساء ذهبي' : 'Golden Hour',
    night: lang === 'ar' ? 'ليل' : 'Night',
  }[lightingPreset];

  const zoneText =
    lang === 'ar'
      ? telemetry.zoneLabelAr ?? 'فناء فيلا الراوي'
      : telemetry.zoneLabelEn ?? 'Villa Al-Rawi Courtyard';

  return (
    <>
      {/* Top-Left Minimal Corner HUD */}
      <div className="pointer-events-none fixed start-4 top-4 z-50 flex flex-col gap-2">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[var(--sadeem-border)] bg-[#0F1419]/90 px-3.5 py-2 text-xs text-[#E6EDF3] shadow-lg">
          <span className="h-2 w-2 rounded-full bg-[#4EB6F2]" aria-hidden="true" />
          <span className="font-bold">{zoneText}</span>
          <span className="text-[#93A2B2]" aria-hidden="true">•</span>
          <span className="text-[#4EB6F2] font-semibold">{moodLabel}</span>
          <span className="text-[#93A2B2]" aria-hidden="true">•</span>
          <span dir="ltr" className="font-mono-tabular text-[11px] text-[#93A2B2]" translate="no">
            {telemetry.fps} FPS
          </span>
        </div>

        {/* Gamepad / Kiosk / Pool Buoyancy Status Pills */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          {gamepadName && (
            <div
              dir="ltr"
              className="flex items-center gap-1.5 rounded-lg border border-[#35A0E0] bg-[#4EB6F2] px-2.5 py-1 text-[11px] font-bold text-[#071A26]"
            >
              <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="max-w-[180px] truncate">{gamepadName}</span>
            </div>
          )}
          {telemetry.inPool && (
            <div className="flex items-center gap-1.5 rounded-lg border border-[#35A0E0]/60 bg-[#071A26]/90 px-2.5 py-1 text-[11px] font-semibold text-[#4EB6F2]">
              <Waves className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'ar' ? 'الطفو والسباحة نشط' : 'Pool Buoyancy Active'}</span>
            </div>
          )}
          {kioskActive && (
            <div className="flex items-center gap-1.5 rounded-lg border border-amber-400/50 bg-[#0F1419]/90 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
              <Video className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {lang === 'ar'
                  ? kioskCountdownSec !== null && kioskCountdownSec > 0
                    ? `وضع العرض التلقائي بعد ${kioskCountdownSec}ث`
                    : 'جولة العرض التلقائي (Kiosk) نشطة'
                  : kioskCountdownSec !== null && kioskCountdownSec > 0
                    ? `Auto-Kiosk Tour in ${kioskCountdownSec}s`
                    : 'Auto-Kiosk Drone Tour Active'}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Top-Right Compact Action Triggers + Eye Height Accessibility */}
      <div className="fixed end-4 top-4 z-50 flex items-center gap-1.5">
        {/* Eye Height Accessibility Presets (Feature 26) */}
        <div
          dir="ltr"
          className="hidden sm:flex items-center gap-0.5 rounded-lg border border-[var(--sadeem-border)] bg-[#0F1419]/90 p-0.5 text-[10px]"
        >
          <Eye className="mx-1.5 h-3 w-3 text-[#4EB6F2]" aria-hidden="true" />
          {[
            { h: 1.65, label: '1.65m' },
            { h: 1.2, label: '1.20m' },
            { h: 1.15, label: '1.15m' },
          ].map((opt) => (
            <button
              key={opt.h}
              type="button"
              onClick={() => onSetEyeHeight(opt.h)}
              className={`rounded px-1.5 py-1 font-mono-tabular font-semibold ${
                Math.abs(eyeHeightM - opt.h) < 0.03
                  ? 'bg-[#4EB6F2] text-[#071A26]'
                  : 'text-[#93A2B2] hover:text-white'
              }`}
              title={
                opt.h === 1.65 ? 'Standing' : opt.h === 1.2 ? 'Wheelchair' : 'Seated'
              }
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleMiniMap}
          className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
            showMiniMap
              ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
              : 'border-[var(--sadeem-border)] bg-[#0F1419]/90 text-[#E6EDF3]'
          }`}
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden md:inline">{lang === 'ar' ? 'الخريطة' : 'Map'}</span>
        </button>

        <button
          type="button"
          onClick={() => setControlsHelpOpen((v) => !v)}
          className="flex items-center gap-1 rounded-lg border border-[var(--sadeem-border)] bg-[#0F1419]/90 px-2.5 py-1.5 text-xs font-semibold text-[#E6EDF3] hover:bg-[#1C2530]"
        >
          <HelpCircle className="h-3.5 w-3.5 text-[#4EB6F2]" aria-hidden="true" />
          <span dir="ltr" className="font-mono-tabular">
            {glyph('help')}
          </span>
        </button>

        <button
          type="button"
          onClick={onTogglePause}
          className="flex items-center gap-1.5 rounded-lg bg-[#4EB6F2] px-3 py-1.5 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
        >
          <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          <span dir="ltr" className="font-mono-tabular">
            {glyph('pause')}
          </span>
        </button>
      </div>

      {/* Optional Mini-Map in Bottom-Right */}
      {showMiniMap && !pauseOpen && (
        <div className="fixed bottom-4 end-4 z-50">
          <MiniMap2D
            lang={lang}
            cameraPos={telemetry.cameraPos ?? [4.5, 1.65, 5.5]}
            cameraYawDeg={telemetry.cameraYawDeg ?? 0}
            activeLevel={activeLevel}
            onChangeLevel={onChangeLevel}
            audioEmitters={audioEmitters}
            hotspots={hotspots}
            onTeleport={onTeleport}
            onClose={onToggleMiniMap}
            compact
          />
        </div>
      )}

      {/* Architectural Hotspot Glass Card (Feature 24) */}
      {activeHotspot && !pauseOpen && (
        <div className="fixed bottom-6 start-4 z-50 w-80 rounded-2xl border border-[#35A0E0]/50 bg-[#0F1419]/95 p-4 text-[#E6EDF3] shadow-2xl">
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#4EB6F2] text-[#071A26]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-sm font-bold">
                  {lang === 'ar' ? activeHotspot.titleAr : activeHotspot.titleEn}
                </h3>
                <div dir="ltr" className="font-mono-tabular text-[11px] text-[#4EB6F2]" translate="no">
                  {activeHotspot.areaM2.toFixed(1)} m²
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissHotspot}
              aria-label={lang === 'ar' ? 'إغلاق البطاقة' : 'Close Card'}
              className="rounded p-1 text-[#93A2B2] hover:bg-[#1C2530]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[#CBD5E1]">
            {lang === 'ar' ? activeHotspot.noteAr : activeHotspot.noteEn}
          </p>
          {activeHotspot.materialTags.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {activeHotspot.materialTags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-[#27323F] bg-[#151C24] px-2 py-0.5 text-[10px] font-medium text-[#93A2B2]"
                  translate="no"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Controls Overlay ([H]) */}
      {controlsHelpOpen && !pauseOpen && (
        <div className="fixed bottom-4 start-4 z-50 w-72 rounded-xl border border-[var(--sadeem-border)] bg-[#0F1419]/95 p-3.5 text-xs text-[#E6EDF3] shadow-2xl">
          <div className="mb-2 flex items-center justify-between font-bold">
            <span>{lang === 'ar' ? 'أدوات التحكم في التجول' : 'Walkthrough Controls'}</span>
            <button
              type="button"
              onClick={() => setControlsHelpOpen(false)}
              className="text-[#93A2B2] hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between">
              <span className="text-[#93A2B2]">{lang === 'ar' ? 'التحرك / النظر' : 'Move / Look'}</span>
              <span dir="ltr" className="font-mono-tabular text-[#4EB6F2]">
                {effectiveDevice === 'keyboard' ? 'WASD / Drag' : 'LS / RS'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#93A2B2]">{lang === 'ar' ? 'تفاعل (أبواب / نقاط)' : 'Interact (Doors / Pins)'}</span>
              <span dir="ltr" className="font-mono-tabular text-[#4EB6F2]">{glyph('interact')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#93A2B2]">{lang === 'ar' ? 'طيران درون / مشي' : 'Toggle Fly Mode'}</span>
              <span dir="ltr" className="font-mono-tabular text-[#4EB6F2]">{glyph('fly')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#93A2B2]">{lang === 'ar' ? 'تبديل الإضاءة' : 'Cycle Lighting'}</span>
              <span dir="ltr" className="font-mono-tabular text-[#4EB6F2]">{glyph('light')}</span>
            </div>
            {kioskIdleSec > 0 && (
              <div className="border-t border-[#27323F] pt-1.5 text-[10px] text-amber-300">
                {lang === 'ar'
                  ? `وضع الكشك التلقائي مفعّل بعد ${kioskIdleSec} ثانية خمول.`
                  : `Auto-Kiosk activates after ${kioskIdleSec}s idle.`}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Play Mode Pause Menu ([Esc] / Start) */}
      {pauseOpen && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'ar' ? 'قائمة الإيقاف المؤقت' : 'Pause Menu'}
        >
          <div className="z-110 w-full max-w-sm rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] pb-3">
              <div className="flex items-center gap-2.5">
                <SadeemIconMark size={28} />
                <div>
                  <h2 className="text-sm font-bold">
                    {lang === 'ar' ? 'إيقاف مؤقت — وضع العرض' : 'Paused — Play Mode'}
                  </h2>
                  <p className="text-[11px] text-[var(--sadeem-muted)]">{zoneText}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={lang === 'ar' ? 'استئناف' : 'Resume'}
                className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <button
                type="button"
                onClick={onTogglePause}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#4EB6F2] py-2.5 font-bold text-[#071A26] hover:bg-[#64C2F6]"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'ar' ? 'استئناف التجول' : 'Resume'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onResetSpawn();
                  onTogglePause();
                }}
                className="flex w-full items-center gap-2 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2 font-semibold hover:bg-[var(--sadeem-elevated)]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                <span>{lang === 'ar' ? 'إعادة لنقطة البداية' : 'Reset to Spawn'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleFlyMode}
                className="flex w-full items-center justify-between rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2 font-semibold hover:bg-[var(--sadeem-elevated)]"
              >
                <span>{lang === 'ar' ? 'وضع الحركة (مشي / طيران درون)' : 'Toggle Walk / Drone Fly'}</span>
                <span className="font-mono-tabular text-[11px] text-[var(--sadeem-accent-text)]">
                  {walkFlyMode ? (lang === 'ar' ? 'طيران' : 'FLY') : lang === 'ar' ? 'مشي' : 'WALK'}
                </span>
              </button>

              <button
                type="button"
                onClick={onCycleLighting}
                className="flex w-full items-center justify-between rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2 font-semibold hover:bg-[var(--sadeem-elevated)]"
              >
                <span className="flex items-center gap-2">
                  <Sun className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'تبديل حالة الإضاءة' : 'Cycle Lighting'}</span>
                </span>
                <span className="text-[11px] text-[var(--sadeem-muted)]">{moodLabel}</span>
              </button>

              <button
                type="button"
                onClick={onOpenInputSettings}
                className="flex w-full items-center gap-2 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2 font-semibold hover:bg-[var(--sadeem-elevated)]"
              >
                <Gamepad2 className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                <span>{lang === 'ar' ? 'إعدادات يد التحكم والاختصارات' : 'Controller / Input Settings'}</span>
              </button>

              <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--sadeem-border)]">
                <button
                  type="button"
                  onClick={onReturnToStudio}
                  className="rounded-lg border border-[var(--sadeem-border)] py-2 font-semibold hover:bg-[var(--sadeem-elevated)]"
                >
                  {lang === 'ar' ? 'العودة للاستوديو' : 'Return to Studio'}
                </button>
                <button
                  type="button"
                  onClick={onReturnToStudio}
                  className="rounded-lg border border-[var(--sadeem-danger)]/50 py-2 font-semibold text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-danger)]/10"
                >
                  {lang === 'ar' ? 'إنهاء المعاينة' : 'Quit Preview'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
