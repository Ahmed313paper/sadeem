import React, { useEffect, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  FolderCog,
  Gamepad2,
  Info,
  KeyRound,
  RefreshCw,
  Sliders,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  LangCode,
  SettingsSubPage,
  ThemeMode,
  UpdateCheckResult,
} from '../types/sadeem';
import { t } from '../i18n/translations';
import { estimateLocalStorageBytes, formatStorageSize } from '../utils/projectLogic';
import { BlueprintReticleBackdrop, MirvaFooterCard, SadeemIconMark } from './BrandMark';

interface SettingsViewProps {
  lang: LangCode;
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  activeSubPage: SettingsSubPage | null;
  onSubPageChange: (page: SettingsSubPage | null) => void;
  updateStatus: UpdateCheckResult;
  onCheckUpdates: () => void;
  onRequestClearCache: () => void;
  onNotify: (msg: string) => void;
  onCloseOverlay?: () => void;
}

const KEYBINDINGS_LIST: Array<{ keys: string; en: string; ar: string }> = [
  { keys: 'MMB Hold', en: 'Pan Viewport (Revit Style)', ar: 'تحريك الكاميرا موازياً للشاشة (Revit)' },
  { keys: 'Shift + MMB', en: 'Orbit Around Pivot', ar: 'دوران حر حول نقطة الارتكاز' },
  { keys: 'Double MMB', en: 'Zoom to Fit Entire Model', ar: 'ملاءمة المجسم بالكامل في الشاشة' },
  { keys: 'WASD / Shift', en: 'Walkthrough Move / Sprint', ar: 'التحرك والركض في وضع التجول' },
  { keys: 'Space / C', en: 'Jump / Swim Up · Crouch / Dive', ar: 'قفز/صعود · انحناء/غوص' },
  { keys: 'E', en: 'Open / Close Sliding Grid Door', ar: 'فتح / إغلاق الباب السحاب' },
  { keys: 'F / V / N', en: 'Flashlight / Fly / Cycle Lighting', ar: 'كشاف / طيران / تبديل الإضاءة' },
  { keys: 'G / R / S', en: 'Move / Rotate / Scale Selected', ar: 'تحريك / تدوير / تحجيم المحدد' },
  { keys: 'Alt + Click', en: 'Eyedropper Material & UV Sample', ar: 'قطارة لالتقاط الخامة وإعدادات UV' },
  { keys: 'P / Tab', en: 'Clean Capture / Zen Mode Dock', ar: 'التقاط نظيف / وضع التركيز' },
  { keys: 'Ctrl+Z / Ctrl+Y', en: 'Undo / Redo Override', ar: 'تراجع / إعادة عن التعديلات' },
  { keys: 'Esc', en: 'Hierarchical Back / Cancel Tool', ar: 'إغلاق متدرج / إلغاء الأداة' },
];

