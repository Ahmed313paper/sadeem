import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  FileCode2,
  FolderPlus,
  Grid3X3,
  Layers,
  Lightbulb,
  MapPin,
  Package,
  Palette,
  Search,
  ShieldAlert,
  Sparkles,
  Sun,
  Volume2,
  X,
} from 'lucide-react';
import {
  AppSettings,
  CustomLightKind,
  FurnitureCatalogItem,
  LangCode,
  PlatformOs,
  PreflightIssue,
  SadeemProjectFile,
  ShadingMode,
  ShadingOptions,
  WorkspaceLayout,
  WorkspacePresetId,
} from '../types/sadeem';
import {
  buildAntigravityBundleJson,
  buildInputMapJson,
  buildSignalMapJson,
  buildThemeTokensJson,
  buildWorkspacesJson,
  formatOsShortcut,
} from '../utils/phase3Logic';

/* ============================================================================
 * 1. COMMAND PALETTE MODAL (Feature 8 — Ctrl/Cmd+K Fuzzy Search, z-110)
 * ========================================================================== */
export interface CommandPaletteAction {
  id: string;
  categoryEn: string;
  categoryAr: string;
  titleEn: string;
  titleAr: string;
  shortcut?: string;
  keywords?: string;
  run: () => void;
}

interface CommandPaletteModalProps {
  lang: LangCode;
  platformOs: PlatformOs;
  actions: CommandPaletteAction[];
  recentIds: string[];
  onRecordRecent: (id: string) => void;
  onClose: () => void;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  lang,
  platformOs,
  actions,
  recentIds,
  onRecordRecent,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      const recentSet = new Set(recentIds);
      const recents = recentIds
        .map((id) => actions.find((a) => a.id === id))
        .filter(Boolean) as CommandPaletteAction[];
      const rest = actions.filter((a) => !recentSet.has(a.id));
      return [...recents, ...rest].slice(0, 40);
    }
    return actions
      .filter((a) => {
        const hay = `${a.titleEn} ${a.titleAr} ${a.categoryEn} ${a.categoryAr} ${a.keywords ?? ''} ${a.shortcut ?? ''}`.toLowerCase();
        return q.split(/\s+/).every((tok) => hay.includes(tok));
      })
      .slice(0, 36);
  }, [actions, query, recentIds]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const executeItem = (item: CommandPaletteAction) => {
    onRecordRecent(item.id);
    onClose();
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-110 flex items-start justify-center bg-black/65 pt-16 px-4 mirva-ui-chrome"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={lang === 'ar' ? 'لوحة الأوامر السريعة' : 'Command Palette'}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--sadeem-border)] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[activeIdx]) {
                e.preventDefault();
                executeItem(filtered[activeIdx]);
              }
            }}
            placeholder={
              lang === 'ar'
                ? 'ابحث عن أداة، خامة، إضاءة، مساحة عمل، كاميرا، أو تصدير…'
                : 'Search tools, shading, workspaces, materials, cameras, preflight…'
            }
            className="w-full bg-transparent text-sm text-[var(--sadeem-text)] outline-none placeholder:text-[var(--sadeem-muted)]"
          />
          <span
            dir="ltr"
            translate="no"
            className="rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--sadeem-muted)]"
          >
            Esc
          </span>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="py-10 text-center text-xs text-[var(--sadeem-muted)]">
              {lang === 'ar' ? 'لا توجد أوامر مطابقة لبحثك.' : 'No matching commands found.'}
            </div>
          ) : (
            filtered.map((item, idx) => {
              const selected = idx === activeIdx;
              const isRecent = !query.trim() && recentIds.includes(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => executeItem(item)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-3 py-2 text-start text-xs ${
                    selected
                      ? 'bg-[#4EB6F2] text-[#071A26] font-semibold'
                      : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        selected
                          ? 'bg-[#071A26]/15 text-[#071A26]'
                          : 'bg-[var(--sadeem-base)] text-[var(--sadeem-muted)]'
                      }`}
                    >
                      {isRecent
                        ? lang === 'ar'
                          ? 'حديث'
                          : 'Recent'
                        : lang === 'ar'
                          ? item.categoryAr
                          : item.categoryEn}
                    </span>
                    <span className="truncate">{lang === 'ar' ? item.titleAr : item.titleEn}</span>
                  </div>
                  {item.shortcut && (
                    <span
                      dir="ltr"
                      translate="no"
                      className={`shrink-0 rounded border px-1.5 py-0.5 font-mono-tabular text-[10px] ${
                        selected
                          ? 'border-[#071A26]/30 bg-[#071A26]/10 text-[#071A26]'
                          : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)] text-[var(--sadeem-muted)]'
                      }`}
                    >
                      {formatOsShortcut(item.shortcut, platformOs)}
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3.5 py-1.5 text-[10px] text-[var(--sadeem-muted)]">
          <span>
            {lang === 'ar' ? '↑↓ للتنقل · Enter للتنفيذ · Esc للإغلاق' : '↑↓ Navigate · Enter Execute · Esc Close'}
          </span>
          <span dir="ltr" translate="no" className="font-mono-tabular">
            {formatOsShortcut('Ctrl+K', platformOs)} · SADEEM Command Palette
          </span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. RADIAL SHADING PIE MENU (Feature 3 — Z Key at Mouse Pointer, z-60)
 * ========================================================================== */
interface ShadingPieMenuProps {
  lang: LangCode;
  x: number;
  y: number;
  shading: ShadingOptions;
  onSelectMode: (mode: ShadingMode) => void;
  onToggleXray: () => void;
  onToggleBackface: () => void;
  onClose: () => void;
}

export const ShadingPieMenu: React.FC<ShadingPieMenuProps> = ({
  lang,
  x,
  y,
  shading,
  onSelectMode,
  onToggleXray,
  onToggleBackface,
  onClose,
}) => {
  const safeX = Math.max(150, Math.min(typeof window !== 'undefined' ? window.innerWidth - 150 : 900, x));
  const safeY = Math.max(120, Math.min(typeof window !== 'undefined' ? window.innerHeight - 130 : 500, y));

  const slices: Array<{ id: ShadingMode; labelEn: string; labelAr: string; posClass: string }> = [
    { id: 'rendered', labelEn: 'Rendered', labelAr: 'تصيير كامل', posClass: '-translate-x-1/2 -translate-y-[84px]' },
    { id: 'material_preview', labelEn: 'Material Preview', labelAr: 'معاينة الخامات', posClass: 'translate-x-[38px] -translate-y-1/2' },
    { id: 'solid', labelEn: 'Solid (Clay)', labelAr: 'مجسم رمادي', posClass: '-translate-x-1/2 translate-y-[42px]' },
    { id: 'wireframe', labelEn: 'Wireframe', labelAr: 'شبكة سلكية', posClass: '-translate-x-[156px] -translate-y-1/2' },
  ];

  return (
    <div className="fixed inset-0 z-60 mirva-ui-chrome" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }}>
      <div
        dir="ltr"
        style={{ left: safeX, top: safeY }}
        className="fixed mirva-motion"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Center Ring */}
        <div className="flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full border border-[#4EB6F2] bg-[#0F1419]/95 text-[10px] font-bold text-[#4EB6F2] shadow-xl">
          <span>Z</span>
          <span className="text-[8px] text-[#93A2B2]">SHADE</span>
        </div>

        {/* 4 Radial Shading Slices */}
        {slices.map((s) => {
          const active = shading.mode === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                onSelectMode(s.id);
                onClose();
              }}
              className={`absolute left-0 top-0 w-[118px] ${s.posClass} rounded-xl border px-2.5 py-2 text-center text-[11px] font-bold shadow-lg ${
                active
                  ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                  : 'border-[#27323F] bg-[#151C24]/95 text-[#E6EDF3] hover:border-[#4EB6F2]'
              }`}
            >
              {lang === 'ar' ? s.labelAr : s.labelEn}
            </button>
          );
        })}

        {/* Bottom Toggles: X-Ray & Backface Culling */}
        <div className="absolute left-0 top-[92px] flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-[#27323F] bg-[#0F1419]/95 p-1 shadow-xl">
          <button
            type="button"
            onClick={onToggleXray}
            className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-bold ${
              shading.xray
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[#E6EDF3] hover:bg-[#1C2530]'
            }`}
          >
            {lang === 'ar' ? 'أشعة سينية X-Ray' : 'X-Ray'}
          </button>
          <button
            type="button"
            onClick={onToggleBackface}
            className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-bold ${
              shading.backfaceCulling
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[#E6EDF3] hover:bg-[#1C2530]'
            }`}
          >
            {lang === 'ar' ? 'فحص الأوجه الخلفية' : 'Backface Culling'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. QUICK ADD MENU (Feature 3 — Shift+A at Mouse Pointer, z-60)
 * ========================================================================== */
interface QuickAddMenuProps {
  lang: LangCode;
  x: number;
  y: number;
  furnitureCatalog: FurnitureCatalogItem[];
  onAddLight: (kind: CustomLightKind) => void;
  onAddFurniture: (item: FurnitureCatalogItem) => void;
  onAddCameraHere: () => void;
  onAddAudioHere: () => void;
  onAddHotspotHere: () => void;
  onAddEmptyGroup: () => void;
  onClose: () => void;
}

export const QuickAddMenu: React.FC<QuickAddMenuProps> = ({
  lang,
  x,
  y,
  furnitureCatalog,
  onAddLight,
  onAddFurniture,
  onAddCameraHere,
  onAddAudioHere,
  onAddHotspotHere,
  onAddEmptyGroup,
  onClose,
}) => {
  const safeX = Math.max(16, Math.min(typeof window !== 'undefined' ? window.innerWidth - 280 : 900, x));
  const safeY = Math.max(52, Math.min(typeof window !== 'undefined' ? window.innerHeight - 340 : 400, y));

  return (
    <div className="fixed inset-0 z-60 mirva-ui-chrome" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }}>
      <div
        style={{ left: safeX, top: safeY }}
        className="fixed w-64 rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-2 text-xs shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1.5 flex items-center justify-between border-b border-[var(--sadeem-border)] px-1.5 pb-1.5">
          <span className="font-bold text-[var(--sadeem-accent-text)]">
            {lang === 'ar' ? 'إضافة سريعة عند المؤشر' : 'Quick Add at Cursor'}
          </span>
          <span dir="ltr" translate="no" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
            Shift+A
          </span>
        </div>

        <div className="space-y-1.5">
          <div>
            <div className="px-1.5 text-[10px] font-bold text-[var(--sadeem-muted)]">
              {lang === 'ar' ? 'الإضاءة' : 'Light'}
            </div>
            <div className="mt-1 grid grid-cols-2 gap-1">
              {(
                [
                  { id: 'spot', en: 'Spot Light', ar: 'سبوت لايت' },
                  { id: 'cove_led', en: 'Cove LED', ar: 'شريط LED' },
                  { id: 'point', en: 'Point Fill', ar: 'نقطة إضاءة' },
                  { id: 'bollard', en: 'Path Bollard', ar: 'عمود ممر' },
                ] as const
              ).map((lt) => (
                <button
                  key={lt.id}
                  type="button"
                  onClick={() => { onAddLight(lt.id); onClose(); }}
                  className="flex items-center gap-1 rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 text-[11px] hover:border-[#4EB6F2]"
                >
                  <Lightbulb className="h-3 w-3 text-[#4EB6F2]" aria-hidden="true" />
                  <span className="truncate">{lang === 'ar' ? lt.ar : lt.en}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="px-1.5 text-[10px] font-bold text-[var(--sadeem-muted)]">
              {lang === 'ar' ? 'أثاث سريع' : 'Furniture Quick Pick'}
            </div>
            <div className="mt-1 space-y-0.5">
              {furnitureCatalog.slice(0, 3).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => { onAddFurniture(f); onClose(); }}
                  className="flex w-full items-center justify-between rounded-md px-2 py-1 text-[11px] hover:bg-[var(--sadeem-elevated)]"
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Box className="h-3 w-3 text-[#4EB6F2]" aria-hidden="true" />
                    <span className="truncate">{lang === 'ar' ? f.nameAr : f.nameEn}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--sadeem-border)] pt-1.5 space-y-0.5">
            <button
              type="button"
              onClick={() => { onAddCameraHere(); onClose(); }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11px] hover:bg-[var(--sadeem-elevated)]"
            >
              <Camera className="h-3.5 w-3.5 text-[#4EB6F2]" aria-hidden="true" />
              <span>{lang === 'ar' ? 'كاميرا في الموقع الحالي' : 'Camera → Here'}</span>
            </button>
            <button
              type="button"
              onClick={() => { onAddAudioHere(); onClose(); }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11px] hover:bg-[var(--sadeem-elevated)]"
            >
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>{lang === 'ar' ? 'مرساة صوت مكاني' : 'Audio Anchor'}</span>
            </button>
            <button
              type="button"
              onClick={() => { onAddHotspotHere(); onClose(); }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11px] hover:bg-[var(--sadeem-elevated)]"
            >
              <MapPin className="h-3.5 w-3.5 text-[#4EB6F2]" aria-hidden="true" />
              <span>{lang === 'ar' ? 'نقطة معلومات معمارية' : 'Architectural Hotspot'}</span>
            </button>
            <button
              type="button"
              onClick={() => { onAddEmptyGroup(); onClose(); }}
              className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-[11px] hover:bg-[var(--sadeem-elevated)]"
            >
              <FolderPlus className="h-3.5 w-3.5 text-[var(--sadeem-muted)]" aria-hidden="true" />
              <span>{lang === 'ar' ? 'مجموعة تنظيمية فارغة' : 'Empty Group'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. PREFLIGHT HEALTH CHECK MODAL (Feature 19 — File -> Preflight Check, z-110)
 * ========================================================================== */
interface PreflightCheckModalProps {
  lang: LangCode;
  issues: PreflightIssue[];
  onRunFix: (action: NonNullable<PreflightIssue['fixAction']>) => void;
  onProceedToHandoff: () => void;
  onClose: () => void;
}

export const PreflightCheckModal: React.FC<PreflightCheckModalProps> = ({
  lang,
  issues,
  onRunFix,
  onProceedToHandoff,
  onClose,
}) => {
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const okItems = issues.filter((i) => i.severity === 'ok');

  return (
    <div className="fixed inset-0 z-110 flex items-center justify-center bg-black/70 p-4 mirva-ui-chrome" onClick={onClose}>
      <div
        className="flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold">
                {lang === 'ar' ? 'فحص الجاهزية قبل التصدير (Preflight Check)' : 'Preflight Health Check'}
              </h2>
              <p className="text-[11px] text-[var(--sadeem-muted)]">
                {lang === 'ar'
                  ? 'فحص شامل للمجسم والخامات وميزانية 4GB VRAM ومسارات UTF-8 العربية قبل النقل إلى Godot 4.8.'
                  : 'Audits GLB linkage, polycount, unmapped slots, 4GB VRAM cap, and UTF-8 paths before Godot 4.8 export.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]">
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Summary Counters */}
        <div className="grid grid-cols-3 gap-2 border-b border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-5 py-2.5 text-center text-xs">
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 py-1.5">
            <div className="font-mono-tabular text-base font-extrabold text-red-400">{errors.length}</div>
            <div className="text-[10px] text-[var(--sadeem-muted)]">{lang === 'ar' ? 'أخطاء' : 'Errors'}</div>
          </div>
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 py-1.5">
            <div className="font-mono-tabular text-base font-extrabold text-amber-400">{warnings.length}</div>
            <div className="text-[10px] text-[var(--sadeem-muted)]">{lang === 'ar' ? 'تنبيهات' : 'Warnings'}</div>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 py-1.5">
            <div className="font-mono-tabular text-base font-extrabold text-emerald-400">{okItems.length}</div>
            <div className="text-[10px] text-[var(--sadeem-muted)]">{lang === 'ar' ? 'سليم' : 'Passed'}</div>
          </div>
        </div>

        {/* Issues List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {issues.map((issue) => (
            <div
              key={issue.id}
              className={`flex items-start justify-between gap-3 rounded-xl border p-3 ${
                issue.severity === 'error'
                  ? 'border-red-500/40 bg-red-500/10'
                  : issue.severity === 'warning'
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0">
                {issue.severity === 'error' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden="true" />
                ) : issue.severity === 'warning' ? (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                )}
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[var(--sadeem-text)]">
                    {lang === 'ar' ? issue.titleAr : issue.titleEn}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--sadeem-muted)]">
                    {lang === 'ar' ? issue.detailAr : issue.detailEn}
                  </div>
                </div>
              </div>
              {issue.fixAction && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onRunFix(issue.fixAction!);
                  }}
                  className="shrink-0 rounded-lg border border-[#35A0E0] bg-[#4EB6F2] px-2.5 py-1 text-[11px] font-bold text-[#071A26] hover:bg-[#64C2F6]"
                >
                  {lang === 'ar' ? issue.fixLabelAr : issue.fixLabelEn}
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--sadeem-border)] px-5 py-3">
          <span className="text-[11px] text-[var(--sadeem-muted)]">
            {lang === 'ar' ? 'معيار التوافق: Godot 4.8 Forward+ · 4GB VRAM' : 'Target Profile: Godot 4.8 Forward+ · 4GB VRAM'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--sadeem-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--sadeem-elevated)]"
            >
              {lang === 'ar' ? 'إغلاق' : 'Close'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onProceedToHandoff();
              }}
              className="flex items-center gap-1.5 rounded-lg border border-[#35A0E0] bg-[#4EB6F2] px-3.5 py-1.5 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
            >
              <Package className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'ar' ? 'فتح حزمة تسليم Antigravity' : 'Open Antigravity Handoff Pack'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. ANTIGRAVITY HANDOFF PACK EXPORTER (Feature 20 — 5 Real Godot 4.8 JSONs)
 * ========================================================================== */
