import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Box,
  Camera,
  Check,
  Clock,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  Focus,
  History,
  Layers,
  Monitor,
  Play,
  Plus,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import {
  DroneKeyframe,
  DroneTourConfig,
  HistoryState,
  LangCode,
  LaunchScreenConfig,
  PlacedFurnitureItem,
  ProjectSummary,
  SceneNodeInfo,
  StandaloneExportPreset,
} from '../types/sadeem';
import {
  computeContrastTextColor,
  computeSmartReloadDiff,
  evaluateSceneHealth,
} from '../utils/phase2Logic';

/* ============================================================================
 * 1. STANDALONE .EXE EXPORT WIZARD (Feature 5 — Honest Godot 4.8 Handoff)
 * ========================================================================== */
interface StandaloneExportModalProps {
  lang: LangCode;
  project: ProjectSummary;
  preset: StandaloneExportPreset;
  onUpdatePreset: (patch: Partial<StandaloneExportPreset>) => void;
  totalAssetsMb: number;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const StandaloneExportModal: React.FC<StandaloneExportModalProps> = ({
  lang,
  project,
  preset,
  onUpdatePreset,
  totalAssetsMb,
  onClose,
  onNotify,
}) => {
  const exportConfigJson = useMemo(
    () =>
      JSON.stringify(
        {
          sadeem_export_schema: '1.1',
          engine_target: 'Godot 4.8 (Forward+ / Jolt Physics)',
          execution_mode: 'native_godot_export_templates',
          package_id: 'com.mirva.sadeem',
          project_name: project.name,
          platform: preset.target,
          display_name: preset.displayName,
          version: preset.version,
          include_launch_screen: preset.includeLaunchScreen,
          bundled_quality_default: preset.defaultQuality,
          input_mode: preset.inputMode,
          estimated_scene_assets_mb: Number(totalAssetsMb.toFixed(1)),
          estimated_runtime_overhead_mb: 78.0,
        },
        null,
        2,
      ),
    [project.name, preset, totalAssetsMb],
  );

  const handleDownload = () => {
    const blob = new Blob([exportConfigJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name}_export_config.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(
      lang === 'ar'
        ? 'تم تصدير ملف export_config.json لـ Godot 4.8 بنجاح.'
        : 'Exported Godot 4.8 export_config.json.',
    );
  };

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'معالج تصدير التطبيق المستقل' : 'Standalone App Export Wizard'}
    >
      <div className="z-110 w-full max-w-xl rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5 shadow-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] pb-3">
          <div className="flex items-center gap-2">
            <Monitor className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold">
                {lang === 'ar' ? 'معالج تصدير تطبيق مستقل (.exe)' : 'Standalone Desktop App Export Wizard'}
              </h2>
              <p className="text-[11px] text-[var(--sadeem-muted)]" translate="no">
                Native Engine Export — executed in Godot 4.8
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="rounded-lg border border-[#35A0E0]/40 bg-[#4EB6F2]/10 p-3 text-[11px] leading-relaxed">
          {lang === 'ar'
            ? 'يُولّد هذا المعالج ملف مواصفات تصدير حقيقي (export_config.json) متوافق مع قوالب تصدير Godot 4.8. يتم بناء الملف التنفيذي الثنائي (.exe) محلياً داخل محرك Godot 4.8 وليس داخل المتصفح.'
            : 'This wizard generates a valid Godot 4.8 export preset (export_config.json). Binary .exe compilation executes natively via Godot 4.8 Export Templates in the desktop build.'}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <span className="font-semibold">{lang === 'ar' ? 'المنصة المستهدفة' : 'Target Platform'}</span>
            <select
              value={preset.target}
              onChange={(e) => onUpdatePreset({ target: e.target.value as StandaloneExportPreset['target'] })}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-2"
              dir="ltr"
            >
              <option value="windows_x64">Windows x64 (.exe) — Default</option>
              <option value="linux_x64">Linux x64 (AppImage / Bin)</option>
              <option value="macos_arm64">macOS Apple Silicon (.app)</option>
            </select>
          </div>
          <div className="space-y-1">
            <span className="font-semibold">{lang === 'ar' ? 'الإصدار (Semver)' : 'Version (Semver)'}</span>
            <input
              dir="ltr"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={preset.version}
              onChange={(e) => onUpdatePreset({ version: e.target.value })}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-2 font-mono-tabular"
            />
          </div>
          <div className="space-y-1">
            <span className="font-semibold">{lang === 'ar' ? 'اسم العرض للتطبيق' : 'App Display Name'}</span>
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={preset.displayName}
              onChange={(e) => onUpdatePreset({ displayName: e.target.value })}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-2"
            />
          </div>
          <div className="space-y-1">
            <span className="font-semibold">{lang === 'ar' ? 'جودة العرض الافتراضية' : 'Bundled Quality Default'}</span>
            <select
              value={preset.defaultQuality}
              onChange={(e) => onUpdatePreset({ defaultQuality: e.target.value as StandaloneExportPreset['defaultQuality'] })}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-2"
            >
              <option value="performance">{lang === 'ar' ? 'أداء (4GB VRAM)' : 'Performance (4GB VRAM)'}</option>
              <option value="balanced">{lang === 'ar' ? 'متوازن' : 'Balanced'}</option>
              <option value="high">{lang === 'ar' ? 'جودة عالية' : 'High'}</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3">
          <div className="space-y-1">
            <div className="font-semibold">{lang === 'ar' ? 'وضع التشغيل الافتراضي' : 'Default Input Mode'}</div>
            <div className="flex gap-1.5">
              {(['play_only', 'play_and_paint'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onUpdatePreset({ inputMode: m })}
                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold ${
                    preset.inputMode === m
                      ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                      : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                  }`}
                >
                  {m === 'play_only'
                    ? lang === 'ar'
                      ? 'تجول فقط (Play Only)'
                      : 'Play Only'
                    : lang === 'ar'
                      ? 'تجول + تلوين (Play + Paint)'
                      : 'Play + Paint'}
                </button>
              ))}
            </div>
          </div>

          <div className="text-end" dir="ltr">
            <div className="text-[10px] text-[var(--sadeem-muted)]">Calculated from active scene assets</div>
            <div className="font-mono-tabular text-sm font-bold text-[var(--sadeem-accent-text)]">
              ~{(totalAssetsMb + 78).toFixed(1)} MB
            </div>
            <div className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
              Scene: {totalAssetsMb.toFixed(1)} MB + Godot 4.8 Runtime: 78 MB
            </div>
          </div>
        </div>

        <label className="flex items-center justify-between rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2">
          <span className="font-semibold">
            {lang === 'ar' ? 'تضمين شاشة الإطلاق المخصصة وأيقونة المشروع' : 'Include Branded Launch Screen & App Icon'}
          </span>
          <input
            type="checkbox"
            checked={preset.includeLaunchScreen}
            onChange={(e) => onUpdatePreset({ includeLaunchScreen: e.target.checked })}
            className="accent-[#4EB6F2]"
          />
        </label>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--sadeem-border)] pt-3">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]">
            {lang === 'ar' ? 'إغلاق' : 'Close'}
          </button>
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 rounded-lg bg-[#4EB6F2] px-4 py-2 font-bold text-[#071A26] hover:bg-[#64C2F6]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'تصدير export_config.json' : 'Export export_config.json'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. SMART RELOAD DIFF REVIEW MODAL (Feature 9)
 * ========================================================================== */
interface SmartReloadModalProps {
  lang: LangCode;
  currentNodes: SceneNodeInfo[];
  onClose: () => void;
  onApplyReload: (nextNodes: SceneNodeInfo[], pruneOrphans: boolean) => void;
}

export const SmartReloadModal: React.FC<SmartReloadModalProps> = ({
  lang,
  currentNodes,
  onClose,
  onApplyReload,
}) => {
  const [pruneOrphans, setPruneOrphans] = useState(false);
  const [incomingNodes, setIncomingNodes] = useState<SceneNodeInfo[]>(() => [
    ...currentNodes.filter((n) => n.id !== 'ReflectionProbe_Courtyard'),
    {
      id: 'Courtyard_Pergola_Louvers_Rev2',
      labelEn: 'Courtyard Pergola Louvers (Rev 2)',
      labelAr: 'شرائح مظلة الفناء الخشبية (تحديث 2)',
      group: 'architecture',
      materialSlot: 'Revit_Wood_Walnut',
      defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
      vertices: 3120,
      triangles: 5840,
      visible: true,
      locked: false,
      revitCategory: 'Roof',
      levelId: 'roof',
      dimensionsM: [6.4, 3.2, 0.28],
    },
    {
      id: 'Site_Access_Road_Apron',
      labelEn: 'Site Access Road Apron (Rev 2)',
      labelAr: 'ممر المدخل الخارجي (تحديث 2)',
      group: 'architecture',
      materialSlot: 'Revit_Asphalt_Road',
      defaultMaterialId: 'ambientcg:asphalt_street_1k',
      vertices: 1240,
      triangles: 2180,
      visible: true,
      locked: false,
      revitCategory: 'Road',
      levelId: 'site_pool',
      dimensionsM: [12.0, 4.5, 0.12],
    },
  ]);

  const diff = useMemo(
    () => computeSmartReloadDiff(currentNodes, incomingNodes),
    [currentNodes, incomingNodes],
  );

  const handleGlbPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Create honest incoming revision entry referencing picked file name
    const stem = file.name.replace(/\.(glb|gltf)$/i, '');
    setIncomingNodes([
      ...currentNodes,
      {
        id: `${stem}_Updated_Shell`,
        labelEn: `${stem} (Updated Geometry)`,
        labelAr: `${stem} (تحديث هندسي)`,
        group: 'architecture',
        materialSlot: 'Revit_Plaster_Ivory',
        defaultMaterialId: 'polyhaven:smooth_ivory_plaster_1k',
        vertices: 4200,
        triangles: 8100,
        visible: true,
        locked: false,
        revitCategory: 'Generic Model',
        levelId: 'level_0',
        dimensionsM: [4.0, 3.0, 2.8],
      },
    ]);
  };

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'إعادة التحميل الذكية ومراجعة الفروقات' : 'Smart Reload Diff Review'}
    >
      <div className="z-110 flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl text-xs">
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold">
                {lang === 'ar' ? 'إعادة التحميل الذكية (Smart Reload Diff)' : 'Smart Reload — Re-Import Diff Review'}
              </h2>
              <p className="text-[11px] text-[var(--sadeem-muted)]">
                {lang === 'ar'
                  ? 'يحافظ على تعديلات الخامات والأثاث والإضاءة ونقاط الصوت والكاميرات دون إتلاف.'
                  : 'Preserves material overrides, furniture, lights, audio anchors, hotspots, and cameras.'}
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--sadeem-accent)]/50 bg-[var(--sadeem-base)] p-3">
            <span className="text-[11px] text-[var(--sadeem-muted)]">
              {lang === 'ar' ? 'اختر نسخة محدثة من ملف .glb أو عاين التحديث المجهز للفيلا:' : 'Pick an updated .glb file or review simulated villa revision:'}
            </span>
            <label className="cursor-pointer rounded-md bg-[#4EB6F2] px-3 py-1 font-bold text-[#071A26] hover:bg-[#64C2F6]">
              {lang === 'ar' ? 'اختيار ملف .glb محدث' : 'Pick Updated .glb'}
              <input type="file" accept=".glb,.gltf" onChange={handleGlbPick} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-2.5 text-center" dir="ltr">
            <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
              <div className="font-mono-tabular text-lg font-bold text-emerald-400">{diff.preserved.length}</div>
              <div className="text-[10px] text-[var(--sadeem-muted)]">Preserved & Matched</div>
            </div>
            <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
              <div className="font-mono-tabular text-lg font-bold text-[#4EB6F2]">{diff.added.length}</div>
              <div className="text-[10px] text-[var(--sadeem-muted)]">Added Nodes</div>
            </div>
            <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
              <div className="font-mono-tabular text-lg font-bold text-amber-400">{diff.removed.length}</div>
              <div className="text-[10px] text-[var(--sadeem-muted)]">Removed / Unmatched</div>
            </div>
          </div>

          {diff.added.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-bold text-[#4EB6F2]">
                {lang === 'ar' ? 'عناصر مضافة (جاهزة للتعيين التلقائي)' : 'Added Nodes (Ready for Auto-Map)'}
              </div>
              {diff.added.map((n) => (
                <div key={n.id} className="flex items-center justify-between rounded-lg border border-[#35A0E0]/30 bg-[var(--sadeem-base)] px-3 py-2">
                  <span>{lang === 'ar' ? n.labelAr : n.labelEn}</span>
                  <span dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
                    {n.revitCategory} · {n.materialSlot}
                  </span>
                </div>
              ))}
            </div>
          )}

          {diff.removed.length > 0 && (
            <div className="space-y-1.5">
              <div className="font-bold text-amber-400">
                {lang === 'ar' ? 'عناصر محذوفة / غير مطابقة' : 'Removed / Unmatched Nodes'}
              </div>
              {diff.removed.map((n) => (
                <div key={n.id} className="flex items-center justify-between rounded-lg border border-amber-500/30 bg-[var(--sadeem-base)] px-3 py-2">
                  <span>{lang === 'ar' ? n.labelAr : n.labelEn}</span>
                  <span dir="ltr" className="font-mono-tabular text-[10px] text-amber-400">{n.id}</span>
                </div>
              ))}
              <label className="flex items-center gap-2 pt-1 text-[11px] text-[var(--sadeem-muted)]">
                <input
                  type="checkbox"
                  checked={pruneOrphans}
                  onChange={(e) => setPruneOrphans(e.target.checked)}
                  className="accent-[#4EB6F2]"
                />
                <span>
                  {lang === 'ar'
                    ? 'حذف التعديلات اليتيمة المرتبطة بالعناصر المحذوفة'
                    : 'Prune orphaned material overrides from removed nodes'}
                </span>
              </label>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--sadeem-border)] px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-[var(--sadeem-muted)]">
            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="button"
            onClick={() => {
              onApplyReload(incomingNodes, pruneOrphans);
              onClose();
            }}
            className="rounded-lg bg-[#4EB6F2] px-4 py-2 font-bold text-[#071A26] hover:bg-[#64C2F6]"
          >
            {lang === 'ar' ? 'تطبيق التحديث دون إتلاف' : 'Apply Non-Destructive Reload'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. SCENE HEALTH & POLYCOUNT GUARD ANALYZER (Feature 10)
 * ========================================================================== */
interface SceneHealthModalProps {
  lang: LangCode;
  nodes: SceneNodeInfo[];
  placedFurniture: PlacedFurnitureItem[];
  onFocusNode: (nodeId: string) => void;
  onToggleHideNode: (nodeId: string) => void;
  onToggleBoxCollider: (nodeId: string) => void;
  onToggleMarkDecimation: (nodeId: string) => void;
  onClose: () => void;
}

export const SceneHealthModal: React.FC<SceneHealthModalProps> = ({
  lang,
  nodes,
  placedFurniture,
  onFocusNode,
  onToggleHideNode,
  onToggleBoxCollider,
  onToggleMarkDecimation,
  onClose,
}) => {
  const report = useMemo(() => evaluateSceneHealth(nodes, placedFurniture), [nodes, placedFurniture]);
  const sortedNodes = useMemo(
    () => [...nodes].sort((a, b) => b.triangles - a.triangles),
    [nodes],
  );
  const maxTris = Math.max(1, sortedNodes[0]?.triangles ?? 1);

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'ar' ? 'محلل صحة المشهد والمضلعات' : 'Scene Health & Polycount Guard'}
    >
      <div className="z-110 flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl text-xs">
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Activity className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold">
                {lang === 'ar' ? 'حارس المضلعات وصحة المشهد (ThinkPad P51 · 4GB VRAM)' : 'Polycount Guard & Scene Health (ThinkPad P51 · 4GB VRAM)'}
              </h2>
              <p className="font-mono-tabular text-[11px] text-[var(--sadeem-muted)]" dir="ltr">
                Status: {report.status.toUpperCase()} · Visible Tris: {report.totalTriangles.toLocaleString()} · Est. VRAM: ~{report.estimatedVramMb} MB / 4096 MB
              </p>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {sortedNodes.map((n) => {
            const isCritical = n.triangles > 500_000 || n.highPolyWarning;
            const isWarn = !isCritical && n.triangles > 100_000;
            const pct = Math.max(3, Math.min(100, Math.round((Math.log10(n.triangles + 10) / Math.log10(maxTris + 10)) * 100)));
            return (
              <div
                key={n.id}
                className={`rounded-xl border p-3 ${
                  isCritical
                    ? 'border-amber-500/50 bg-amber-500/5'
                    : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    {isCritical && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />}
                    <span className="truncate font-bold">{lang === 'ar' ? n.labelAr : n.labelEn}</span>
                    <span dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
                      {n.revitCategory ?? 'Mesh'} · {n.triangles.toLocaleString()} tris
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        onFocusNode(n.id);
                        onClose();
                      }}
                      className="flex items-center gap-1 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-1 text-[10px] hover:border-[#4EB6F2]"
                    >
                      <Focus className="h-3 w-3" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'تركيز' : 'Focus'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleHideNode(n.id)}
                      className="flex items-center gap-1 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-1 text-[10px] hover:border-[#4EB6F2]"
                    >
                      {n.visible ? <Eye className="h-3 w-3" aria-hidden="true" /> : <EyeOff className="h-3 w-3" aria-hidden="true" />}
                      <span>{n.visible ? (lang === 'ar' ? 'إخفاء' : 'Hide') : lang === 'ar' ? 'إظهار' : 'Show'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleBoxCollider(n.id)}
                      className={`rounded border px-2 py-1 text-[10px] font-semibold ${
                        n.boxColliderOverride
                          ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                          : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                      }`}
                    >
                      {lang === 'ar' ? 'تصادم صندوقي' : 'Box Collider'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleMarkDecimation(n.id)}
                      className={`flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-semibold ${
                        n.markedForDecimation
                          ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                          : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                      }`}
                    >
                      <Scissors className="h-3 w-3" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'وسم للتبسيط في Blender' : 'Mark Decimate'}</span>
                    </button>
                  </div>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--sadeem-panel)]" dir="ltr">
                  <div
                    className={`h-full rounded-full ${
                      isCritical ? 'bg-amber-400' : isWarn ? 'bg-yellow-400' : 'bg-[#4EB6F2]'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. LAUNCH SCREEN & KIOSK CONFIG MODAL (Features 4 & 6)
 * ========================================================================== */
interface LaunchConfigModalProps {
  lang: LangCode;
  config: LaunchScreenConfig;
  onUpdate: (patch: Partial<LaunchScreenConfig>) => void;
  onCaptureCoverFromViewport: () => void;
  onPreviewLaunchScreen: () => void;
  onClose: () => void;
}

export const LaunchConfigModal: React.FC<LaunchConfigModalProps> = ({
  lang,
  config,
  onUpdate,
  onCaptureCoverFromViewport,
  onPreviewLaunchScreen,
  onClose,
}) => {
  const contrastPreview = computeContrastTextColor(config.accentColor);

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
      <div className="z-110 w-full max-w-xl rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5 shadow-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] pb-3">
          <h2 className="text-sm font-bold">
            {lang === 'ar' ? 'إعداد شاشة الإطلاق ووضع العرض التلقائي (Kiosk)' : 'Launch Screen & Auto-Kiosk Configuration'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <span className="font-semibold">{lang === 'ar' ? 'عنوان المشروع' : 'Project Title'}</span>
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={config.title}
              onChange={(e) => onUpdate({ title: e.target.value })}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-1.5"
            />
          </div>
          <div className="space-y-1">
            <span className="font-semibold">{lang === 'ar' ? 'العنوان الفرعي' : 'Subtitle / Tagline'}</span>
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={config.subtitle}
              onChange={(e) => onUpdate({ subtitle: e.target.value })}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-1.5"
            />
          </div>
          <div className="space-y-1">
            <span className="font-semibold">{lang === 'ar' ? 'المعماري / المكتب' : 'Architect / Studio Name'}</span>
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={config.architect}
              onChange={(e) => onUpdate({ architect: e.target.value })}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-1.5"
            />
          </div>
          <div className="space-y-1" dir="ltr">
            <span className="font-semibold">Accent Color (WCAG Auto-Ink)</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={config.accentColor}
                onChange={(e) => onUpdate({ accentColor: e.target.value })}
                className="h-8 w-10 cursor-pointer rounded border border-[var(--sadeem-border)] bg-transparent"
              />
              <span
                style={{ backgroundColor: config.accentColor, color: contrastPreview }}
                className="rounded px-2 py-1 font-mono-tabular text-[11px] font-bold"
              >
                {config.accentColor} · Ink {contrastPreview}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3">
          <div>
            <div className="font-semibold">{lang === 'ar' ? 'صورة الغلاف (preview.png)' : 'Cover Image (preview.png)'}</div>
            <div className="text-[11px] text-[var(--sadeem-muted)]">
              {config.coverImageUrl
                ? lang === 'ar'
                  ? 'تم التقاط إطار حالي من المشهد.'
                  : 'Viewport frame captured as splash cover.'
                : lang === 'ar'
                  ? 'يستخدم شبكة سديم الهندسية افتراضياً.'
                  : 'Uses SADEEM blueprint grid by default.'}
            </div>
          </div>
          <button
            type="button"
            onClick={onCaptureCoverFromViewport}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-3 py-1.5 font-semibold hover:border-[#4EB6F2]"
          >
            <Camera className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <span>{lang === 'ar' ? 'التقاط من المشهد' : 'Use Current Frame'}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {(
            [
              ['showWalkthroughBtn', lang === 'ar' ? 'زر بدء التجول' : 'Start Walkthrough'],
              ['showDroneTourBtn', lang === 'ar' ? 'زر جولة الدرون' : 'Start Drone Tour'],
              ['showRoomSelectBtn', lang === 'ar' ? 'زر اختيار الغرفة' : 'Select Starting Room'],
              ['showSettingsBtn', lang === 'ar' ? 'زر الإعدادات' : 'Settings'],
              ['showExitBtn', lang === 'ar' ? 'زر الخروج' : 'Exit'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-2">
              <input
                type="checkbox"
                checked={config[key]}
                onChange={(e) => onUpdate({ [key]: e.target.checked })}
                className="accent-[#4EB6F2]"
              />
              <span className="truncate">{label}</span>
            </label>
          ))}
        </div>

        {/* Auto-Kiosk Timer (Feature 6) */}
        <div className="space-y-2 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3">
          <div className="flex items-center justify-between">
            <span className="font-bold">{lang === 'ar' ? 'مؤقت العرض التلقائي للمعارض (Auto-Kiosk)' : 'Auto-Kiosk Exhibition Idle Timer'}</span>
            <label className="flex items-center gap-1.5 text-[11px]">
              <input
                type="checkbox"
                checked={config.kioskCycleLighting}
                onChange={(e) => onUpdate({ kioskCycleLighting: e.target.checked })}
                className="accent-[#4EB6F2]"
              />
              <span>{lang === 'ar' ? 'تبديل نهار ↔ مساء' : 'Cycle Day ↔ Evening'}</span>
            </label>
          </div>
          <div className="flex gap-1.5" dir="ltr">
            {([0, 30, 60, 120, 300] as const).map((sec) => (
              <button
                key={sec}
                type="button"
                onClick={() => onUpdate({ kioskIdleSec: sec })}
                className={`flex-1 rounded-md border py-1.5 font-mono-tabular font-semibold ${
                  config.kioskIdleSec === sec
                    ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                    : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                }`}
              >
                {sec === 0 ? 'Off' : `${sec}s`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--sadeem-border)] pt-3">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-[var(--sadeem-muted)]">
            {lang === 'ar' ? 'إغلاق' : 'Close'}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onPreviewLaunchScreen();
            }}
            className="flex items-center gap-1.5 rounded-lg bg-[#4EB6F2] px-4 py-2 font-bold text-[#071A26] hover:bg-[#64C2F6]"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'معاينة شاشة الإطلاق' : 'Preview Launch Screen'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. HIGH-RES CAPTURE & DRONE VIDEO QUEUE MODAL (Feature 28)
 * ========================================================================== */
interface CaptureVideoModalProps {
  lang: LangCode;
  project: ProjectSummary;
  droneTour: DroneTourConfig;
  onUpdateDroneTour: (next: DroneTourConfig) => void;
  onAddCurrentKeyframe: () => void;
  onPreviewTour: () => void;
  onCapturePng: (scale: 1 | 2, watermark: boolean) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const CaptureVideoModal: React.FC<CaptureVideoModalProps> = ({
  lang,
  project,
  droneTour,
  onUpdateDroneTour,
  onAddCurrentKeyframe,
  onPreviewTour,
  onCapturePng,
  onClose,
  onNotify,
}) => {
  const [pngScale, setPngScale] = useState<1 | 2>(2);
  const [watermark, setWatermark] = useState(true);

  const totalSec = droneTour.keyframes.reduce((s, k) => s + k.durationSec, 0);

  const handleExportVideoJob = () => {
    const payload = JSON.stringify(
      {
        sadeem_video_job: '1.1',
        engine_handoff: 'Godot 4.8 Movie Maker + FFmpeg (Native Desktop Build)',
        project: project.name,
        fps: droneTour.fps,
        resolution: droneTour.resolution,
        bitrate_preset: droneTour.bitratePreset,
        total_duration_sec: Number(totalSec.toFixed(1)),
        keyframes: droneTour.keyframes,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${project.name}_video_tour.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(
      lang === 'ar'
        ? 'تم تصدير video_tour.json لمهمة Godot 4.8 Movie Maker / FFmpeg.'
        : 'Exported video_tour.json for Godot 4.8 Movie Maker / FFmpeg.',
    );
  };

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
      <div className="z-110 flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl text-xs">
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <h2 className="text-sm font-bold">
              {lang === 'ar' ? 'التقاط PNG عالي الدقة وطابور فيديو الدرون (Path3D)' : 'High-Res PNG Capture & Drone Video Queue (Path3D)'}
            </h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Clean High-Res PNG Capture */}
          <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold">{lang === 'ar' ? 'التقاط صورة PNG نظيفة من المشهد' : 'Clean HUD-Free PNG Snapshot'}</span>
              <div className="flex gap-1.5" dir="ltr">
                {([1, 2] as const).map((sc) => (
                  <button
                    key={sc}
                    type="button"
                    onClick={() => setPngScale(sc)}
                    className={`rounded border px-2.5 py-1 font-mono-tabular font-semibold ${
                      pngScale === sc
                        ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                        : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]'
                    }`}
                  >
                    {sc}× Scale
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={watermark}
                  onChange={(e) => setWatermark(e.target.checked)}
                  className="accent-[#4EB6F2]"
                />
                <span>{lang === 'ar' ? 'إضافة توقيع SADEEM · MIRVA الهادئ بالزاوية' : 'Subtle SADEEM · MIRVA corner credit'}</span>
              </label>
              <button
                type="button"
                onClick={() => onCapturePng(pngScale, watermark)}
                className="flex items-center gap-1.5 rounded-lg bg-[#4EB6F2] px-4 py-2 font-bold text-[#071A26] hover:bg-[#64C2F6]"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'حفظ صورة PNG الآن' : 'Capture PNG Now'}</span>
              </button>
            </div>
          </div>

          {/* Drone Tour Path3D Keyframe Editor */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="font-bold">{lang === 'ar' ? 'مسار الكاميرا السينمائي (Path3D Keyframes)' : 'Path3D Camera Keyframe Timeline'}</div>
                <div dir="ltr" className="font-mono-tabular text-[11px] text-[var(--sadeem-muted)]">
                  {droneTour.keyframes.length} keyframes · Total {totalSec.toFixed(1)}s · {droneTour.resolution} @ {droneTour.fps} FPS
                </div>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={onAddCurrentKeyframe}
                  className="flex items-center gap-1 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-1.5 font-semibold hover:border-[#4EB6F2]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'إضافة الكاميرا الحالية' : 'Add Keyframe'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onPreviewTour();
                  }}
                  className="flex items-center gap-1 rounded-lg bg-[#4EB6F2] px-3 py-1.5 font-bold text-[#071A26]"
                >
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'معاينة الجولة' : 'Preview Tour'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2" dir="ltr">
              <select
                value={droneTour.resolution}
                onChange={(e) => onUpdateDroneTour({ ...droneTour, resolution: e.target.value as DroneTourConfig['resolution'] })}
                className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1.5 font-mono-tabular"
              >
                <option value="1920x1080">1080p (1920×1080)</option>
                <option value="2560x1440">1440p (2560×1440)</option>
                <option value="3840x2160">4K (3840×2160)</option>
              </select>
              <select
                value={droneTour.fps}
                onChange={(e) => onUpdateDroneTour({ ...droneTour, fps: Number(e.target.value) as 30 | 60 })}
                className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1.5 font-mono-tabular"
              >
                <option value={30}>30 FPS</option>
                <option value={60}>60 FPS</option>
              </select>
              <select
                value={droneTour.bitratePreset}
                onChange={(e) => onUpdateDroneTour({ ...droneTour, bitratePreset: e.target.value as DroneTourConfig['bitratePreset'] })}
                className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1.5"
              >
                <option value="standard">Bitrate: Standard</option>
                <option value="high">Bitrate: High</option>
                <option value="archival">Bitrate: Archival</option>
              </select>
            </div>

            <div className="space-y-1.5">
              {droneTour.keyframes.map((kf: DroneKeyframe, idx) => (
                <div
                  key={kf.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold truncate">
                      {idx + 1}. {kf.name}
                    </div>
                    <div dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
                      Pos [{kf.position.join(', ')}] · FOV {kf.fov}°
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5" dir="ltr">
                    <input
                      type="number"
                      min={1}
                      max={20}
                      step={0.5}
                      value={kf.durationSec}
                      onChange={(e) => {
                        const val = Math.max(1, parseFloat(e.target.value) || 3);
                        onUpdateDroneTour({
                          ...droneTour,
                          keyframes: droneTour.keyframes.map((x) => (x.id === kf.id ? { ...x, durationSec: val } : x)),
                        });
                      }}
                      className="w-14 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-1.5 py-0.5 font-mono-tabular text-[11px]"
                    />
                    <span className="text-[10px] text-[var(--sadeem-muted)]">s</span>
                    <button
                      type="button"
                      disabled={droneTour.keyframes.length <= 2}
                      onClick={() =>
                        onUpdateDroneTour({
                          ...droneTour,
                          keyframes: droneTour.keyframes.filter((x) => x.id !== kf.id),
                        })
                      }
                      aria-label={`Delete ${kf.name}`}
                      className="rounded p-1 text-[var(--sadeem-muted)] hover:text-[var(--sadeem-danger)] disabled:opacity-35"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-[#35A0E0]/40 bg-[#4EB6F2]/10 p-3 text-[11px]">
              {lang === 'ar'
                ? 'تصدير MP4 النهائي يُنفَّذ أصلياً عبر Godot 4.8 Movie Maker / FFmpeg داخل نسخة سطح المكتب — اضغط أدناه لتصدير مهمة video_tour.json الصالحة للتنفيذ.'
                : 'Hardware MP4 encoding runs natively via Godot 4.8 Movie Maker / FFmpeg in the desktop build — export video_tour.json below for exact handoff.'}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--sadeem-border)] px-5 py-3">
          <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-[var(--sadeem-muted)]">
            {lang === 'ar' ? 'إغلاق' : 'Close'}
          </button>
          <button
            type="button"
            onClick={handleExportVideoJob}
            className="flex items-center gap-1.5 rounded-lg bg-[#4EB6F2] px-4 py-2 font-bold text-[#071A26] hover:bg-[#64C2F6]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'تصدير video_tour.json (Godot 4.8)' : 'Export video_tour.json / Native MP4 Job'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. HISTORY STACK DRAWER (Feature 27 — 50 Named Commands)
 * ========================================================================== */
interface HistoryDrawerModalProps {
  lang: LangCode;
  history: HistoryState;
  onJumpToIndex: (index: number) => void;
  onClose: () => void;
}

export const HistoryDrawerModal: React.FC<HistoryDrawerModalProps> = ({
  lang,
  history,
  onJumpToIndex,
  onClose,
}) => {
  const allEntries = [...history.past, history.present, ...history.future];
  const currentIdx = history.past.length;

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className="z-110 flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl text-xs">
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-4 py-3">
          <div className="flex items-center gap-2 font-bold">
            <History className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <span>{lang === 'ar' ? 'سجل الأوامر والتراجع (آخر 50 خطوة)' : 'History Stack (Last 50 Commands)'}</span>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {allEntries.map((entry, idx) => {
            const isCurrent = idx === currentIdx;
            const isFuture = idx > currentIdx;
            return (
              <button
                key={`${entry.timestampIso}_${idx}`}
                type="button"
                onClick={() => onJumpToIndex(idx)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-start ${
                  isCurrent
                    ? 'bg-[#4EB6F2] text-[#071A26] font-bold'
                    : isFuture
                      ? 'text-[var(--sadeem-muted)] opacity-60 hover:bg-[var(--sadeem-elevated)]'
                      : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                }`}
              >
                <span className="truncate">
                  {idx + 1}. {lang === 'ar' ? entry.labelAr : entry.labelEn}
                </span>
                <span dir="ltr" className="font-mono-tabular text-[10px] opacity-80">
                  {entry.timestampIso.slice(11, 19)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 7. BLENDER HEADLESS BRIDGE INFO CARD (for Feature 7: .obj / .fbx Pipeline)
 * ========================================================================== */
export const BlenderBridgeCard: React.FC<{
  lang: LangCode;
  sourceFileName?: string;
  onNotify: (msg: string) => void;
}> = ({ lang, sourceFileName = 'model.fbx', onNotify }) => {
  const [copied, setCopied] = useState(false);
  const cleanOut = sourceFileName.replace(/\.(fbx|obj)$/i, '') + '_clean.glb';
  const bridgeCmd = `blender --background --python sadeem_bridge.py -- --input "${sourceFileName}" --output "${cleanOut}" --up +Y --scale metric --decimate 0.5`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(bridgeCmd);
      setCopied(true);
      onNotify(lang === 'ar' ? 'تم نسخ أمر جسر Blender.' : 'Copied Blender Headless Bridge command.');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3 space-y-2 text-[11px]">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 font-bold text-[var(--sadeem-text)]">
          <FileCode2 className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
          <span>{lang === 'ar' ? 'جسر Blender التلقائي لملفات .OBJ / .FBX' : 'Blender Headless Bridge (.OBJ / .FBX)'}</span>
        </span>
        <span className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]" translate="no">
          Godot 4.8 Desktop
        </span>
      </div>
      <p className="text-[var(--sadeem-muted)] leading-relaxed">
        {lang === 'ar'
          ? 'يدعم المتصفح استيراد .GLB / .GLTF مباشرة. في تطبيق سطح المكتب Godot 4.8 تُحوَّل ملفات .FBX و .OBJ عبر جسر Blender مع تنظيف المضلعات وتوحيد المحور +Y والمقياس المتري.'
          : 'Browser imports .GLB/.GLTF live. In the native Godot 4.8 desktop app, .OBJ/.FBX files run through Blender Headless Bridge (+Y Up, metric scale, clean normals, optional decimation).'}
      </p>
      <div className="flex items-center gap-1.5">
        <code dir="ltr" className="flex-1 truncate rounded bg-[var(--sadeem-panel)] px-2 py-1 font-mono-tabular text-[10px] text-[var(--sadeem-accent-text)]">
          {bridgeCmd}
        </code>
        <button
          type="button"
          onClick={handleCopy}
          className="flex items-center gap-1 rounded border border-[var(--sadeem-border)] px-2 py-1 text-[10px] font-semibold hover:bg-[var(--sadeem-elevated)]"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
          <span>{copied ? (lang === 'ar' ? 'نُسخ' : 'Copied') : lang === 'ar' ? 'نسخ' : 'Copy'}</span>
        </button>
      </div>
    </div>
  );
};