export const SettingsView: React.FC<SettingsViewProps> = ({
  lang,
  settings,
  onUpdateSettings,
  activeSubPage,
  onSubPageChange,
  updateStatus,
  onCheckUpdates,
  onRequestClearCache,
  onNotify,
  onCloseOverlay,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const savedScrollMap = useRef<Record<string, number>>({});
  const isRtl = lang === 'ar';

  const navigateSubPage = (next: SettingsSubPage | null) => {
    const key = activeSubPage ?? 'root';
    if (scrollContainerRef.current) {
      savedScrollMap.current[key] = scrollContainerRef.current.scrollTop;
    }
    onSubPageChange(next);
  };

  useEffect(() => {
    const key = activeSubPage ?? 'root';
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = savedScrollMap.current[key] ?? 0;
    }
  }, [activeSubPage]);

  const storageBytes = estimateLocalStorageBytes();
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;
  const ForwardIcon = isRtl ? ChevronLeft : ChevronRight;

  const subPages: Array<{
    id: SettingsSubPage;
    title: string;
    descAr: string;
    descEn: string;
    icon: React.ComponentType<{ className?: string }>;
    badgeDot?: boolean;
  }> = [
    {
      id: 'performance',
      title: t(lang, 'subPerf'),
      descAr: 'جودة العرض، SSAO، دقة الظلال، سقف الإطارات، مقياس الرندر (4GB VRAM)',
      descEn: 'Quality presets, SSAO, Glow, FXAA, shadow map size, FPS cap & render scale',
      icon: Cpu,
    },
    {
      id: 'navigation',
      title: t(lang, 'subNav'),
      descAr: 'وضع التنقل الافتراضي، حساسية الفأرة، ارتفاع العين وجدول الاختصارات',
      descEn: 'Revit vs Walkthrough default, sensitivity, invert Y, eye height & bindings',
      icon: Gamepad2,
    },
    {
      id: 'paths',
      title: t(lang, 'subPaths'),
      descAr: 'مجلد المكتبة الخارجي، مجلد اللقطات، الحفظ التلقائي، والذاكرة المؤقتة',
      descEn: 'External library folder, screenshots path, auto-save & local cache',
      icon: FolderCog,
    },
    {
      id: 'audio',
      title: t(lang, 'subAudio'),
      descAr: 'مستويات الصوت المستقلة للخطوات والأجواء والمسبح والأبواب والواجهة',
      descEn: 'Footsteps, ambient muffling, 3D pool water, sliding doors & UI clicks',
      icon: Volume2,
    },
    {
      id: 'interface',
      title: t(lang, 'subInterface'),
      descAr: 'اللغة العربية/الإنجليزية، مظهر OLED/داكن/فاتح، الوحدات ومفتاح Gemini BYOK',
      descEn: 'Language, OLED/Dark/Light theme, m/cm units, UI scale & optional BYOK key',
      icon: Sliders,
    },
    {
      id: 'updates',
      title: t(lang, 'subUpdates'),
      descAr: 'فحص إصدارات Ahmed313paper/project بمرشّح sadeem-vX.Y.Z',
      descEn: 'Public releases on Ahmed313paper/project filtered by sadeem-vX.Y.Z',
      icon: RefreshCw,
      badgeDot: updateStatus.status === 'update_available',
    },
    {
      id: 'about',
      title: t(lang, 'subAbout'),
      descAr: 'معرف الحزمة com.mirva.sadeem، تراخيص CC0 وGodot 4.8، ومنظومة ميرفا',
      descEn: 'Package ID com.mirva.sadeem, CC0 & Godot 4.8 credits, MIRVA ecosystem',
      icon: Info,
    },
  ];

  const ToggleRow: React.FC<{
    label: string;
    checked: boolean;
    onChange: (next: boolean) => void;
    hint?: string;
  }> = ({ label, checked, onChange, hint }) => (
    <div className="flex items-center justify-between gap-4 py-2.5 border-b border-[var(--sadeem-border)] last:border-b-0">
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[var(--sadeem-text)]">{label}</div>
        {hint && <div className="text-[11px] text-[var(--sadeem-muted)]">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
          checked
            ? 'border-[#35A0E0] bg-[#4EB6F2]'
            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full mirva-motion ${
            checked
              ? isRtl
                ? '-translate-x-5 bg-[#071A26]'
                : 'translate-x-5 bg-[#071A26]'
              : isRtl
                ? '-translate-x-1 bg-[var(--sadeem-muted)]'
                : 'translate-x-1 bg-[var(--sadeem-muted)]'
          }`}
        />
      </button>
    </div>
  );

  return (
    <div ref={scrollContainerRef} className="h-full overflow-y-auto p-6 lg:p-8">
      <div className="mx-auto max-w-[820px] space-y-5">
        {/* MIRVA Standard Sky-Blue Header Card (#4EB6F2 + strict #071A26 dark ink) */}
        <header className="relative overflow-hidden rounded-2xl border border-[#35A0E0] bg-[#4EB6F2] p-5 text-[#071A26] blueprint-grid-bg">
          <BlueprintReticleBackdrop />
          <div className="relative z-10 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              {activeSubPage ? (
                <button
                  type="button"
                  onClick={() => navigateSubPage(null)}
                  aria-label={t(lang, 'settingsBack')}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#071A26]/25 bg-[#071A26]/10 text-[#071A26] hover:bg-[#071A26]/20"
                >
                  <BackIcon className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <SadeemIconMark size={40} />
              )}
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg font-bold text-[#071A26]">
                    {activeSubPage
                      ? subPages.find((p) => p.id === activeSubPage)?.title
                      : t(lang, 'settingsTitle')}
                  </h1>
                  <span className="font-mono-tabular text-xs font-bold text-[#071A26]/80" translate="no">
                    V1.0
                  </span>
                </div>
                <p className="text-xs font-medium text-[#071A26]/80" translate="no">
                  SADEEM · سديم — com.mirva.sadeem
                </p>
              </div>
            </div>

            {onCloseOverlay && (
              <button
                type="button"
                onClick={onCloseOverlay}
                aria-label={t(lang, 'close')}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#071A26]/25 bg-[#071A26]/10 text-[#071A26] hover:bg-[#071A26]/20"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </header>

        {/* Root Settings Menu List */}
        {!activeSubPage && (
          <div className="overflow-hidden rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] divide-y divide-[var(--sadeem-border)]">
            {subPages.map((sp) => {
              const Icon = sp.icon;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => navigateSubPage(sp.id)}
                  className="flex w-full items-center gap-3.5 px-4 py-3.5 text-start hover:bg-[var(--sadeem-elevated)]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] text-[var(--sadeem-accent-text)]">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[var(--sadeem-text)]">
                      <span>{sp.title}</span>
                      {sp.badgeDot && <span className="h-2 w-2 rounded-full bg-red-500" />}
                    </div>
                    <p className="truncate text-xs text-[var(--sadeem-muted)]">
                      {lang === 'ar' ? sp.descAr : sp.descEn}
                    </p>
                  </div>
                  <ForwardIcon className="h-4 w-4 shrink-0 text-[var(--sadeem-muted)]" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        )}

        {/* Sub-page 1: Performance & Render */}
        {activeSubPage === 'performance' && (
          <div className="space-y-4 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold">{t(lang, 'qualityPreset')}</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'performance', label: t(lang, 'qualityPerf') },
                    { id: 'balanced', label: t(lang, 'qualityBalanced') },
                    { id: 'high', label: t(lang, 'qualityHigh') },
                  ] as const
                ).map((q) => (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onUpdateSettings({ qualityPreset: q.id })}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
                      settings.qualityPreset === q.id
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)] text-[var(--sadeem-text)]'
                    }`}
                  >
                    {q.label}
                  </button>
                ))}
              </div>
            </div>

            <ToggleRow
              label="SSAO (Screen-Space Ambient Occlusion)"
              checked={settings.ssao}
              onChange={(v) => onUpdateSettings({ ssao: v })}
            />
            <ToggleRow
              label="Glow / Bloom"
              checked={settings.glow}
              onChange={(v) => onUpdateSettings({ glow: v })}
            />
            <ToggleRow
              label="FXAA Anti-Aliasing"
              checked={settings.fxaa}
              onChange={(v) => onUpdateSettings({ fxaa: v })}
            />

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-3">
              <div className="space-y-1.5">
                <div className="text-xs font-semibold">{t(lang, 'shadowMapRes')}</div>
                <div className="flex gap-1.5" dir="ltr">
                  {([1024, 2048] as const).map((res) => (
                    <button
                      key={res}
                      type="button"
                      onClick={() => onUpdateSettings({ shadowMapRes: res })}
                      className={`flex-1 rounded-md py-1.5 font-mono-tabular text-xs font-semibold border ${
                        settings.shadowMapRes === res
                          ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                          : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                      }`}
                    >
                      {res}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold">{t(lang, 'fpsCap')}</div>
                <div className="flex gap-1.5" dir="ltr">
                  {([30, 60, 0] as const).map((cap) => (
                    <button
                      key={cap}
                      type="button"
                      onClick={() => onUpdateSettings({ fpsCap: cap })}
                      className={`flex-1 rounded-md py-1.5 font-mono-tabular text-xs font-semibold border ${
                        settings.fpsCap === cap
                          ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                          : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                      }`}
                    >
                      {cap === 0 ? '∞' : cap}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold">{t(lang, 'renderScale')}</div>
                <div className="flex gap-1.5" dir="ltr">
                  {([75, 100] as const).map((sc) => (
                    <button
                      key={sc}
                      type="button"
                      onClick={() => onUpdateSettings({ renderScale: sc })}
                      className={`flex-1 rounded-md py-1.5 font-mono-tabular text-xs font-semibold border ${
                        settings.renderScale === sc
                          ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                          : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                      }`}
                    >
                      {sc}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sub-page 2: Navigation & Controls */}
        {activeSubPage === 'navigation' && (
          <div className="space-y-5 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold">{t(lang, 'defaultNavMode')}</div>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: 'revit', label: t(lang, 'navModeRevit') },
                    { id: 'walkthrough', label: t(lang, 'navModeWalk') },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onUpdateSettings({ defaultNavMode: m.id })}
                    className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
                      settings.defaultNavMode === m.id
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3" dir="ltr">
              <label className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--sadeem-muted)]">{t(lang, 'mouseSensitivity')}</span>
                  <span className="font-mono-tabular">{settings.mouseSensitivity.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  value={settings.mouseSensitivity}
                  onChange={(e) => onUpdateSettings({ mouseSensitivity: parseFloat(e.target.value) })}
                  className="sadeem-range w-full"
                />
              </label>

              <label className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--sadeem-muted)]">{t(lang, 'zoomSpeed')}</span>
                  <span className="font-mono-tabular">{settings.zoomSpeed.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  value={settings.zoomSpeed}
                  onChange={(e) => onUpdateSettings({ zoomSpeed: parseFloat(e.target.value) })}
                  className="sadeem-range w-full"
                />
              </label>

              <label className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-[var(--sadeem-muted)]">{t(lang, 'eyeHeight')}</span>
                  <span className="font-mono-tabular" translate="no">
                    {settings.eyeHeightM.toFixed(2)} m
                  </span>
                </div>
                <input
                  type="range"
                  min={1.4}
                  max={1.9}
                  step={0.02}
                  value={settings.eyeHeightM}
                  onChange={(e) => onUpdateSettings({ eyeHeightM: parseFloat(e.target.value) })}
                  className="sadeem-range w-full"
                />
              </label>
            </div>

            <ToggleRow
              label={t(lang, 'invertY')}
              checked={settings.invertY}
              onChange={(v) => onUpdateSettings({ invertY: v })}
            />

            <div className="space-y-2 pt-2">
              <h2 className="text-xs font-bold text-[var(--sadeem-text)]">
                {t(lang, 'keybindingsTitle')}
              </h2>
              <div className="overflow-hidden rounded-lg border border-[var(--sadeem-border)] divide-y divide-[var(--sadeem-border)]">
                {KEYBINDINGS_LIST.map((kb) => (
                  <div
                    key={kb.keys}
                    className="flex items-center justify-between gap-4 bg-[var(--sadeem-base)] px-3 py-2 text-xs"
                  >
                    <span className="text-[var(--sadeem-text)]">
                      {lang === 'ar' ? kb.ar : kb.en}
                    </span>
                    <kbd
                      dir="ltr"
                      translate="no"
                      className="rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-[var(--sadeem-accent-text)]"
                    >
                      {kb.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Sub-page 3: Paths & Storage */}
        {activeSubPage === 'paths' && (
          <div className="space-y-4 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5">
            <div className="space-y-1.5">
              <label htmlFor="sadeem-lib-path" className="text-xs font-semibold">
                {t(lang, 'libraryPathLabel')}
              </label>
              <input
                id="sadeem-lib-path"
                dir="ltr"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={settings.libraryPath}
                onChange={(e) => onUpdateSettings({ libraryPath: e.target.value })}
                className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2 font-mono-tabular text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="sadeem-shot-path" className="text-xs font-semibold">
                {t(lang, 'screenshotPathLabel')}
              </label>
              <input
                id="sadeem-shot-path"
                dir="ltr"
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={settings.screenshotPath}
                onChange={(e) => onUpdateSettings({ screenshotPath: e.target.value })}
                className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2 font-mono-tabular text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <div className="text-xs font-semibold">{t(lang, 'autoSaveLabel')}</div>
              <div className="flex gap-2">
                {([0, 5, 10] as const).map((min) => (
                  <button
                    key={min}
                    type="button"
                    onClick={() => onUpdateSettings({ autoSaveIntervalMin: min })}
                    className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold border ${
                      settings.autoSaveIntervalMin === min
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                    }`}
                  >
                    {min === 0 ? t(lang, 'autoSaveOff') : `${min} min`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--sadeem-border)] pt-4">
              <div>
                <div className="text-xs font-semibold">{t(lang, 'cacheUsageLabel')}</div>
                <div className="mt-0.5 font-mono-tabular text-xs text-[var(--sadeem-muted)]" dir="ltr">
                  {formatStorageSize(storageBytes)} (localStorage) · Procedural PBR Cache: Active
                </div>
              </div>
              <button
                type="button"
                onClick={onRequestClearCache}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--sadeem-danger)]/50 px-3 py-1.5 text-xs font-semibold text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-danger)]/10"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t(lang, 'clearCacheBtn')}</span>
              </button>
            </div>
          </div>
        )}

        {/* Sub-page 4: Audio */}
        {activeSubPage === 'audio' && (
          <div className="space-y-4 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5">
            <ToggleRow
              label={t(lang, 'globalMute')}
              checked={settings.audioMasterMute}
              onChange={(v) => onUpdateSettings({ audioMasterMute: v })}
            />
            {(
              [
                { key: 'volFootsteps', label: t(lang, 'volFootsteps') },
                { key: 'volAmbient', label: t(lang, 'volAmbient') },
                { key: 'volPoolWater', label: t(lang, 'volPoolWater') },
                { key: 'volDoors', label: t(lang, 'volDoors') },
                { key: 'volUiClicks', label: t(lang, 'volUiClicks') },
              ] as const
            ).map(({ key, label }) => (
              <div key={key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium">{label}</span>
                  <span className="font-mono-tabular text-[var(--sadeem-muted)]" dir="ltr">
                    {settings.audioMasterMute ? '0%' : `${settings[key]}%`}
                  </span>
                </div>
                <input
                  type="range"
                  dir="ltr"
                  min={0}
                  max={100}
                  step={1}
                  disabled={settings.audioMasterMute}
                  value={settings[key]}
                  onChange={(e) => onUpdateSettings({ [key]: parseInt(e.target.value, 10) })}
                  aria-label={label}
                  className="sadeem-range w-full disabled:opacity-40"
                />
              </div>
            ))}
          </div>
        )}

        {/* Sub-page 5: Interface & System */}
        {activeSubPage === 'interface' && (
          <div className="space-y-5 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <div className="text-xs font-semibold">{t(lang, 'languageLabel')}</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ lang: 'ar' })}
                    className={`flex-1 rounded-lg py-2 text-xs font-semibold border ${
                      settings.lang === 'ar'
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                    }`}
                  >
                    العربية (RTL)
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ lang: 'en' })}
                    className={`flex-1 rounded-lg py-2 text-xs font-semibold border ${
                      settings.lang === 'en'
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                    }`}
                    translate="no"
                  >
                    English (LTR)
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold">{t(lang, 'unitsLabel')}</div>
                <div className="flex gap-2" dir="ltr">
                  {(['m', 'cm'] as const).map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => onUpdateSettings({ units: u })}
                      className={`flex-1 rounded-lg py-2 font-mono-tabular text-xs font-semibold border ${
                        settings.units === u
                          ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                          : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                      }`}
                      translate="no"
                    >
                      {u === 'm' ? 'Meters (m)' : 'Centimeters (cm)'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold">{t(lang, 'themeLabel')}</div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'oled', label: t(lang, 'themeOled') },
                    { id: 'dark', label: t(lang, 'themeDark') },
                    { id: 'light', label: t(lang, 'themeLight') },
                  ] as Array<{ id: ThemeMode; label: string }>
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: th.id })}
                    className={`rounded-lg py-2 text-xs font-semibold border ${
                      settings.theme === th.id
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5" dir="ltr">
              <div className="flex justify-between text-xs">
                <span className="font-semibold text-[var(--sadeem-text)]">{t(lang, 'uiScaleLabel')}</span>
                <span className="font-mono-tabular text-[var(--sadeem-muted)]">{settings.uiScalePct}%</span>
              </div>
              <input
                type="range"
                min={90}
                max={125}
                step={5}
                value={settings.uiScalePct}
                onChange={(e) => onUpdateSettings({ uiScalePct: parseInt(e.target.value, 10) })}
                aria-label={t(lang, 'uiScaleLabel')}
                className="sadeem-range w-full"
              />
            </div>

            {/* Optional BYOK Gemini Key (Local-Only, Opt-In) */}
            <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-4">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="sadeem-byok-key" className="flex items-center gap-1.5 text-xs font-bold">
                  <KeyRound className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                  <span>{t(lang, 'byokTitle')}</span>
                </label>
                {settings.geminiApiKey && (
                  <span className="text-[11px] font-semibold text-[var(--sadeem-success)]">
                    {t(lang, 'byokSaved')}
                  </span>
                )}
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--sadeem-muted)]">
                {t(lang, 'byokNotice')}
              </p>
              <div className="flex gap-2">
                <input
                  id="sadeem-byok-key"
                  dir="ltr"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  value={settings.geminiApiKey}
                  onChange={(e) => onUpdateSettings({ geminiApiKey: e.target.value })}
                  placeholder={t(lang, 'byokPlaceholder')}
                  className="flex-1 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2 font-mono-tabular text-xs"
                />
                {settings.geminiApiKey && (
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateSettings({ geminiApiKey: '' });
                      onNotify(lang === 'ar' ? 'تم مسح مفتاح Gemini المحلي.' : 'Local Gemini key cleared.');
                    }}
                    className="rounded-lg border border-[var(--sadeem-border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--sadeem-elevated)]"
                  >
                    {t(lang, 'byokClear')}
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Sub-page 6: Updates (Ahmed313paper/project -> sadeem-vX.Y.Z) */}
        {activeSubPage === 'updates' && (
          <div className="space-y-4 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5 text-xs">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3">
                <div className="text-[11px] text-[var(--sadeem-muted)]">{t(lang, 'updatesCurrentVer')}</div>
                <div className="mt-1 font-mono-tabular text-sm font-bold" translate="no">
                  V1.0.0
                </div>
              </div>
              <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3">
                <div className="text-[11px] text-[var(--sadeem-muted)]">{t(lang, 'updatesRepoLabel')}</div>
                <div className="mt-1 font-mono-tabular text-xs font-semibold truncate" dir="ltr" translate="no">
                  Ahmed313paper/project
                </div>
              </div>
              <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3">
                <div className="text-[11px] text-[var(--sadeem-muted)]">{t(lang, 'updatesTagFilter')}</div>
                <div className="mt-1 font-mono-tabular text-xs font-semibold" dir="ltr" translate="no">
                  sadeem-vX.Y.Z
                </div>
              </div>
            </div>

            <ToggleRow
              label={t(lang, 'updatesAutoCheck')}
              checked={settings.autoCheckUpdates}
              onChange={(v) => onUpdateSettings({ autoCheckUpdates: v })}
            />

            <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-semibold text-[var(--sadeem-text)]">
                  {updateStatus.status === 'checking' && t(lang, 'updatesChecking')}
                  {(updateStatus.status === 'idle' || updateStatus.status === 'none_published') &&
                    t(lang, 'updatesNonePublished')}
                  {updateStatus.status === 'up_to_date' && t(lang, 'updatesUpToDate')}
                  {updateStatus.status === 'update_available' &&
                    `${t(lang, 'updatesAvailable')}: ${updateStatus.latestVersion}`}
                  {updateStatus.status === 'error' &&
                    (updateStatus.errorMessage ?? 'Unable to reach GitHub Releases.')}
                </div>

                <button
                  type="button"
                  onClick={onCheckUpdates}
                  disabled={updateStatus.status === 'checking'}
                  className="flex items-center gap-1.5 rounded-lg bg-[#4EB6F2] px-3.5 py-2 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6] disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${updateStatus.status === 'checking' ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{t(lang, 'updatesCheckNow')}</span>
                </button>
              </div>

              {updateStatus.status === 'error' && updateStatus.errorCode && (
                <div className="rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-2.5 font-mono-tabular text-[11px] text-[var(--sadeem-muted)]" dir="ltr">
                  Code: {updateStatus.errorCode} · Offline local-first mode remains fully usable.
                </div>
              )}

              {updateStatus.releaseNotes && (
                <div className="space-y-1.5 border-t border-[var(--sadeem-border)] pt-3">
                  <div className="font-semibold">{t(lang, 'updatesReleaseNotes')}</div>
                  <p className="whitespace-pre-wrap text-[var(--sadeem-muted)]">
                    {updateStatus.releaseNotes}
                  </p>
                </div>
              )}

              {updateStatus.status === 'update_available' && updateStatus.downloadUrl && (
                <a
                  href={updateStatus.downloadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#4EB6F2] px-4 py-2 text-xs font-bold text-[#071A26]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t(lang, 'updatesDownload')}</span>
                </a>
              )}
            </div>
          </div>
        )}

        {/* Sub-page 7: About */}
        {activeSubPage === 'about' && (
          <div className="space-y-4 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5 text-xs leading-relaxed">
            <div className="flex items-center gap-3">
              <SadeemIconMark size={44} />
              <div>
                <div className="text-sm font-bold" translate="no">
                  SADEEM (سديم) V1.0
                </div>
                <div className="font-mono-tabular text-[11px] text-[var(--sadeem-muted)]" translate="no">
                  com.mirva.sadeem · Build: prototype
                </div>
              </div>
            </div>
            <p className="text-[var(--sadeem-muted)]">
              {lang === 'ar'
                ? 'بيئة عرض معماري محلية وتلوين أسطح PBR غير إتلافي، مهيأة لتكون المخطط الهندسي الدقيق لنسخة Godot 4.8 (Forward+ وJolt Physics) على محطات العمل متوسطة الأداء مثل ThinkPad P51 (Quadro M2200 4GB VRAM).'
                : 'Local-first architectural 3D viewing and non-destructive per-face PBR painting studio, engineered as the exact UI/UX and schema blueprint for native Godot 4.8 (Forward+ & Jolt Physics) on 4GB VRAM workstations.'}
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 font-mono-tabular text-[11px]" dir="ltr">
              <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
                Poly Haven · CC0
              </div>
              <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
                ambientCG · CC0
              </div>
              <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
                Godot 4.8 Target · MIT
              </div>
            </div>
          </div>
        )}

        <MirvaFooterCard lang={lang} />
      </div>
    </div>
  );
};
