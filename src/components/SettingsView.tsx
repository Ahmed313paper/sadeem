import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cpu,
  Download,
  FolderCog,
  Gamepad2,
  Info,
  KeyRound,
  Keyboard,
  Laptop,
  Monitor,
  Mouse,
  RefreshCw,
  RotateCcw,
  Sliders,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  BindableActionId,
  GraphicsBackend,
  IdleThrottleSec,
  InputGlyphStyle,
  LangCode,
  PlatformOs,
  PlatformOverride,
  ResolvedThemeMode,
  SettingsSubPage,
  TextureCap,
  ThemeMode,
  UpdateCheckResult,
  VramBudgetGb,
} from '../types/sadeem';
import { t } from '../i18n/translations';
import { estimateLocalStorageBytes, formatStorageSize } from '../utils/projectLogic';
import {
  DEFAULT_INPUT_BINDINGS,
  detectInputConflict,
  swapInputBindings,
} from '../utils/phase2Logic';
import {
  detectHostPlatform,
  formatOsShortcut,
  resolveEffectivePlatform,
  validateArabicSafePath,
} from '../utils/phase3Logic';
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
  connectedGamepadName?: string | null;
  resolvedTheme?: ResolvedThemeMode;
  osPrefersDark?: boolean;
  effectivePlatform?: PlatformOs;
  onPurgeUnusedCache?: () => void;
}

const ACTION_META: Array<{ id: BindableActionId; en: string; ar: string }> = [
  { id: 'move_forward', en: 'Move Forward', ar: 'التحرك للأمام' },
  { id: 'move_back', en: 'Move Back', ar: 'التحرك للخلف' },
  { id: 'move_left', en: 'Move Left', ar: 'التحرك لليسار' },
  { id: 'move_right', en: 'Move Right', ar: 'التحرك لليمين' },
  { id: 'sprint', en: 'Sprint', ar: 'ركض سريع' },
  { id: 'jump_swim_up', en: 'Jump / Swim Up', ar: 'قفز / صعود في الماء' },
  { id: 'crouch_dive', en: 'Crouch / Dive', ar: 'انحناء / غوص' },
  { id: 'interact', en: 'Interact / Door / Hotspot', ar: 'تفاعل / فتح الباب / نقطة معلومات' },
  { id: 'toggle_fly', en: 'Toggle Walk / Drone Fly', ar: 'تبديل المشي / الطيران الحر' },
  { id: 'flashlight', en: 'Flashlight', ar: 'كشاف الإضاءة' },
  { id: 'cycle_lighting', en: 'Cycle Lighting Mood', ar: 'تبديل إضاءة المشهد' },
  { id: 'zoom_camera', en: 'Zoom Camera', ar: 'تقريب الكاميرا' },
  { id: 'measure_tool', en: 'Measure Tool (CAD Ruler)', ar: 'أداة القياس الهندسي' },
  { id: 'play_mode', en: 'Play Mode', ar: 'وضع العرض التفاعلي' },
  { id: 'clean_capture', en: 'Clean Capture (PNG)', ar: 'التقاط نظيف' },
  { id: 'pause_menu', en: 'Pause / Back Menu', ar: 'قائمة الإيقاف / رجوع' },
];

const GAMEPAD_BUTTON_NAMES: Record<number, string> = {
  0: 'A / Cross',
  1: 'B / Circle',
  2: 'X / Square',
  3: 'Y / Triangle',
  4: 'LB / L1',
  5: 'RB / R1',
  6: 'LT / L2',
  7: 'RT / R2',
  8: 'View / Share',
  9: 'Start / Options',
  10: 'L3',
  11: 'R3',
  12: 'D-Pad Up',
  13: 'D-Pad Down',
  14: 'D-Pad Left',
  15: 'D-Pad Right',
};