interface AntigravityHandoffModalProps {
  lang: LangCode;
  settings: AppSettings;
  activeWorkspace: WorkspacePresetId;
  workspaceLayouts: Record<WorkspacePresetId, WorkspaceLayout>;
  projectJson: SadeemProjectFile;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

type HandoffFileKey = 'theme_tokens.json' | 'signal_map.json' | 'input_map.json' | 'workspaces.json' | 'project.sadeem';

export const AntigravityHandoffModal: React.FC<AntigravityHandoffModalProps> = ({
  lang,
  settings,
  activeWorkspace,
  workspaceLayouts,
  projectJson,
  onNotify,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<HandoffFileKey>('theme_tokens.json');
  const [copied, setCopied] = useState(false);

  const filesMap = useMemo<Record<HandoffFileKey, string>>(
    () => ({
      'theme_tokens.json': JSON.stringify(buildThemeTokensJson(settings), null, 2),
      'signal_map.json': JSON.stringify(buildSignalMapJson(), null, 2),
      'input_map.json': JSON.stringify(buildInputMapJson(settings.inputBindings), null, 2),
      'workspaces.json': JSON.stringify(buildWorkspacesJson(activeWorkspace, workspaceLayouts), null, 2),
      'project.sadeem': JSON.stringify(projectJson, null, 2),
    }),
    [settings, activeWorkspace, workspaceLayouts, projectJson],
  );

  const downloadTextFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadActive = () => {
    downloadTextFile(activeTab, filesMap[activeTab]);
    onNotify(lang === 'ar' ? `تم تنزيل ${activeTab} بنجاح.` : `Downloaded ${activeTab}.`);
  };

  const handleDownloadBundle = () => {
    const bundle = buildAntigravityBundleJson({
      settings,
      activeWorkspace,
      workspaceLayouts,
      projectJson,
    });
    downloadTextFile('sadeem_antigravity_handoff_pack.json', JSON.stringify(bundle, null, 2));
    onNotify(
      lang === 'ar'
        ? 'تم تنزيل حزمة تسليم Antigravity الكاملة (5 ملفات JSON).'
        : 'Downloaded complete Antigravity Handoff Pack (5 JSON specs).',
    );
  };

  const handleCopyActive = async () => {
    try {
      await navigator.clipboard.writeText(filesMap[activeTab]);
      setCopied(true);
      onNotify(lang === 'ar' ? `تم نسخ ${activeTab}.` : `Copied ${activeTab} to clipboard.`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const tabs: Array<{ key: HandoffFileKey; label: string; descAr: string; descEn: string }> = [
    { key: 'theme_tokens.json', label: 'theme_tokens.json', descAr: 'الثيمات والألوان ومضاعفات التحجيم', descEn: 'Themes, contrast & scale tokens' },
    { key: 'signal_map.json', label: 'signal_map.json', descAr: 'ربط واجهات Control بإشارات GDScript', descEn: 'Godot 4.8 Control & GDScript signals' },
    { key: 'input_map.json', label: 'input_map.json', descAr: 'اختصارات Edit و Walk و Gamepad', descEn: 'Scoped Edit/Walk InputMap' },
    { key: 'workspaces.json', label: 'workspaces.json', descAr: 'مساحات العمل الأربع ونسب اللوحات', descEn: '4 workspace presets & split ratios' },
    { key: 'project.sadeem', label: 'project.sadeem (v1.2)', descAr: 'ملف المشروع الحي غير الإتلافي', descEn: 'Live non-destructive schema v1.2' },
  ];

  return (
    <div className="fixed inset-0 z-110 flex items-center justify-center bg-black/75 p-4 mirva-ui-chrome" onClick={onClose}>
      <div
        className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] bg-[#4EB6F2] px-5 py-3.5 text-[#071A26]">
          <div className="flex items-center gap-2.5">
            <Package className="h-5 w-5" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-extrabold">
                {lang === 'ar' ? 'مُصدّر حزمة تسليم Antigravity → Godot 4.8' : 'Antigravity Handoff Pack Exporter (Godot 4.8)'}
              </h2>
              <p className="text-[11px] font-medium opacity-85" translate="no">
                MIRVA • منظومة V1.0 · com.mirva.sadeem · schema_version 1.2
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg border border-[#071A26]/20 bg-[#071A26]/10 p-1.5 text-[#071A26] hover:bg-[#071A26]/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 5 Spec File Tabs */}
        <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-4 py-2.5">
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-start text-[11px] ${
                  active
                    ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26] font-bold'
                    : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                }`}
              >
                <div dir="ltr" translate="no" className="font-mono-tabular font-bold">
                  {tab.label}
                </div>
                <div className={`text-[10px] ${active ? 'text-[#071A26]/80' : 'text-[var(--sadeem-muted)]'}`}>
                  {lang === 'ar' ? tab.descAr : tab.descEn}
                </div>
              </button>
            );
          })}
        </div>

        {/* Live LTR JSON Viewer */}
        <div className="flex-1 overflow-auto bg-[#0B1016] p-4" dir="ltr">
          <pre className="mirva-selectable font-mono-tabular text-[11px] leading-relaxed text-[#D6E4F0]">
            {filesMap[activeTab]}
          </pre>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-5 py-3">
          <div className="flex items-center gap-2 text-[11px] text-[var(--sadeem-muted)]">
            <FileCode2 className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <span>
              {lang === 'ar'
                ? 'ملفات مواصفات حقيقية جاهزة للاستيراد مباشرة في مشروع Godot 4.8 داخل Antigravity.'
                : 'Authentic JSON specifications ready for direct import into Godot 4.8 inside Antigravity.'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyActive}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--sadeem-elevated)]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? (lang === 'ar' ? 'نُسخ' : 'Copied') : lang === 'ar' ? 'نسخ الملف الحالي' : 'Copy Current'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadActive}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--sadeem-elevated)]"
            >
              <Download className="h-3.5 w-3.5" />
              <span dir="ltr" translate="no">{activeTab}</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadBundle}
              className="flex items-center gap-1.5 rounded-lg border border-[#35A0E0] bg-[#4EB6F2] px-4 py-1.5 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{lang === 'ar' ? 'تنزيل الحزمة الكاملة (5 ملفات)' : 'Download Full Bundle (5 Specs)'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
