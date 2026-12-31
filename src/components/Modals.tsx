import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileJson,
  FolderPlus,
  KeyRound,
  Loader2,
  Sparkles,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  DiagnosticNotice,
  LangCode,
  MaterialCategoryId,
  PBRMaterialItem,
  SadeemProjectFile,
  SceneNodeInfo,
} from '../types/sadeem';
import { t } from '../i18n/translations';
import { MATERIAL_CATEGORIES } from '../data/materials';
import { autoMapRevitSurface } from '../utils/projectLogic';
import { BlenderBridgeCard } from './Phase2Modals';

interface JsonModalProps {
  lang: LangCode;
  projectJson: SadeemProjectFile;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const ProjectJsonModal: React.FC<JsonModalProps> = ({
  lang,
  projectJson,
  onClose,
  onNotify,
}) => {
  const [copied, setCopied] = useState(false);
  const formatted = JSON.stringify(projectJson, null, 2);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatted);
      setCopied(true);
      onNotify(t(lang, 'copied'));
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify('Copy unavailable in this browser context.');
    }
  };

  const handleDownload = () => {
    const blob = new Blob([formatted], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${projectJson.project_name}.sadeem`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(lang === 'ar' ? 'تم تصدير ملف project.sadeem بنجاح.' : 'Exported project.sadeem file.');
  };

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'jsonModalTitle')}
    >
      <div className="z-110 flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <FileJson className="h-5 w-5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold">{t(lang, 'jsonModalTitle')}</h2>
              <p className="text-xs text-[var(--sadeem-muted)]">{t(lang, 'jsonModalSubtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <pre
          dir="ltr"
          className="mirva-selectable flex-1 overflow-auto bg-[var(--sadeem-base)] p-4 font-mono-tabular text-xs leading-relaxed text-[var(--sadeem-text)]"
          translate="no"
        >
          {formatted}
        </pre>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sadeem-border)] px-5 py-3.5">
          <span className="font-mono-tabular text-[11px] text-[var(--sadeem-muted)]" dir="ltr">
            schema_version: {projectJson.schema_version} · overrides: {projectJson.material_overrides.length} ·
            furniture: {projectJson.placed_furniture.length} · lights: {projectJson.custom_lights.length} ·
            audio: {projectJson.audio_emitters.length} · hotspots: {projectJson.hotspots.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] px-3 py-1.5 text-xs font-semibold hover:bg-[var(--sadeem-elevated)]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-[var(--sadeem-success)]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copied ? t(lang, 'copied') : t(lang, 'copy')}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="flex items-center gap-1.5 rounded-lg bg-[#4EB6F2] px-3.5 py-1.5 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t(lang, 'downloadJson')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ImportProjectModalProps {
  lang: LangCode;
  mode: 'glb' | 'sadeem';
  onClose: () => void;
  onImportGlb: (name: string, fileName: string, sizeMb: number, file?: File) => void;
  onImportSadeemJson: (parsed: SadeemProjectFile) => void;
  onNotify?: (msg: string) => void;
}

export const ImportProjectModal: React.FC<ImportProjectModalProps> = ({
  lang,
  mode,
  onClose,
  onImportGlb,
  onImportSadeemJson,
  onNotify,
}) => {
  const [projectName, setProjectName] = useState(mode === 'glb' ? 'New_Villa_Study' : '');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [blenderSourceFile, setBlenderSourceFile] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);

    if (mode === 'glb') {
      const lower = file.name.toLowerCase();
      if (lower.endsWith('.obj') || lower.endsWith('.fbx')) {
        // Feature 7: Honest Blender Headless Conversion Bridge for .obj / .fbx
        setBlenderSourceFile(file.name);
        return;
      }
      if (!lower.endsWith('.glb') && !lower.endsWith('.gltf')) {
        setErrorMsg(
          lang === 'ar'
            ? 'يرجى اختيار ملف بصيغة .glb أو .gltf (أو .obj/.fbx لتوليد جسر Blender).'
            : 'Please select a valid .glb / .gltf file (or .obj / .fbx for the Blender Headless Bridge).',
        );
        return;
      }
      const cleanName = projectName.trim() || file.name.replace(/\.(glb|gltf)$/i, '');
      const sizeMb = Math.max(0.2, Number((file.size / (1024 * 1024)).toFixed(1)));
      onImportGlb(cleanName, file.name, sizeMb, file);
      onClose();
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result)) as SadeemProjectFile;
          if (parsed.app !== 'com.mirva.sadeem' || !parsed.project_name) {
            throw new Error('Invalid SADEEM schema header (expected app: com.mirva.sadeem).');
          }
          onImportSadeemJson(parsed);
          onClose();
        } catch (err) {
          setErrorMsg(
            err instanceof Error
              ? `SADEEM_PARSE_ERR: ${err.message}`
              : 'Unable to parse .sadeem project JSON.',
          );
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'importModalTitle')}
    >
      <div className="z-110 w-full max-w-lg rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Upload className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <h2 className="text-sm font-bold">{t(lang, 'importModalTitle')}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {mode === 'glb' && (
          <div className="space-y-1.5">
            <label htmlFor="new-proj-name" className="text-xs font-semibold">
              {lang === 'ar' ? 'اسم المشروع' : 'Project Name'}
            </label>
            <input
              id="new-proj-name"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={projectName}
              onChange={(e) => setProjectName(e.target.value)}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-2 text-xs"
            />
          </div>
        )}

        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--sadeem-accent)]/60 bg-[var(--sadeem-base)] px-4 py-6 text-center hover:bg-[var(--sadeem-elevated)]">
          <FolderPlus className="h-7 w-7 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
          <span className="text-xs font-semibold">
            {mode === 'glb'
              ? lang === 'ar'
                ? 'استيراد مجسم فوري (.glb / .gltf) أو تحويل (.obj / .fbx)'
                : 'Import Native 3D (.glb / .gltf) or Convert (.obj / .fbx)'
              : lang === 'ar'
                ? 'اختر ملف مشروع سديم (.sadeem / .json)'
                : 'Select SADEEM Project (.sadeem / .json)'}
          </span>
          <span className="text-[11px] text-[var(--sadeem-muted)]">
            {mode === 'glb'
              ? lang === 'ar'
                ? 'تُحمَّل ملفات GLB مباشرة داخل Three.js GLTFLoader محلياً بدون رفع سحابي.'
                : 'GLB/GLTF loads directly inside local Three.js GLTFLoader — never uploaded.'
              : lang === 'ar'
                ? 'تبقى ملفاتك محلية على جهازك بالكامل.'
                : 'Processed 100% locally — never uploaded.'}
          </span>
          <input
            type="file"
            accept={mode === 'glb' ? '.glb,.gltf,.obj,.fbx' : '.sadeem,.json'}
            onChange={handleFileChange}
            className="hidden"
          />
        </label>

        {mode === 'glb' && blenderSourceFile && (
          <BlenderBridgeCard
            lang={lang}
            sourceFileName={blenderSourceFile}
            onNotify={(m) => onNotify?.(m)}
          />
        )}

        {errorMsg && (
          <div className="rounded-lg border border-[var(--sadeem-danger)]/50 bg-[var(--sadeem-danger)]/10 p-2.5 text-xs text-[var(--sadeem-danger)]">
            {errorMsg}
          </div>
        )}

        {mode === 'glb' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sadeem-border)] pt-3">
            <button
              type="button"
              onClick={() => setBlenderSourceFile(blenderSourceFile ? null : 'Revit_Export_Model.fbx')}
              className="text-[11px] font-semibold text-[var(--sadeem-accent-text)] hover:underline"
            >
              {blenderSourceFile
                ? lang === 'ar'
                  ? 'إخفاء جسر Blender'
                  : 'Hide Blender Bridge'
                : lang === 'ar'
                  ? 'تحويل .FBX / .OBJ عبر جسر Blender'
                  : 'Convert .FBX / .OBJ via Blender Bridge'}
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg px-3 py-1.5 text-xs text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
              >
                {t(lang, 'cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const nm = projectName.trim() || 'New_Villa_Study';
                  onImportGlb(nm, `${nm}.glb`, 36.4);
                  onClose();
                }}
                className="rounded-lg bg-[#4EB6F2] px-4 py-1.5 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
              >
                {lang === 'ar' ? 'إنشاء مشروع محلي سريع' : 'Create Local Prototype Project'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface PbrImportModalProps {
  lang: LangCode;
  onClose: () => void;
  onAddMaterial: (mat: PBRMaterialItem) => void;
}

export const ImportPbrModal: React.FC<PbrImportModalProps> = ({
  lang,
  onClose,
  onAddMaterial,
}) => {
  const [nameEn, setNameEn] = useState('Custom Travertine Slabs');
  const [nameAr, setNameAr] = useState('ألواح ترافرتين مخصصة');
  const [category, setCategory] = useState<MaterialCategoryId>('stone_marble');
  const [baseColor, setBaseColor] = useState('#CFC2AE');
  const [roughness, setRoughness] = useState(0.45);
  const [metalness] = useState(0.0);
  const [detectedMaps, setDetectedMaps] = useState<string[]>([
    'travertine_diff_2k.png',
    'travertine_rough_2k.png',
    'travertine_nor_gl_2k.png',
    'travertine_ao_2k.png',
  ]);

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setDetectedMaps(files.map((f) => f.name));
  };

  const handleCreate = () => {
    const id = `user:${nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_${Date.now().toString(36)}`;
    onAddMaterial({
      id,
      nameEn: nameEn.trim() || 'Custom PBR Material',
      nameAr: nameAr.trim() || 'خامة PBR مخصصة',
      category,
      resolution: '2K',
      source: 'User',
      license: 'Local',
      baseColor,
      secondaryColor: baseColor,
      roughness,
      metalness,
      normalStrength: 0.3,
      pattern:
        category === 'metals'
          ? 'metal_brushed'
          : category === 'wood_parquet'
            ? 'wood_planks'
            : 'travertine',
      defaultUvScale: [2.0, 2.0],
      triplanarDefault: true,
      revitKeywords: [nameEn.toLowerCase()],
      vramMb: 12.8,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'pbrModalTitle')}
    >
      <div className="z-110 w-full max-w-lg rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5 shadow-2xl space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">{t(lang, 'pbrModalTitle')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <p className="text-[var(--sadeem-muted)]">{t(lang, 'pbrModalHint')}</p>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="pbr-name-ar" className="font-semibold">
              {lang === 'ar' ? 'الاسم بالعربية' : 'Arabic Name'}
            </label>
            <input
              id="pbr-name-ar"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-1.5"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="pbr-name-en" className="font-semibold">
              {lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Name'}
            </label>
            <input
              id="pbr-name-en"
              dir="ltr"
              type="text"
              autoComplete="off"
              spellCheck={false}
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2.5 py-1.5"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="pbr-cat" className="font-semibold">
              {lang === 'ar' ? 'التصنيف' : 'Category'}
            </label>
            <select
              id="pbr-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as MaterialCategoryId)}
              className="w-full rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1.5"
            >
              {MATERIAL_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ar' ? c.nameAr : c.nameEn}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1" dir="ltr">
            <label htmlFor="pbr-color" className="font-semibold">
              Base Tint
            </label>
            <div className="flex items-center gap-2">
              <input
                id="pbr-color"
                type="color"
                value={baseColor}
                onChange={(e) => setBaseColor(e.target.value)}
                className="h-7 w-9 cursor-pointer rounded border border-[var(--sadeem-border)] bg-transparent"
              />
              <span className="font-mono-tabular text-[11px]">{baseColor}</span>
            </div>
          </div>
          <div className="space-y-1" dir="ltr">
            <span className="font-semibold">Roughness ({roughness.toFixed(2)})</span>
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={roughness}
              onChange={(e) => setRoughness(parseFloat(e.target.value))}
              className="sadeem-range w-full"
            />
          </div>
        </div>

        <div className="space-y-1.5" dir="ltr">
          <div className="flex items-center justify-between">
            <span className="font-semibold">Detected Texture Maps (_diff / _rough / _nor / _ao)</span>
            <label className="cursor-pointer font-semibold text-[var(--sadeem-accent-text)] hover:underline">
              Browse Files
              <input type="file" multiple accept="image/*" onChange={handleFiles} className="hidden" />
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2 font-mono-tabular text-[11px] text-[var(--sadeem-muted)]">
            {detectedMaps.map((m) => (
              <span key={m}>{m}</span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[var(--sadeem-border)] pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
          >
            {t(lang, 'cancel')}
          </button>
          <button
            type="button"
            onClick={handleCreate}
            className="rounded-lg bg-[#4EB6F2] px-4 py-1.5 font-bold text-[#071A26] hover:bg-[#64C2F6]"
          >
            {t(lang, 'apply')}
          </button>
        </div>
      </div>
    </div>
  );
};

interface AutoMapProposal {
  node: SceneNodeInfo;
  material: PBRMaterialItem;
  source: 'offline_rule' | 'gemini_byok';
  reason?: string;
}

interface AutoMapModalProps {
  lang: LangCode;
  nodes: SceneNodeInfo[];
  materials: PBRMaterialItem[];
  geminiApiKey: string;
  onOpenByokSettings?: () => void;
  onClose: () => void;
  onApplyAutoMap: (mappings: Array<{ node: SceneNodeInfo; material: PBRMaterialItem }>) => void;
}

export const AutoMapRevitModal: React.FC<AutoMapModalProps> = ({
  lang,
  nodes,
  materials,
  geminiApiKey,
  onOpenByokSettings,
  onClose,
  onApplyAutoMap,
}) => {
  const targetNodes = nodes.filter((n) => n.group === 'architecture' || n.group === 'doors_windows');
  const [proposals, setProposals] = useState<AutoMapProposal[]>(() =>
    targetNodes.map((node) => ({
      node,
      material: autoMapRevitSurface(`${node.id} ${node.materialSlot}`, materials) ?? materials[0],
      source: 'offline_rule',
    })),
  );
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    targetNodes.forEach((n) => {
      init[n.id] = true;
    });
    return init;
  });
  const [aiStatus, setAiStatus] = useState<{
    loading: boolean;
    tone: 'info' | 'success' | 'error';
    message: string;
  } | null>(null);

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Feature 30: Real opt-in BYOK Gemini REST call sending ONLY sanitized text metadata
  const handleRunByokGemini = async () => {
    const trimmedKey = geminiApiKey.trim();
    if (!trimmedKey) {
      setAiStatus({
        loading: false,
        tone: 'info',
        message:
          lang === 'ar'
            ? 'لا يوجد مفتاح Gemini API (BYOK) محفوظ محلياً. أدخل مفتاحك في الإعدادات → الواجهة، أو استخدم التعيين المحلي الفوري بدون إنترنت.'
            : 'No local BYOK Gemini API key configured. Enter your key in Settings → Interface, or apply the offline rule-based mappings below.',
      });
      return;
    }

    setAiStatus({
      loading: true,
      tone: 'info',
      message:
        lang === 'ar'
          ? 'جاري إرسال أسماء العقد وخانات الخامات النصية فقط إلى Gemini 2.5 Flash...'
          : 'Sending sanitized node names & slot metadata (text-only) to Gemini 2.5 Flash...',
    });

    try {
      const sanitizedNodes = targetNodes.map((n) => ({
        node_id: n.id,
        revit_category: n.revitCategory ?? 'Generic Model',
        material_slot: n.materialSlot,
      }));
      const catalogSummary = materials.map((m) => ({
        id: m.id,
        name: m.nameEn,
        category: m.category,
      }));

      const prompt = [
        'You are an architectural PBR material assignment assistant for SADEEM (Godot 4.8).',
        'Map each architectural node to the most realistic PBR material ID from the provided catalog.',
        'Return ONLY valid JSON array of objects: [{"node_id":"...","material_id":"...","reason":"short 5-word reason"}].',
        `Nodes: ${JSON.stringify(sanitizedNodes)}`,
        `Catalog: ${JSON.stringify(catalogSummary)}`,
      ].join('\n');

      const res = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': trimmedKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.2,
            },
          }),
        },
      );

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status}: ${errText.slice(0, 140) || 'Gemini API rejected request.'}`);
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '[]';
      const parsed = JSON.parse(rawText) as Array<{
        node_id: string;
        material_id: string;
        reason?: string;
      }>;

      const matMap = new Map(materials.map((m) => [m.id, m]));
      let updatedCount = 0;

      setProposals((prev) =>
        prev.map((item) => {
          const hit = parsed.find((p) => p.node_id === item.node.id);
          const matchedMat = hit ? matMap.get(hit.material_id) : undefined;
          if (hit && matchedMat) {
            updatedCount++;
            return {
              node: item.node,
              material: matchedMat,
              source: 'gemini_byok',
              reason: hit.reason,
            };
          }
          return item;
        }),
      );

      setAiStatus({
        loading: false,
        tone: 'success',
        message:
          lang === 'ar'
            ? `اقترح Gemini 2.5 Flash تعيين ${updatedCount} خامات معمارية. راجع الفروقات واختر ما تريد تطبيقه.`
            : `Gemini 2.5 Flash proposed ${updatedCount} architectural material mappings. Review & approve selectively below.`,
      });
    } catch (err) {
      setAiStatus({
        loading: false,
        tone: 'error',
        message:
          lang === 'ar'
            ? `تعذر الاتصال بـ Gemini API (${err instanceof Error ? err.message : 'خطأ شبكة'}). التعيين المحلي بدون إنترنت ما زال جاهزاً.`
            : `Gemini BYOK request failed (${err instanceof Error ? err.message : 'network error'}). Offline rule-based mapper remains ready.`,
      });
    }
  };

  const selectedProposals = proposals.filter((p) => checkedIds[p.node.id]);

  return (
    <div
      className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'autoMapTitle')}
    >
      <div className="z-110 flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] shadow-2xl text-xs">
        <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-5 py-4">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold">{t(lang, 'autoMapTitle')}</h2>
              <p className="text-[11px] text-[var(--sadeem-muted)]">
                {lang === 'ar'
                  ? 'معاينة فروقات التعيين — تعمل محلياً بدون إنترنت أو اختيارياً بمفتاح Gemini BYOK (بيانات نصية فقط)'
                  : 'Review Diff Preview — works 100% offline or optionally via BYOK Gemini (text-only metadata)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(lang, 'close')}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-2">
          {aiStatus && (
            <div
              className={`rounded-lg border p-3 text-[11px] flex items-center justify-between gap-2 ${
                aiStatus.tone === 'error'
                  ? 'border-[var(--sadeem-danger)]/50 bg-[var(--sadeem-danger)]/10 text-[var(--sadeem-danger)]'
                  : aiStatus.tone === 'success'
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border-[var(--sadeem-accent)]/40 bg-[var(--sadeem-elevated)] text-[var(--sadeem-text)]'
              }`}
            >
              <span>{aiStatus.message}</span>
              {!geminiApiKey.trim() && onOpenByokSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenByokSettings();
                  }}
                  className="shrink-0 flex items-center gap-1 rounded-md bg-[#4EB6F2] px-2.5 py-1 text-[11px] font-bold text-[#071A26]"
                >
                  <KeyRound className="h-3 w-3" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'فتح الإعدادات' : 'Open Settings'}</span>
                </button>
              )}
            </div>
          )}

          {proposals.map(({ node, material, source, reason }) => {
            const isChecked = !!checkedIds[node.id];
            return (
              <div
                key={node.id}
                onClick={() => toggleChecked(node.id)}
                className={`cursor-pointer flex items-center justify-between gap-3 rounded-lg border px-3 py-2 ${
                  isChecked
                    ? 'border-[#4EB6F2]/50 bg-[var(--sadeem-base)]'
                    : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]/40 opacity-60'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={() => toggleChecked(node.id)}
                    onClick={(e) => e.stopPropagation()}
                    className="h-3.5 w-3.5 accent-[#4EB6F2]"
                  />
                  <div className="min-w-0">
                    <div className="font-mono-tabular font-semibold text-[var(--sadeem-text)] truncate" dir="ltr">
                      {node.materialSlot}
                    </div>
                    <div className="text-[11px] text-[var(--sadeem-muted)] truncate">
                      {lang === 'ar' ? node.labelAr : node.labelEn}
                      {reason ? ` · ${reason}` : ''}
                    </div>
                  </div>
                </div>
                <div className="text-end shrink-0">
                  <div className="flex items-center justify-end gap-1.5 font-semibold text-[var(--sadeem-accent-text)]">
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-white/20"
                      style={{ backgroundColor: material.baseColor }}
                    />
                    <span>{lang === 'ar' ? material.nameAr : material.nameEn}</span>
                  </div>
                  <div className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]" translate="no">
                    {source === 'gemini_byok' ? 'Gemini BYOK' : 'Offline Rule'} · {material.resolution}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--sadeem-border)] px-5 py-3">
          <button
            type="button"
            disabled={aiStatus?.loading}
            onClick={handleRunByokGemini}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] px-3 py-1.5 font-semibold hover:bg-[var(--sadeem-elevated)] disabled:opacity-60"
          >
            {aiStatus?.loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
            )}
            <span>
              {lang === 'ar' ? 'مساعد الخامات الذكي (Gemini BYOK)' : 'AI Material Assistant (BYOK)'}
            </span>
          </button>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-3 py-1.5 text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
            >
              {t(lang, 'cancel')}
            </button>
            <button
              type="button"
              disabled={selectedProposals.length === 0}
              onClick={() => {
                onApplyAutoMap(selectedProposals.map(({ node, material }) => ({ node, material })));
                onClose();
              }}
              className="rounded-lg bg-[#4EB6F2] px-4 py-1.5 font-bold text-[#071A26] hover:bg-[#64C2F6] disabled:opacity-50"
            >
              {lang === 'ar'
                ? `تطبيق المحدد (${selectedProposals.length})`
                : `Apply Selected (${selectedProposals.length})`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ConfirmDialogProps {
  lang: LangCode;
  title: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => void;
}

export const ConfirmDestructiveModal: React.FC<ConfirmDialogProps> = ({
  lang,
  title,
  description,
  onCancel,
  onConfirm,
}) => (
  <div
    className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
    role="dialog"
    aria-modal="true"
    aria-label={title}
  >
    <div className="z-110 w-full max-w-sm rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-5 shadow-2xl space-y-4">
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 shrink-0 text-[var(--sadeem-danger)] mt-0.5" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-bold text-[var(--sadeem-text)]">{title}</h2>
          <p className="mt-1 text-xs leading-relaxed text-[var(--sadeem-muted)]">{description}</p>
        </div>
      </div>
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-[var(--sadeem-border)] px-3.5 py-1.5 text-xs font-semibold hover:bg-[var(--sadeem-elevated)]"
        >
          {t(lang, 'cancel')}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="rounded-lg bg-[var(--sadeem-danger)] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-90"
        >
          {t(lang, 'confirm')}
        </button>
      </div>
    </div>
  </div>
);

export const DiagnosticBanner: React.FC<{
  lang: LangCode;
  notice: DiagnosticNotice;
  onDismiss: () => void;
}> = ({ lang, notice, onDismiss }) => {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="fixed top-14 left-1/2 -translate-x-1/2 z-110 w-full max-w-xl rounded-xl border border-[var(--sadeem-danger)]/60 bg-[var(--sadeem-panel)] p-3.5 shadow-xl text-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="font-bold text-[var(--sadeem-danger)]">{notice.title}</div>
          <p className="text-[var(--sadeem-text)]">{notice.message}</p>
          <p className="text-[11px] text-[var(--sadeem-muted)]">{notice.nextStep}</p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t(lang, 'close')}
          className="rounded p-1 text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="font-mono-tabular text-[11px] text-[var(--sadeem-accent-text)] hover:underline"
        >
          {expanded ? 'Hide Code' : `Technical Code: ${notice.code}`}
        </button>
        <button
          type="button"
          onClick={() => navigator.clipboard?.writeText(`${notice.code}: ${notice.message}`)}
          className="text-[11px] text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
        >
          {t(lang, 'copy')}
        </button>
      </div>
      {expanded && (
        <pre dir="ltr" className="mirva-selectable mt-2 rounded bg-[var(--sadeem-base)] p-2 font-mono-tabular text-[11px]">
          {`${notice.code}\n${notice.message}\nNext: ${notice.nextStep}`}
        </pre>
      )}
    </div>
  );
};