function formatKeyCode(e: KeyboardEvent): string {
  if (e.code === 'Space') return 'Space';
  if (e.code.startsWith('Key')) return e.code.slice(3);
  if (e.code.startsWith('Digit')) return e.code.slice(5);
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') return 'Shift';
  if (e.code === 'ControlLeft' || e.code === 'ControlRight') return 'Ctrl';
  if (e.code === 'AltLeft' || e.code === 'AltRight') return 'Alt';
  return e.code;
}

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
  connectedGamepadName,
  resolvedTheme = 'dark',
  osPrefersDark = true,
  effectivePlatform,
  onPurgeUnusedCache,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const savedScrollMap = useRef<Record<string, number>>({});
  const isRtl = lang === 'ar';
  const hostOs = detectHostPlatform();
  const activeOs = effectivePlatform ?? resolveEffectivePlatform(settings.platformOverride);

  const [inputTab, setInputTab] = useState<'keyboard' | 'mouse' | 'gamepad'>('keyboard');
  const [sampleArabicPath, setSampleArabicPath] = useState<string>(
    'E:\\sadeem\\فيلا_الروائي\\project.sadeem',
  );
  const [capturingAction, setCapturingAction] = useState<{
    device: 'keyboard' | 'gamepad';
    action: BindableActionId;
  } | null>(null);
  const [conflictPrompt, setConflictPrompt] = useState<{
    device: 'keyboard' | 'gamepad';
    targetAction: BindableActionId;
    existingAction: BindableActionId;
    newBinding: string;
  } | null>(null);

  const navigateSubPage = (next: SettingsSubPage | null) => {
    const key = activeSubPage ?? 'root';
    if (scrollContainerRef.current) {
      savedScrollMap.current[key] = scrollContainerRef.current.scrollTop;
    }
    setCapturingAction(null);
    setConflictPrompt(null);
    onSubPageChange(next);
  };

  useEffect(() => {
    const key = activeSubPage ?? 'root';
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = savedScrollMap.current[key] ?? 0;
    }
  }, [activeSubPage]);

  // Live Keyboard Capture
  useEffect(() => {
    if (!capturingAction || capturingAction.device !== 'keyboard') return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setCapturingAction(null);
        return;
      }
      const nextKey = formatKeyCode(e);
      const currentMap = settings.inputBindings.keyboard;
      const conflict = detectInputConflict(currentMap, capturingAction.action, nextKey);
      if (conflict) {
        setConflictPrompt({
          device: 'keyboard',
          targetAction: capturingAction.action,
          existingAction: conflict,
          newBinding: nextKey,
        });
        setCapturingAction(null);
        return;
      }
      onUpdateSettings({
        inputBindings: {
          ...settings.inputBindings,
          keyboard: {
            ...currentMap,
            [capturingAction.action]: nextKey,
          },
        },
      });
      setCapturingAction(null);
      onNotify(
        lang === 'ar' ? `تم تعيين المفتاح [${nextKey}] بنجاح.` : `Bound action to [${nextKey}].`,
      );
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingAction, lang, onNotify, onUpdateSettings, settings.inputBindings]);

  // Live Gamepad Button Capture
  useEffect(() => {
    if (!capturingAction || capturingAction.device !== 'gamepad') return;
    let rafId = 0;
    let cancelled = false;
    const poll = () => {
      if (cancelled) return;
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const pad of pads) {
        if (!pad) continue;
        for (let i = 0; i < pad.buttons.length; i++) {
          if (pad.buttons[i]?.pressed) {
            const label = GAMEPAD_BUTTON_NAMES[i] ?? `Button ${i}`;
            const currentMap = settings.inputBindings.gamepad.buttons;
            const conflict = detectInputConflict(currentMap, capturingAction.action, label);
            if (conflict) {
              setConflictPrompt({
                device: 'gamepad',
                targetAction: capturingAction.action,
                existingAction: conflict,
                newBinding: label,
              });
              setCapturingAction(null);
              return;
            }
            onUpdateSettings({
              inputBindings: {
                ...settings.inputBindings,
                gamepad: {
                  ...settings.inputBindings.gamepad,
                  buttons: {
                    ...currentMap,
                    [capturingAction.action]: label,
                  },
                },
              },
            });
            setCapturingAction(null);
            onNotify(
              lang === 'ar'
                ? `تم تعيين زر يد التحكم [${label}].`
                : `Bound gamepad action to [${label}].`,
            );
            return;
          }
        }
      }
      rafId = window.requestAnimationFrame(poll);
    };
    rafId = window.requestAnimationFrame(poll);
    const onEsc = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setCapturingAction(null);
    };
    window.addEventListener('keydown', onEsc, true);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onEsc, true);
    };
  }, [capturingAction, lang, onNotify, onUpdateSettings, settings.inputBindings]);

  const handleConfirmSwapConflict = () => {
    if (!conflictPrompt) return;
    if (conflictPrompt.device === 'keyboard') {
      const next = swapInputBindings(
        settings.inputBindings.keyboard,
        conflictPrompt.targetAction,
        conflictPrompt.existingAction,
      );
      onUpdateSettings({
        inputBindings: { ...settings.inputBindings, keyboard: next },
      });
    } else {
      const next = swapInputBindings(
        settings.inputBindings.gamepad.buttons,
        conflictPrompt.targetAction,
        conflictPrompt.existingAction,
      );
      onUpdateSettings({
        inputBindings: {
          ...settings.inputBindings,
          gamepad: { ...settings.inputBindings.gamepad, buttons: next },
        },
      });
    }
    setConflictPrompt(null);
    onNotify(lang === 'ar' ? 'تم تبديل الاختصارين دون تعارض.' : 'Swapped conflicting bindings.');
  };

  const handleResetSingleBinding = (device: 'keyboard' | 'gamepad', action: BindableActionId) => {
    if (device === 'keyboard') {
      onUpdateSettings({
        inputBindings: {
          ...settings.inputBindings,
          keyboard: {
            ...settings.inputBindings.keyboard,
            [action]: DEFAULT_INPUT_BINDINGS.keyboard[action],
          },
        },
      });
    } else {
      onUpdateSettings({
        inputBindings: {
          ...settings.inputBindings,
          gamepad: {
            ...settings.inputBindings.gamepad,
            buttons: {
              ...settings.inputBindings.gamepad.buttons,
              [action]: DEFAULT_INPUT_BINDINGS.gamepad.buttons[action],
            },
          },
        },
      });
    }
  };

  const handleResetAllBindings = () => {
    onUpdateSettings({
      inputBindings: {
        ...DEFAULT_INPUT_BINDINGS,
        keyboard: { ...DEFAULT_INPUT_BINDINGS.keyboard },
        mouse: { ...DEFAULT_INPUT_BINDINGS.mouse },
        gamepad: {
          ...DEFAULT_INPUT_BINDINGS.gamepad,
          buttons: { ...DEFAULT_INPUT_BINDINGS.gamepad.buttons },
        },
      },
      mouseSensitivity: DEFAULT_INPUT_BINDINGS.mouse.sensitivity,
      zoomSpeed: DEFAULT_INPUT_BINDINGS.mouse.zoomSpeed,
      invertY: DEFAULT_INPUT_BINDINGS.mouse.invertY,
    });
    setConflictPrompt(null);
    setCapturingAction(null);
    onNotify(
      lang === 'ar' ? 'تمت استعادة جميع اختصارات الإدخال الافتراضية.' : 'Restored all default input bindings.',
    );
  };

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
      descAr: 'جودة العرض، SSAO، دقة الظلال، سقف الإطارات، حارس الأداء التكيفي (4GB VRAM)',
      descEn: 'Quality presets, SSAO, Glow, FXAA, shadow size, FPS cap & Adaptive FPS Guard',
      icon: Cpu,
    },
    {
      id: 'navigation',
      title: t(lang, 'subNav'),
      descAr: 'تخصيص أزرار لوحة المفاتيح والفأرة ويد التحكم (Xbox/PS)، ارتفاع العين، ومنطقة الخمول',
      descEn: 'Keyboard / Mouse / Gamepad remapping, conflict swap, deadzone & eye height',
      icon: Gamepad2,
    },
    {
      id: 'paths',
      title: t(lang, 'subPaths'),
      descAr: 'مجلد المكتبة الخارجي، مجلد اللقطات، الحفظ التلقائي (2/5/10 د)، والذاكرة المؤقتة',
      descEn: 'External library folder, screenshots path, auto-save (2/5/10m) & local cache',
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

        {/* Sub-page 1: Performance & Render (+ Adaptive FPS Guard — Feature 29) */}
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

            {/* Feature 29: Adaptive Performance Scaling (Quadro M2200 FPS Guard) */}
            <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3.5 space-y-2.5">
              <ToggleRow
                label={
                  lang === 'ar'
                    ? 'حارس الأداء التكيفي (Adaptive FPS Guard — Quadro M2200)'
                    : 'Adaptive FPS Guard (Quadro M2200 4GB VRAM)'
                }
                hint={
                  lang === 'ar'
                    ? 'يقلّص المطر ثم التوهج ثم الظلال ثم مقياس 75% تلقائياً عند هبوط الإطارات تحت الهدف.'
                    : 'Auto-throttles rain, glow, shadow resolution, then 75% scale if FPS drops below floor.'
                }
                checked={settings.adaptiveFpsGuard}
                onChange={(v) => onUpdateSettings({ adaptiveFpsGuard: v })}
              />
              {settings.adaptiveFpsGuard && (
                <div className="flex items-center justify-between gap-3 pt-1">
                  <span className="text-xs font-semibold text-[var(--sadeem-muted)]">
                    {lang === 'ar' ? 'حد الإطارات المستهدف' : 'Target FPS Floor'}
                  </span>
                  <div className="flex gap-1.5" dir="ltr">
                    {([24, 30, 45] as const).map((fps) => (
                      <button
                        key={fps}
                        type="button"
                        onClick={() => onUpdateSettings({ adaptiveFpsTarget: fps })}
                        className={`rounded-md px-3 py-1 font-mono-tabular text-xs font-semibold border ${
                          settings.adaptiveFpsTarget === fps
                            ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                        }`}
                      >
                        {fps} FPS
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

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

            {/* Phase 3: VRAM Budget, Texture Cap & Idle Eco Power Saver */}
            <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-bold">
                    {lang === 'ar'
                      ? 'إدارة ذاكرة VRAM والخامات وتوفير الطاقة'
                      : 'VRAM Budget, Texture Cap & Idle Power Saver'}
                  </div>
                  <div className="text-[11px] text-[var(--sadeem-muted)]">
                    {lang === 'ar'
                      ? 'ضبط مخصص لبطاقات 4GB VRAM وتخفيض استهلاك GPU تلقائياً عند الخمول'
                      : 'Tuned for 4GB VRAM GPUs with automatic idle GPU throttling'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onPurgeUnusedCache?.();
                    onNotify(
                      lang === 'ar'
                        ? 'تم تفريغ ذاكرة الخامات غير المستخدمة بنجاح.'
                        : 'Purged unused texture & shader cache.',
                    );
                  }}
                  className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2.5 py-1.5 text-[11px] font-semibold hover:bg-[var(--sadeem-elevated)]"
                >
                  {lang === 'ar' ? 'تفريغ الذاكرة غير المستخدمة' : 'Purge Unused Cache'}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                    {lang === 'ar' ? 'سقف VRAM' : 'VRAM Budget Cap'}
                  </div>
                  <div className="grid grid-cols-5 gap-1" dir="ltr">
                    {([0, 2, 3, 4, 6] as VramBudgetGb[]).map((gb) => (
                      <button
                        key={gb}
                        type="button"
                        onClick={() => onUpdateSettings({ vramBudgetGb: gb })}
                        className={`rounded border py-1 font-mono-tabular text-[11px] font-semibold ${
                          settings.vramBudgetGb === gb
                            ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                        }`}
                      >
                        {gb === 0 ? 'Auto' : `${gb}G`}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                    {lang === 'ar' ? 'سقف دقة الخامات' : 'Texture Resolution Cap'}
                  </div>
                  <div className="grid grid-cols-3 gap-1" dir="ltr">
                    {(
                      [
                        { id: '1k_safe', label: '1K Safe' },
                        { id: '2k_balanced', label: '2K' },
                        { id: 'original', label: 'Orig' },
                      ] as Array<{ id: TextureCap; label: string }>
                    ).map((tc) => (
                      <button
                        key={tc.id}
                        type="button"
                        onClick={() => onUpdateSettings({ textureCap: tc.id })}
                        className={`rounded border py-1 font-mono-tabular text-[11px] font-semibold ${
                          settings.textureCap === tc.id
                            ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                        }`}
                      >
                        {tc.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                    {lang === 'ar' ? 'توفير الطاقة عند الخمول (~12 FPS)' : 'Idle Power Saver (~12 FPS)'}
                  </div>
                  <div className="grid grid-cols-4 gap-1" dir="ltr">
                    {([5, 10, 30, 0] as IdleThrottleSec[]).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onUpdateSettings({ idleThrottleSec: sec })}
                        className={`rounded border py-1 font-mono-tabular text-[11px] font-semibold ${
                          settings.idleThrottleSec === sec
                            ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                        }`}
                      >
                        {sec === 0 ? 'Off' : `${sec}s`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Phase 3: Graphics API Backend (Honest Desktop Engine Setting for Godot 4.8) */}
            <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Monitor className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                  <span className="text-xs font-bold">
                    {lang === 'ar' ? 'محرك الرسوميات (Graphics API Backend)' : 'Graphics API Backend'}
                  </span>
                </div>
                <span className="rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-0.5 font-mono-tabular text-[10px] text-[var(--sadeem-muted)]" translate="no">
                  Desktop Engine Setting (Godot 4.8)
                </span>
              </div>

              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5" dir="ltr">
                {(
                  [
                    { id: 'auto', label: 'Auto' },
                    { id: 'vulkan', label: 'Vulkan' },
                    { id: 'd3d12', label: 'D3D12' },
                    { id: 'metal', label: 'Metal' },
                    { id: 'opengl3', label: 'OpenGL 3' },
                  ] as Array<{ id: GraphicsBackend; label: string }>
                ).map((api) => (
                  <button
                    key={api.id}
                    type="button"
                    onClick={() => onUpdateSettings({ graphicsBackend: api.id })}
                    className={`rounded-md border py-1.5 font-mono-tabular text-[11px] font-semibold ${
                      settings.graphicsBackend === api.id
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                    }`}
                  >
                    {api.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1 text-[11px] text-[var(--sadeem-muted)] sm:grid-cols-3" dir="ltr">
                <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-2">
                  <div className="font-bold text-[var(--sadeem-text)]">Windows</div>
                  <div>Vulkan / D3D12 (OpenGL 3 fallback)</div>
                </div>
                <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-2">
                  <div className="font-bold text-[var(--sadeem-text)]">macOS</div>
                  <div>Metal (Apple Silicon & Intel)</div>
                </div>
                <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-2">
                  <div className="font-bold text-[var(--sadeem-text)]">Linux</div>
                  <div>Vulkan (OpenGL 3 fallback)</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Sub-page 2: Full Input Remapping Manager (Keyboard / Mouse / Gamepad — Feature 3) */}
        {activeSubPage === 'navigation' && (
          <div className="space-y-4 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5">
            {/* Glyph Style + Gamepad Connection Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3 text-xs">
              <div className="flex items-center gap-2">
                <Gamepad2 className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                <div>
                  <div className="font-semibold">
                    {connectedGamepadName
                      ? lang === 'ar'
                        ? 'يد تحكم متصلة'
                        : 'Gamepad Connected'
                      : lang === 'ar'
                        ? 'لا توجد يد تحكم متصلة حالياً (اضغط أي زر للتفعيل)'
                        : 'No Gamepad Connected (Press any controller button)'}
                  </div>
                  {connectedGamepadName && (
                    <div className="font-mono-tabular text-[11px] text-[var(--sadeem-accent-text)]" dir="ltr">
                      {connectedGamepadName}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5" dir="ltr">
                {(['auto', 'keyboard', 'xbox', 'playstation'] as InputGlyphStyle[]).map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() =>
                      onUpdateSettings({
                        inputBindings: { ...settings.inputBindings, activeGlyphs: g },
                      })
                    }
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold capitalize border ${
                      settings.inputBindings.activeGlyphs === g
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {/* Phase 3: Cross-Platform Shortcut Profile (Win / macOS / Linux) */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3 text-xs">
              <div className="flex items-center gap-2">
                <Laptop className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                <div>
                  <div className="font-semibold">
                    {lang === 'ar' ? 'ملف اختصارات نظام التشغيل' : 'OS Shortcut Profile'}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[var(--sadeem-muted)]" dir="ltr">
                    Detected: {hostOs.toUpperCase()} · Preview: {formatOsShortcut('Ctrl+K / Ctrl+Z / Alt+Drag', activeOs)}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5" dir="ltr">
                {(['auto', 'windows', 'macos', 'linux'] as PlatformOverride[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onUpdateSettings({ platformOverride: p })}
                    className={`rounded-md border px-2 py-1 text-[11px] font-semibold capitalize ${
                      settings.platformOverride === p
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                    }`}
                  >
                    {p === 'macos' ? 'macOS' : p}
                  </button>
                ))}
              </div>
            </div>

            {/* 3-Tab Switcher: Keyboard / Mouse / Gamepad */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-1 text-xs">
                {(
                  [
                    { id: 'keyboard', icon: Keyboard, ar: 'لوحة المفاتيح', en: 'Keyboard' },
                    { id: 'mouse', icon: Mouse, ar: 'الفأرة والتنقل', en: 'Mouse & Nav' },
                    { id: 'gamepad', icon: Gamepad2, ar: 'يد التحكم', en: 'Gamepad' },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setInputTab(tab.id);
                        setCapturingAction(null);
                      }}
                      className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold ${
                        inputTab === tab.id
                          ? 'bg-[#4EB6F2] text-[#071A26]'
                          : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'ar' ? tab.ar : tab.en}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleResetAllBindings}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--sadeem-elevated)]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'استعادة الافتراضي للكل' : 'Reset All Defaults'}</span>
              </button>
            </div>

            {/* Conflict Warning Banner */}
            {conflictPrompt && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-500/60 bg-amber-500/10 p-3 text-xs">
                <div className="flex items-center gap-2 text-amber-300">
                  <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'ar'
                      ? `الاختصار [${conflictPrompt.newBinding}] مستخدم بالفعل مع (${ACTION_META.find((a) => a.id === conflictPrompt.existingAction)?.ar}). هل تريد التبديل بينهما؟`
                      : `Binding [${conflictPrompt.newBinding}] is already assigned to (${ACTION_META.find((a) => a.id === conflictPrompt.existingAction)?.en}). Swap bindings?`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConflictPrompt(null)}
                    className="rounded-md border border-[var(--sadeem-border)] px-2.5 py-1 text-[11px] font-semibold"
                  >
                    {t(lang, 'cancel')}
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmSwapConflict}
                    className="rounded-md bg-[#4EB6F2] px-3 py-1 text-[11px] font-bold text-[#071A26]"
                  >
                    {lang === 'ar' ? 'تبديل الاختصارين' : 'Swap'}
                  </button>
                </div>
              </div>
            )}

            {/* Tab 1: Keyboard Remapping */}
            {inputTab === 'keyboard' && (
              <div className="overflow-hidden rounded-lg border border-[var(--sadeem-border)] divide-y divide-[var(--sadeem-border)]">
                {ACTION_META.map((act) => {
                  const isCapturing =
                    capturingAction?.device === 'keyboard' && capturingAction.action === act.id;
                  const currentKey = settings.inputBindings.keyboard[act.id];
                  const isModified = currentKey !== DEFAULT_INPUT_BINDINGS.keyboard[act.id];
                  return (
                    <div
                      key={act.id}
                      className="flex items-center justify-between gap-3 bg-[var(--sadeem-base)] px-3 py-2 text-xs"
                    >
                      <span className="text-[var(--sadeem-text)]">
                        {lang === 'ar' ? act.ar : act.en}
                      </span>
                      <div className="flex items-center gap-1.5" dir="ltr">
                        <button
                          type="button"
                          onClick={() =>
                            setCapturingAction(
                              isCapturing ? null : { device: 'keyboard', action: act.id },
                            )
                          }
                          className={`min-w-[92px] rounded-md border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold ${
                            isCapturing
                              ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                              : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-[var(--sadeem-accent-text)] hover:border-[#4EB6F2]'
                          }`}
                        >
                          {isCapturing ? 'Press key...' : currentKey}
                        </button>
                        {isModified && (
                          <button
                            type="button"
                            onClick={() => handleResetSingleBinding('keyboard', act.id)}
                            title="Reset"
                            className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
                          >
                            <RotateCcw className="h-3 w-3" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Tab 2: Mouse & Navigation Settings */}
            {inputTab === 'mouse' && (
              <div className="space-y-4">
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
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onUpdateSettings({
                          mouseSensitivity: val,
                          inputBindings: {
                            ...settings.inputBindings,
                            mouse: { ...settings.inputBindings.mouse, sensitivity: val },
                          },
                        });
                      }}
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
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        onUpdateSettings({
                          zoomSpeed: val,
                          inputBindings: {
                            ...settings.inputBindings,
                            mouse: { ...settings.inputBindings.mouse, zoomSpeed: val },
                          },
                        });
                      }}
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
                      min={1.05}
                      max={1.9}
                      step={0.05}
                      value={settings.eyeHeightM}
                      onChange={(e) => onUpdateSettings({ eyeHeightM: parseFloat(e.target.value) })}
                      className="sadeem-range w-full"
                    />
                  </label>
                </div>

                {/* Eye-Height Accessibility Presets (Feature 26) */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold">
                    {lang === 'ar' ? 'قوالب ارتفاع العين (إتاحة الوصول)' : 'Eye-Height Accessibility Presets'}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { h: 1.65, ar: 'واقف (1.65m)', en: 'Standing (1.65m)' },
                      { h: 1.15, ar: 'جالس (1.15m)', en: 'Seated (1.15m)' },
                      { h: 1.2, ar: 'كرسي متحرك (1.20m)', en: 'Wheelchair (1.20m)' },
                    ].map((p) => (
                      <button
                        key={p.h}
                        type="button"
                        onClick={() => onUpdateSettings({ eyeHeightM: p.h })}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                          Math.abs(settings.eyeHeightM - p.h) < 0.03
                            ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                        }`}
                      >
                        {lang === 'ar' ? p.ar : p.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3" dir="ltr">
                  <div className="space-y-1 text-xs">
                    <span className="font-semibold text-[var(--sadeem-muted)]">Pan Button</span>
                    <div className="flex gap-1.5">
                      {(['MMB', 'RMB'] as const).map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              inputBindings: {
                                ...settings.inputBindings,
                                mouse: { ...settings.inputBindings.mouse, panButton: b },
                              },
                            })
                          }
                          className={`flex-1 rounded border py-1.5 font-mono-tabular font-semibold ${
                            settings.inputBindings.mouse.panButton === b
                              ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                              : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1 text-xs">
                    <span className="font-semibold text-[var(--sadeem-muted)]">Orbit Modifier</span>
                    <div className="flex gap-1.5">
                      {(['Shift+MMB', 'Alt+LMB'] as const).map((b) => (
                        <button
                          key={b}
                          type="button"
                          onClick={() =>
                            onUpdateSettings({
                              inputBindings: {
                                ...settings.inputBindings,
                                mouse: { ...settings.inputBindings.mouse, orbitModifier: b },
                              },
                            })
                          }
                          className={`flex-1 rounded border py-1.5 font-mono-tabular font-semibold ${
                            settings.inputBindings.mouse.orbitModifier === b
                              ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                              : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                          }`}
                        >
                          {b}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <ToggleRow
                  label={t(lang, 'invertY')}
                  checked={settings.invertY}
                  onChange={(v) =>
                    onUpdateSettings({
                      invertY: v,
                      inputBindings: {
                        ...settings.inputBindings,
                        mouse: { ...settings.inputBindings.mouse, invertY: v },
                      },
                    })
                  }
                />
                <ToggleRow
                  label={lang === 'ar' ? 'عكس المحور الأفقي (Invert X)' : 'Invert Mouse X'}
                  checked={settings.inputBindings.mouse.invertX}
                  onChange={(v) =>
                    onUpdateSettings({
                      inputBindings: {
                        ...settings.inputBindings,
                        mouse: { ...settings.inputBindings.mouse, invertX: v },
                      },
                    })
                  }
                />
                <ToggleRow
                  label={
                    lang === 'ar'
                      ? 'الدوران حول العنصر المحدد / نقطة المؤشر (Orbit Around Selection)'
                      : 'Orbit Around Selection / Cursor Point'
                  }
                  hint={
                    lang === 'ar'
                      ? 'يثبت محور الدوران تلقائياً على العنصر المحدد كما في Blender.'
                      : 'Locks orbit pivot cleanly onto the active selection like Blender.'
                  }
                  checked={settings.orbitAroundSelection}
                  onChange={(v) => onUpdateSettings({ orbitAroundSelection: v })}
                />
                <ToggleRow
                  label={
                    lang === 'ar'
                      ? 'دعم لوحة اللمس (Trackpad Pan & Pinch-to-Zoom)'
                      : 'Trackpad Two-Finger Pan & Pinch-to-Zoom'
                  }
                  hint={
                    lang === 'ar'
                      ? 'لأجهزة macOS وأجهزة اللابتوب بدون زر فأرة أوسط.'
                      : 'Enables smooth trackpad panning and pinch zooming for macOS & laptops.'
                  }
                  checked={settings.trackpadMode}
                  onChange={(v) => onUpdateSettings({ trackpadMode: v })}
                />
              </div>
            )}

            {/* Tab 3: Gamepad Calibration & Remapping */}
            {inputTab === 'gamepad' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3" dir="ltr">
                  <label className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--sadeem-muted)]">Stick Deadzone</span>
                      <span className="font-mono-tabular">
                        {settings.inputBindings.gamepad.deadzone.toFixed(2)}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.05}
                      max={0.35}
                      step={0.01}
                      value={settings.inputBindings.gamepad.deadzone}
                      onChange={(e) =>
                        onUpdateSettings({
                          inputBindings: {
                            ...settings.inputBindings,
                            gamepad: {
                              ...settings.inputBindings.gamepad,
                              deadzone: parseFloat(e.target.value),
                            },
                          },
                        })
                      }
                      className="sadeem-range w-full"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--sadeem-muted)]">Look Sensitivity</span>
                      <span className="font-mono-tabular">
                        {settings.inputBindings.gamepad.sensitivity.toFixed(1)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={2.5}
                      step={0.1}
                      value={settings.inputBindings.gamepad.sensitivity}
                      onChange={(e) =>
                        onUpdateSettings({
                          inputBindings: {
                            ...settings.inputBindings,
                            gamepad: {
                              ...settings.inputBindings.gamepad,
                              sensitivity: parseFloat(e.target.value),
                            },
                          },
                        })
                      }
                      className="sadeem-range w-full"
                    />
                  </label>

                  <label className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[var(--sadeem-muted)]">Look Smoothing</span>
                      <span className="font-mono-tabular">
                        {Math.round(settings.inputBindings.gamepad.lookSmoothing * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={0.85}
                      step={0.05}
                      value={settings.inputBindings.gamepad.lookSmoothing}
                      onChange={(e) =>
                        onUpdateSettings({
                          inputBindings: {
                            ...settings.inputBindings,
                            gamepad: {
                              ...settings.inputBindings.gamepad,
                              lookSmoothing: parseFloat(e.target.value),
                            },
                          },
                        })
                      }
                      className="sadeem-range w-full"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-3">
                  <ToggleRow
                    label={lang === 'ar' ? 'الاهتزاز (Haptics)' : 'Vibration / Haptics'}
                    checked={settings.inputBindings.gamepad.vibration}
                    onChange={(v) =>
                      onUpdateSettings({
                        inputBindings: {
                          ...settings.inputBindings,
                          gamepad: { ...settings.inputBindings.gamepad, vibration: v },
                        },
                      })
                    }
                  />
                  <ToggleRow
                    label={lang === 'ar' ? 'عكس محور النظر Y' : 'Invert Look Y'}
                    checked={settings.inputBindings.gamepad.invertY}
                    onChange={(v) =>
                      onUpdateSettings({
                        inputBindings: {
                          ...settings.inputBindings,
                          gamepad: { ...settings.inputBindings.gamepad, invertY: v },
                        },
                      })
                    }
                  />
                  <ToggleRow
                    label={lang === 'ar' ? 'عكس محور النظر X' : 'Invert Look X'}
                    checked={settings.inputBindings.gamepad.invertX}
                    onChange={(v) =>
                      onUpdateSettings({
                        inputBindings: {
                          ...settings.inputBindings,
                          gamepad: { ...settings.inputBindings.gamepad, invertX: v },
                        },
                      })
                    }
                  />
                </div>

                <div className="overflow-hidden rounded-lg border border-[var(--sadeem-border)] divide-y divide-[var(--sadeem-border)]">
                  {ACTION_META.map((act) => {
                    const isCapturing =
                      capturingAction?.device === 'gamepad' && capturingAction.action === act.id;
                    const currentBtn = settings.inputBindings.gamepad.buttons[act.id];
                    const isModified = currentBtn !== DEFAULT_INPUT_BINDINGS.gamepad.buttons[act.id];
                    return (
                      <div
                        key={act.id}
                        className="flex items-center justify-between gap-3 bg-[var(--sadeem-base)] px-3 py-2 text-xs"
                      >
                        <span className="text-[var(--sadeem-text)]">
                          {lang === 'ar' ? act.ar : act.en}
                        </span>
                        <div className="flex items-center gap-1.5" dir="ltr">
                          <button
                            type="button"
                            onClick={() =>
                              setCapturingAction(
                                isCapturing ? null : { device: 'gamepad', action: act.id },
                              )
                            }
                            className={`min-w-[110px] rounded-md border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold ${
                              isCapturing
                                ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                                : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-[var(--sadeem-accent-text)] hover:border-[#4EB6F2]'
                            }`}
                          >
                            {isCapturing ? 'Press button...' : currentBtn}
                          </button>
                          {isModified && (
                            <button
                              type="button"
                              onClick={() => handleResetSingleBinding('gamepad', act.id)}
                              title="Reset"
                              className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
                            >
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Sub-page 3: Paths & Storage (Auto-save 0 / 2 / 5 / 10 min) */}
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
              <div className="flex flex-wrap gap-2">
                {([0, 2, 5, 10] as const).map((min) => (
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
                  {formatStorageSize(storageBytes)} (localStorage) · Crash Recovery Snapshot: Enabled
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

            {/* Phase 3: UTF-8 Arabic Path Validator */}
            {(() => {
              const pathRes = validateArabicSafePath(sampleArabicPath);
              return (
                <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold">
                      {lang === 'ar'
                        ? 'فاحص المسارات العربية والأحرف العالمية (UTF-8 NFC)'
                        : 'Arabic / International UTF-8 Path Validator'}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        pathRes.valid
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-red-500/15 text-red-400'
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                      <span>{pathRes.valid ? (lang === 'ar' ? 'مسار سليم' : 'UTF-8 Valid') : 'Invalid'}</span>
                    </span>
                  </div>
                  <input
                    type="text"
                    dir="ltr"
                    autoComplete="off"
                    spellCheck={false}
                    value={sampleArabicPath}
                    onChange={(e) => setSampleArabicPath(e.target.value)}
                    className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-3 py-1.5 font-mono-tabular text-xs"
                  />
                  <div className="text-[11px] text-[var(--sadeem-muted)]">
                    {lang === 'ar' ? pathRes.noteAr : pathRes.noteEn}
                  </div>
                </div>
              );
            })()}

            {/* Phase 3: Desktop Integration & Portable Mode (Godot 4.8 Desktop Settings) */}
            <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold">
                  {lang === 'ar' ? 'تكامل سطح المكتب والوضع المحمول' : 'Desktop Integration & Portable Mode'}
                </span>
                <span className="rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-0.5 font-mono-tabular text-[10px] text-[var(--sadeem-muted)]" translate="no">
                  Desktop Engine Setting (Godot 4.8)
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 py-1 text-[11px] text-[var(--sadeem-muted)] sm:grid-cols-3" dir="ltr">
                <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-2">
                  <div className="font-bold text-[var(--sadeem-text)]">Windows</div>
                  <div>Explorer Dialogs · .sadeem Registry · Toast</div>
                </div>
                <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-2">
                  <div className="font-bold text-[var(--sadeem-text)]">macOS</div>
                  <div>Finder Sheet · UTI Association · Cmd+K</div>
                </div>
                <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-2">
                  <div className="font-bold text-[var(--sadeem-text)]">Linux</div>
                  <div>XDG Portal · MIME Association · Vulkan</div>
                </div>
              </div>

              <ToggleRow
                label={lang === 'ar' ? 'مربعات حوار الملفات الأصلية للنظام (Native File Dialogs)' : 'Native OS File Dialogs'}
                hint={lang === 'ar' ? 'يستخدم Explorer / Finder / XDG Portal عند تشغيل Godot 4.8.' : 'Uses Explorer / Finder / XDG Portal in Godot 4.8.'}
                checked={settings.nativeFileDialogs}
                onChange={(v) => onUpdateSettings({ nativeFileDialogs: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'ربط ملفات .sadeem للفتح المباشر (File Association)' : '.sadeem File Association'}
                checked={settings.fileAssociationSadeem}
                onChange={(v) => onUpdateSettings({ fileAssociationSadeem: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'إشعارات النظام عند اكتمال التصدير' : 'Desktop Notifications on Export Complete'}
                checked={settings.desktopNotifications}
                onChange={(v) => onUpdateSettings({ desktopNotifications: v })}
              />
              <ToggleRow
                label={lang === 'ar' ? 'الوضع المحمول (Portable Mode — ./sadeem_data/)' : 'Portable Mode (./sadeem_data/)'}
                hint={
                  lang === 'ar'
                    ? 'يحفظ الإعدادات والمكتبة والمشاريع بجوار الملف التنفيذي للتشغيل من USB.'
                    : 'Stores config, library & snapshots alongside executable for USB workflows.'
                }
                checked={settings.portableMode}
                onChange={(v) => onUpdateSettings({ portableMode: v })}
              />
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold">{t(lang, 'themeLabel')}</div>
                {settings.theme === 'auto' && (
                  <span className="rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-0.5 font-mono-tabular text-[11px] text-[var(--sadeem-accent-text)]">
                    {lang === 'ar'
                      ? `يتبع النظام: ${osPrefersDark ? 'داكن' : 'فاتح'}`
                      : `Following OS: ${osPrefersDark ? 'Dark' : 'Light'}`}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {(
                  [
                    {
                      id: 'auto',
                      label: lang === 'ar' ? 'تلقائي (النظام)' : 'Auto (OS Sync)',
                    },
                    { id: 'dark', label: t(lang, 'themeDark') },
                    { id: 'oled', label: t(lang, 'themeOled') },
                    { id: 'light', label: t(lang, 'themeLight') },
                  ] as Array<{ id: ThemeMode; label: string }>
                ).map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => onUpdateSettings({ theme: th.id })}
                    className={`rounded-lg py-2 px-2 text-xs font-semibold border ${
                      settings.theme === th.id
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>
              <div className="text-[11px] text-[var(--sadeem-muted)]">
                {lang === 'ar'
                  ? `المظهر الفعّال حالياً: ${resolvedTheme === 'light' ? 'فاتح' : resolvedTheme === 'oled' ? 'OLED أسود' : 'داكن'}`
                  : `Active resolved theme: ${resolvedTheme.toUpperCase()}`}
              </div>
            </div>

            {/* Phase 3: Independent UI Scale (85%–150%) & Text Scale (90%–140%) + Live Bilingual Preview */}
            <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold">
                  {lang === 'ar'
                    ? 'مقياس الواجهة ومقياس الخط المستقلان (DPI & Accessibility)'
                    : 'Independent UI Scale & Text Scale (DPI & Accessibility)'}
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ uiScalePct: 100, textScalePct: 100 })}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2.5 py-1 text-[11px] font-semibold hover:bg-[var(--sadeem-elevated)]"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'إعادة ضبط (100% / 100%)' : 'Reset Scales (100% / 100%)'}</span>
                </button>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs" dir="ltr">
                  <span className="font-semibold text-[var(--sadeem-text)]">
                    {lang === 'ar' ? 'مقياس الواجهة (UI Scale)' : 'UI Scale'}
                  </span>
                  <span className="font-mono-tabular text-[var(--sadeem-accent-text)]">
                    {settings.uiScalePct}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5" dir="ltr">
                  {[85, 100, 115, 125, 150].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => onUpdateSettings({ uiScalePct: pct })}
                      className={`rounded-md border px-2.5 py-1 font-mono-tabular text-[11px] font-semibold ${
                        settings.uiScalePct === pct
                          ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                          : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
                <input
                  type="range"
                  dir="ltr"
                  min={85}
                  max={150}
                  step={5}
                  value={settings.uiScalePct}
                  onChange={(e) => onUpdateSettings({ uiScalePct: parseInt(e.target.value, 10) })}
                  aria-label="UI Scale"
                  className="sadeem-range w-full"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs" dir="ltr">
                  <span className="font-semibold text-[var(--sadeem-text)]">
                    {lang === 'ar' ? 'مقياس الخط (Text Scale)' : 'Text Scale (Independent)'}
                  </span>
                  <span className="font-mono-tabular text-[var(--sadeem-accent-text)]">
                    {settings.textScalePct}%
                  </span>
                </div>
                <input
                  type="range"
                  dir="ltr"
                  min={90}
                  max={140}
                  step={5}
                  value={settings.textScalePct}
                  onChange={(e) => onUpdateSettings({ textScalePct: parseInt(e.target.value, 10) })}
                  aria-label="Text Scale"
                  className="sadeem-range w-full"
                />
              </div>

              {/* Live Bilingual Preview Card */}
              <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[var(--sadeem-text)]">
                    {lang === 'ar'
                      ? 'معاينة حيّة · فيلا سديم المعاصرة'
                      : 'Live Preview · Contemporary SADEEM Villa'}
                  </span>
                  <span className="rounded-md bg-[#4EB6F2] px-2.5 py-1 text-[11px] font-bold text-[#071A26]">
                    {lang === 'ar' ? 'زر أساسي · تباين 7:1' : 'Primary CTA · 7:1 Ink'}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--sadeem-muted)]">
                  <span>
                    {lang === 'ar'
                      ? 'تباعد الأزرار يتبع UI Scale بينما الخط يتبع Text Scale باستقلالية تامة.'
                      : 'Button chrome follows UI Scale while typography follows Text Scale cleanly.'}
                  </span>
                  <span className="font-mono-tabular text-[var(--sadeem-accent-text)]" dir="ltr">
                    UI {settings.uiScalePct}% · TXT {settings.textScalePct}% · 24.50 m²
                  </span>
                </div>
              </div>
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
                  com.mirva.sadeem · Build: prototype · Schema 1.2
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
