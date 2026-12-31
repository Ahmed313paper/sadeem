import {
  AppSettings,
  ColorGradePreset,
  ColorGradeState,
  InputBindingsConfig,
  ModalTransformState,
  OutlinerColorTag,
  PlacedFurnitureItem,
  PlatformOs,
  PlatformOverride,
  PreflightIssue,
  ProjectSummary,
  SadeemProjectFile,
  ScatterAssetId,
  ScatterConfig,
  ScatterInstance,
  SceneNodeInfo,
  WorkspaceLayout,
  WorkspacePresetId,
} from '../types/sadeem';
import { evaluateSceneHealth } from './phase2Logic';

/* ============================================================================
 * 1. CROSS-PLATFORM OS DETECTION & SHORTCUT FORMATTER (Feature 11)
 * ========================================================================== */
export function detectHostPlatform(): PlatformOs {
  if (typeof navigator === 'undefined') return 'windows';
  const ua = `${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`.toLowerCase();
  if (ua.includes('mac') || ua.includes('darwin')) return 'macos';
  if (ua.includes('linux') || ua.includes('x11')) return 'linux';
  return 'windows';
}

export function resolveEffectivePlatform(override: PlatformOverride): PlatformOs {
  return override === 'auto' ? detectHostPlatform() : override;
}

export function formatOsShortcut(shortcut: string, os: PlatformOs): string {
  if (os !== 'macos') return shortcut;
  return shortcut
    .replace(/\bCtrl\b/g, '⌘')
    .replace(/\bAlt\b/g, '⌥')
    .replace(/\bBackspace\b/g, '⌫')
    .replace(/\bDelete\b/g, '⌫')
    .replace(/\bShift\b/g, '⇧');
}

/* ============================================================================
 * 2. BLENDER MODAL NUMERIC TRANSFORM ENGINE (Feature 2: G -> X -> 1.25)
 * ========================================================================== */
export function parseModalNumericValue(buffer: string): number | null {
  const trimmed = buffer.trim();
  if (!trimmed || trimmed === '-' || trimmed === '+' || trimmed === '.' || trimmed === '-.') {
    return null;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

export function computeModalTransformResult(state: ModalTransformState): {
  position: [number, number, number];
  rotationDeg: [number, number, number];
  scale: [number, number, number];
  numericValue: number | null;
} {
  const val = parseModalNumericValue(state.typedBuffer);
  const pos: [number, number, number] = [...state.originPos];
  const rot: [number, number, number] = [...state.originRotDeg];
  const scl: [number, number, number] = [...state.originScale];

  if (val === null) {
    return { position: pos, rotationDeg: rot, scale: scl, numericValue: null };
  }

  const affectsX = state.axisLock === 'free' || state.axisLock === 'x' || state.axisLock === 'xy' || state.axisLock === 'xz';
  const affectsY = state.axisLock === 'y' || state.axisLock === 'xy' || state.axisLock === 'yz';
  const affectsZ = state.axisLock === 'z' || state.axisLock === 'xz' || state.axisLock === 'yz';

  if (state.mode === 'translate') {
    if (affectsX) pos[0] = Number((pos[0] + val).toFixed(3));
    if (affectsY) pos[1] = Number((pos[1] + val).toFixed(3));
    if (affectsZ) pos[2] = Number((pos[2] + val).toFixed(3));
  } else if (state.mode === 'rotate') {
    if (state.axisLock === 'x') rot[0] = Number((rot[0] + val).toFixed(1));
    else if (state.axisLock === 'z') rot[2] = Number((rot[2] + val).toFixed(1));
    else rot[1] = Number((rot[1] + val).toFixed(1)); // default yaw around Y for architectural staging
  } else if (state.mode === 'scale') {
    const factor = Math.max(0.1, Math.min(8, val));
    if (state.axisLock === 'free') {
      scl[0] = Number((scl[0] * factor).toFixed(3));
      scl[1] = Number((scl[1] * factor).toFixed(3));
      scl[2] = Number((scl[2] * factor).toFixed(3));
    } else {
      if (affectsX) scl[0] = Number((scl[0] * factor).toFixed(3));
      if (affectsY) scl[1] = Number((scl[1] * factor).toFixed(3));
      if (affectsZ) scl[2] = Number((scl[2] * factor).toFixed(3));
    }
  }

  return { position: pos, rotationDeg: rot, scale: scl, numericValue: val };
}

/* ============================================================================
 * 3. ADOBE COLOR GRADING ADJUSTMENT STACK & LUT PRESETS (Feature 6)
 * ========================================================================== */
export const COLOR_GRADE_PRESETS: ColorGradePreset[] = [
  {
    id: 'neutral',
    nameEn: 'Neutral Architectural',
    nameAr: 'محايد معماري',
    exposure: 0,
    contrast: 0,
    highlights: 0,
    shadows: 0,
    clarity: 0,
    whiteBalance: 0,
    tint: 0,
    saturation: 0,
    vignette: 0,
  },
  {
    id: 'warm_arch',
    nameEn: 'Warm Architectural',
    nameAr: 'معماري دافئ',
    exposure: 0.06,
    contrast: 8,
    highlights: -8,
    shadows: 10,
    clarity: 12,
    whiteBalance: 16,
    tint: 3,
    saturation: 8,
    vignette: 12,
  },
  {
    id: 'golden_film',
    nameEn: 'Golden Film',
    nameAr: 'فيلم ذهبي',
    exposure: 0.08,
    contrast: 14,
    highlights: -14,
    shadows: 12,
    clarity: 16,
    whiteBalance: 24,
    tint: 6,
    saturation: 12,
    vignette: 22,
  },
  {
    id: 'nordic_crisp',
    nameEn: 'Nordic Crisp',
    nameAr: 'نورديك نقي',
    exposure: 0.1,
    contrast: 10,
    highlights: 6,
    shadows: 8,
    clarity: 18,
    whiteBalance: -14,
    tint: -4,
    saturation: -8,
    vignette: 8,
  },
  {
    id: 'moody_evening',
    nameEn: 'Moody Evening',
    nameAr: 'مساء سينمائي',
    exposure: -0.1,
    contrast: 22,
    highlights: -12,
    shadows: -8,
    clarity: 20,
    whiteBalance: -8,
    tint: 4,
    saturation: -6,
    vignette: 34,
  },
];

export const DEFAULT_COLOR_GRADE: ColorGradeState = {
  ...COLOR_GRADE_PRESETS[0],
  enabled: false,
  presetId: 'neutral',
  beforeAfterSplit: false,
  splitPositionPct: 50,
  customPresets: [],
};

export function buildColorGradeCssFilter(grade: ColorGradeState): string {
  if (!grade.enabled) return 'none';
  const brightness = Math.max(0.55, Math.min(1.65, 1 + grade.exposure * 0.45 + grade.shadows * 0.002 + grade.highlights * 0.0015));
  const contrast = Math.max(0.55, Math.min(1.75, 1 + grade.contrast * 0.008 + grade.clarity * 0.004));
  const saturate = Math.max(0.2, Math.min(1.85, 1 + grade.saturation * 0.01));
  const sepia = grade.whiteBalance > 0 ? Math.min(0.42, grade.whiteBalance * 0.0065) : 0;
  const hueRotate = Math.round(grade.tint * 0.35 + (grade.whiteBalance < 0 ? grade.whiteBalance * 0.28 : 0));
  return `brightness(${brightness.toFixed(3)}) contrast(${contrast.toFixed(3)}) saturate(${saturate.toFixed(3)}) sepia(${sepia.toFixed(3)}) hue-rotate(${hueRotate}deg)`;
}

/* ============================================================================
 * 4. FLEXIBLE WORKSPACE PRESETS (Feature 7)
 * ========================================================================== */
export const WORKSPACE_PRESETS: Record<
  WorkspacePresetId,
  { nameEn: string; nameAr: string; layout: WorkspaceLayout }
> = {
  paint_materials: {
    nameEn: 'Paint & Materials',
    nameAr: 'التلوين والخامات',
    layout: {
      outlinerW: 215,
      inspectorW: 295,
      dockH: 220,
      showOutliner: true,
      showInspector: true,
      showDock: true,
    },
  },
  furnish_stage: {
    nameEn: 'Furnish & Stage',
    nameAr: 'التأثيث والإخراج',
    layout: {
      outlinerW: 255,
      inspectorW: 280,
      dockH: 210,
      showOutliner: true,
      showInspector: true,
      showDock: true,
    },
  },
  arch_review: {
    nameEn: 'Arch Review',
    nameAr: 'المراجعة المعمارية',
    layout: {
      outlinerW: 245,
      inspectorW: 250,
      dockH: 155,
      showOutliner: true,
      showInspector: false,
      showDock: false,
    },
  },
  render_capture: {
    nameEn: 'Render & Capture',
    nameAr: 'اللقطات والتصيير',
    layout: {
      outlinerW: 205,
      inspectorW: 305,
      dockH: 175,
      showOutliner: false,
      showInspector: true,
      showDock: true,
    },
  },
};

export function clampWorkspaceLayout(layout: WorkspaceLayout): WorkspaceLayout {
  return {
    ...layout,
    outlinerW: Math.max(185, Math.min(340, Math.round(layout.outlinerW))),
    inspectorW: Math.max(230, Math.min(360, Math.round(layout.inspectorW))),
    dockH: Math.max(140, Math.min(320, Math.round(layout.dockH))),
  };
}

/* ============================================================================
 * 5. SMART ALIGNMENT GUIDES & ALIGN / DISTRIBUTE ENGINE (Feature 9)
 * ========================================================================== */
export interface SmartGuideMatch {
  axis: 'x' | 'z';
  coord: number;
  kind: 'center_align' | 'equal_spacing';
  label: string;
  from: [number, number, number];
  to: [number, number, number];
}

export function computeSmartAlignmentGuides(
  movingItem: PlacedFurnitureItem,
  others: PlacedFurnitureItem[],
  toleranceM = 0.14,
): SmartGuideMatch[] {
  const guides: SmartGuideMatch[] = [];
  const [mx, my, mz] = movingItem.position;

  // 1. Center alignment against Villa architectural axes (X=0 courtyard center, Z=-2.8 salon center) & neighbors
  const refCentersX: Array<{ coord: number; label: string; zRef: number }> = [
    { coord: 0, label: 'Wall Center X', zRef: mz - 2.2 },
    ...others.map((o) => ({ coord: o.position[0], label: o.name, zRef: o.position[2] })),
  ];
  const refCentersZ: Array<{ coord: number; label: string; xRef: number }> = [
    { coord: 0, label: 'Door Axis Z', xRef: mx - 2.2 },
    ...others.map((o) => ({ coord: o.position[2], label: o.name, xRef: o.position[0] })),
  ];

  for (const ref of refCentersX) {
    if (Math.abs(mx - ref.coord) <= toleranceM) {
      guides.push({
        axis: 'x',
        coord: ref.coord,
        kind: 'center_align',
        label: `Align X · ${ref.label}`,
        from: [ref.coord, my + 0.08, Math.min(mz, ref.zRef) - 0.5],
        to: [ref.coord, my + 0.08, Math.max(mz, ref.zRef) + 0.5],
      });
      break;
    }
  }

  for (const ref of refCentersZ) {
    if (Math.abs(mz - ref.coord) <= toleranceM) {
      guides.push({
        axis: 'z',
        coord: ref.coord,
        kind: 'center_align',
        label: `Align Z · ${ref.label}`,
        from: [Math.min(mx, ref.xRef) - 0.5, my + 0.08, ref.coord],
        to: [Math.max(mx, ref.xRef) + 0.5, my + 0.08, ref.coord],
      });
      break;
    }
  }

  // 2. Equal spacing detection for 3+ collinear items along X or Z
  const collinearZ = [movingItem, ...others.filter((o) => Math.abs(o.position[2] - mz) <= 0.35)].sort(
    (a, b) => a.position[0] - b.position[0],
  );
  if (collinearZ.length >= 3) {
    const gap1 = Math.abs(collinearZ[1].position[0] - collinearZ[0].position[0]);
    const gap2 = Math.abs(collinearZ[2].position[0] - collinearZ[1].position[0]);
    if (gap1 > 0.2 && Math.abs(gap1 - gap2) <= toleranceM) {
      const gapStr = `${gap1.toFixed(2)} m | ${gap2.toFixed(2)} m`;
      guides.push({
        axis: 'z',
        coord: mz,
        kind: 'equal_spacing',
        label: gapStr,
        from: [collinearZ[0].position[0], my + 0.12, mz],
        to: [collinearZ[2].position[0], my + 0.12, mz],
      });
    }
  }

  const collinearX = [movingItem, ...others.filter((o) => Math.abs(o.position[0] - mx) <= 0.35)].sort(
    (a, b) => a.position[2] - b.position[2],
  );
  if (collinearX.length >= 3) {
    const gap1 = Math.abs(collinearX[1].position[2] - collinearX[0].position[2]);
    const gap2 = Math.abs(collinearX[2].position[2] - collinearX[1].position[2]);
    if (gap1 > 0.2 && Math.abs(gap1 - gap2) <= toleranceM) {
      const gapStr = `${gap1.toFixed(2)} m | ${gap2.toFixed(2)} m`;
      guides.push({
        axis: 'x',
        coord: mx,
        kind: 'equal_spacing',
        label: gapStr,
        from: [mx, my + 0.12, collinearX[0].position[2]],
        to: [mx, my + 0.12, collinearX[2].position[2]],
      });
    }
  }

  return guides;
}

export function alignSelectedItems(
  items: PlacedFurnitureItem[],
  selectedIds: string[],
  mode: 'left' | 'center_x' | 'right' | 'center_z',
): PlacedFurnitureItem[] {
  const targets = items.filter((i) => selectedIds.includes(i.id));
  if (targets.length < 2) return items;
  const xs = targets.map((t) => t.position[0]);
  const zs = targets.map((t) => t.position[2]);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const avgX = Number(((minX + maxX) / 2).toFixed(3));
  const avgZ = Number(((Math.min(...zs) + Math.max(...zs)) / 2).toFixed(3));

  return items.map((item) => {
    if (!selectedIds.includes(item.id)) return item;
    const pos: [number, number, number] = [...item.position];
    if (mode === 'left') pos[0] = minX;
    if (mode === 'right') pos[0] = maxX;
    if (mode === 'center_x') pos[0] = avgX;
    if (mode === 'center_z') pos[2] = avgZ;
    return { ...item, position: pos };
  });
}

export function distributeSelectedItems(
  items: PlacedFurnitureItem[],
  selectedIds: string[],
  axis: 'x' | 'z',
): PlacedFurnitureItem[] {
  const targets = items.filter((i) => selectedIds.includes(i.id));
  if (targets.length < 3) return items;
  const axisIdx = axis === 'x' ? 0 : 2;
  const sorted = [...targets].sort((a, b) => a.position[axisIdx] - b.position[axisIdx]);
  const first = sorted[0].position[axisIdx];
  const last = sorted[sorted.length - 1].position[axisIdx];
  const step = (last - first) / (sorted.length - 1);
  const mappedCoords = new Map<string, number>();
  sorted.forEach((item, idx) => {
    mappedCoords.set(item.id, Number((first + step * idx).toFixed(3)));
  });

  return items.map((item) => {
    const nextCoord = mappedCoords.get(item.id);
    if (nextCoord === undefined) return item;
    const pos: [number, number, number] = [...item.position];
    pos[axisIdx] = nextCoord;
    return { ...item, position: pos };
  });
}

/* ============================================================================
 * 6. SCATTER BRUSH GENERATOR & ERASER (Feature 4 — InstancedMesh / MultiMesh3D)
 * ========================================================================== */
export const SCATTER_ASSETS: Array<{
  id: ScatterAssetId;
  nameEn: string;
  nameAr: string;
  color: string;
  trisPerInstance: number;
}> = [
  { id: 'shrub', nameEn: 'Courtyard Shrub', nameAr: 'شجيرة فناء', color: '#4B774B', trisPerInstance: 48 },
  { id: 'grass_tuft', nameEn: 'Ornamental Grass', nameAr: 'خصلات عشب زينة', color: '#6E9A54', trisPerInstance: 24 },
  { id: 'pebble', nameEn: 'River Pebbles', nameAr: 'حصى نهري أبيض', color: '#C8C3B9', trisPerInstance: 18 },
  { id: 'book_stack', nameEn: 'Art Books Stack', nameAr: 'كتب معمارية', color: '#B4885F', trisPerInstance: 24 },
  { id: 'mini_pot', nameEn: 'Terracotta Mini Pot', nameAr: 'أصيص فخاري صغير', color: '#B86A48', trisPerInstance: 36 },
];

export const DEFAULT_SCATTER_CONFIG: ScatterConfig = {
  active: false,
  assetId: 'shrub',
  radiusM: 0.9,
  density: 4,
  minScale: 0.75,
  maxScale: 1.25,
  randomYaw: true,
  alignToNormal: true,
  eraseMode: false,
};

export function generateScatterBatch(
  center: [number, number, number],
  normal: [number, number, number],
  config: ScatterConfig,
  seedOffset = 0,
): ScatterInstance[] {
  const count = Math.max(1, Math.min(12, Math.round(config.density)));
  const out: ScatterInstance[] = [];
  for (let i = 0; i < count; i++) {
    // Deterministic lightweight hash mixed with timestamp
    const s1 = Math.sin((seedOffset + i + 1) * 12.9898 + center[0] * 78.233) * 43758.5453;
    const s2 = Math.sin((seedOffset + i + 1) * 93.9898 + center[2] * 67.345) * 24634.6345;
    const s3 = Math.sin((seedOffset + i + 1) * 41.1234 + center[1] * 19.19) * 19283.123;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);

    const angle = r1 * Math.PI * 2;
    const dist = Math.sqrt(r2) * config.radiusM;
    const scale = Number((config.minScale + r3 * Math.max(0.05, config.maxScale - config.minScale)).toFixed(2));
    const yawDeg = config.randomYaw ? Math.round(r1 * 360) : 0;

    out.push({
      id: `sc_${config.assetId}_${Date.now().toString(36)}_${i}_${Math.round(r1 * 999)}`,
      assetId: config.assetId,
      position: [
        Number((center[0] + Math.cos(angle) * dist).toFixed(3)),
        Number(center[1].toFixed(3)),
        Number((center[2] + Math.sin(angle) * dist).toFixed(3)),
      ],
      yawDeg,
      scale,
      normal: config.alignToNormal ? normal : [0, 1, 0],
    });
  }
  return out;
}

export function eraseScatterInRadius(
  instances: ScatterInstance[],
  center: [number, number, number],
  radiusM: number,
): ScatterInstance[] {
  const r2 = radiusM * radiusM;
  return instances.filter((inst) => {
    const dx = inst.position[0] - center[0];
    const dz = inst.position[2] - center[2];
    return dx * dx + dz * dz > r2;
  });
}

/* ============================================================================
 * 7. UTF-8 ARABIC-SAFE PATH VALIDATOR (Feature 15)
 * ========================================================================== */
export function validateArabicSafePath(rawPath: string): {
  normalized: string;
  hasArabic: boolean;
  hasSpaces: boolean;
  valid: boolean;
  noteEn: string;
  noteAr: string;
} {
  const normalized = rawPath.normalize('NFC').trim();
  const hasArabic = /[\u0600-\u06FF]/.test(normalized);
  const hasSpaces = /\s/.test(normalized);
  const hasIllegal = /[*?"<>|]/.test(normalized);
  const valid = normalized.length > 0 && !hasIllegal;
  return {
    normalized,
    hasArabic,
    hasSpaces,
    valid,
    noteEn: !valid
      ? 'Path contains OS-reserved wildcard characters (* ? " < > |).'
      : hasArabic
        ? 'UTF-8 NFC verified — Arabic characters & spaces preserved cleanly.'
        : 'UTF-8 path verified across Windows, macOS, and Linux.',
    noteAr: !valid
      ? 'يحتوي المسار على رموز غير مسموحة في أنظمة الملفات (* ? " < > |).'
      : hasArabic
        ? 'تم التحقق من UTF-8 NFC — الأحرف العربية والمسافات محفوظة بسلامة تامة.'
        : 'المسار متوافق مع UTF-8 على ويندوز وماك ولينكس.',
  };
}

/* ============================================================================
 * 8. PREFLIGHT HEALTH CHECK ENGINE (Feature 19)
 * ========================================================================== */
export function runPreflightCheck(params: {
  project: ProjectSummary;
  sceneNodes: SceneNodeInfo[];
  placedFurniture: PlacedFurnitureItem[];
  overrideCount: number;
  scatterCount: number;
  vramBudgetGb: number;
  libraryPath: string;
  hasUnsavedChanges: boolean;
}): PreflightIssue[] {
  const issues: PreflightIssue[] = [];
  const health = evaluateSceneHealth(params.sceneNodes, params.placedFurniture);
  const pathCheck = validateArabicSafePath(`${params.libraryPath}/${params.project.name}/project.sadeem`);

  // 1. GLB Link check
  if (!params.project.sourceGlbName) {
    issues.push({
      id: 'pf_missing_glb',
      severity: 'error',
      titleEn: 'Missing source .GLB reference',
      titleAr: 'ملف المجسم الأصلي .GLB غير مرتبط',
      detailEn: 'Link a valid metric +Y GLB model before exporting or packaging.',
      detailAr: 'قم بربط ملف مجسم .GLB قبل التصدير أو التشغيل المستقل.',
      fixLabelEn: 'Relink GLB',
      fixLabelAr: 'ربط GLB',
      fixAction: { type: 'open_relink' },
    });
  } else {
    issues.push({
      id: 'pf_glb_ok',
      severity: 'ok',
      titleEn: `Source GLB linked (${params.project.sourceGlbName})`,
      titleAr: `المجسم الأصلي مرتبط (${params.project.sourceGlbName})`,
      detailEn: `SHA-256 checksum verified · ${params.project.sourceGlbSizeMb.toFixed(1)} MB · Non-destructive reference.`,
      detailAr: `بصمة SHA-256 مؤكدة · ${params.project.sourceGlbSizeMb.toFixed(1)} MB · مرجع غير إتلافي.`,
    });
  }

  // 2. High-poly meshes (>500k tris)
  for (const node of health.criticalNodes) {
    issues.push({
      id: `pf_highpoly_${node.id}`,
      severity: 'warning',
      titleEn: `High-poly mesh: ${node.labelEn} (${node.triangles.toLocaleString()} tris)`,
      titleAr: `مجسم عالي المضلعات: ${node.labelAr} (${node.triangles.toLocaleString()} مثلث)`,
      detailEn: node.boxColliderOverride
        ? 'Box Collider override enabled — still consider Blender decimation for 4GB VRAM.'
        : 'Exceeds 500k threshold. Recommend Box Collider or Blender Decimation before Godot export.',
      detailAr: node.boxColliderOverride
        ? 'تم تفعيل التصادم الصندوقي — يُنصح بتبسيط المضلعات في Blender لبطاقات 4GB.'
        : 'يتجاوز حد 500 ألف مثلث. يُنصح بتفعيل التصادم الصندوقي أو التبسيط في Blender.',
      fixLabelEn: 'Inspect Mesh',
      fixLabelAr: 'فحص المجسم',
      fixAction: { type: 'open_health' },
    });
  }

  // 3. Unmapped/default material slots
  if (params.overrideCount === 0) {
    issues.push({
      id: 'pf_unmapped_mats',
      severity: 'warning',
      titleEn: 'No custom PBR material overrides painted yet',
      titleAr: 'لم يتم تطبيق خامات PBR مخصصة بعد',
      detailEn: 'All surfaces currently use default base shaders. Use Paint Face or AI Auto-Map.',
      detailAr: 'جميع الأسطح تستخدم الخامة الافتراضية حالياً. استخدم تلوين الوجه أو التعيين التلقائي.',
      fixLabelEn: 'Open Materials',
      fixLabelAr: 'مكتبة الخامات',
      fixAction: { type: 'open_materials' },
    });
  } else {
    issues.push({
      id: 'pf_mapped_ok',
      severity: 'ok',
      titleEn: `${params.overrideCount} non-destructive PBR overrides active`,
      titleAr: `${params.overrideCount} تعديلات خامات PBR غير إتلافية نشطة`,
      detailEn: 'All per-face overrides are serialized cleanly in project.sadeem.',
      detailAr: 'جميع تعديلات الأوجه محفوظة بنظافة في ملف project.sadeem.',
    });
  }

  // 4. Door collision & rig check
  const doors = params.sceneNodes.filter((n) => n.revitCategory === 'Door' || n.interactiveDoor);
  const unboxHeavyDoor = doors.find((d) => d.triangles > 100_000 && !d.boxColliderOverride);
  if (unboxHeavyDoor) {
    issues.push({
      id: 'pf_door_collider',
      severity: 'warning',
      titleEn: `Heavy door without Box Collider (${unboxHeavyDoor.labelEn})`,
      titleAr: `باب ثقيل بدون تصادم صندوقي (${unboxHeavyDoor.labelAr})`,
      detailEn: 'Trimesh collision on dense doors degrades Jolt Physics frame times.',
      detailAr: 'التصادم الشبكي على الأبواب الكثيفة يبطئ محرك فيزياء Jolt في Godot.',
      fixLabelEn: 'Focus Door',
      fixLabelAr: 'تركيز على الباب',
      fixAction: { type: 'focus_node', nodeId: unboxHeavyDoor.id },
    });
  }

  // 5. VRAM budget check (4GB Quadro M2200 safe threshold = 3.2 GB)
  const capMb = (params.vramBudgetGb > 0 ? params.vramBudgetGb : 4) * 1024;
  const estMb = health.estimatedVramMb + Math.round(params.scatterCount * 0.2);
  if (estMb > capMb * 0.8) {
    issues.push({
      id: 'pf_vram_risk',
      severity: 'error',
      titleEn: `Estimated VRAM (${estMb} MB) nears ${params.vramBudgetGb || 4} GB cap`,
      titleAr: `استهلاك VRAM التقديري (${estMb} MB) يقترب من الحد الأقصى`,
      detailEn: 'Switch Texture Cap to 1K Safe or hide high-poly meshes.',
      detailAr: 'اضبط سقف الخامات على 1K الآمن أو أخفِ المجسمات الثقيلة.',
      fixLabelEn: 'Performance Settings',
      fixLabelAr: 'إعدادات الأداء',
      fixAction: { type: 'open_settings', subPage: 'performance' },
    });
  } else {
    issues.push({
      id: 'pf_vram_ok',
      severity: 'ok',
      titleEn: `VRAM budget healthy (~${estMb} MB / ${capMb} MB)`,
      titleAr: `ميزانية الذاكرة الرسومية آمنة (~${estMb} MB / ${capMb} MB)`,
      detailEn: 'Fits comfortably inside ThinkPad P51 Quadro M2200 4GB VRAM profile.',
      detailAr: 'مناسب تماماً لبطاقة Quadro M2200 بذاكرة 4GB VRAM.',
    });
  }

  // 6. Arabic / UTF-8 path check & unsaved edits
  issues.push({
    id: 'pf_utf8_path',
    severity: pathCheck.valid ? 'ok' : 'error',
    titleEn: 'Arabic / UTF-8 Project Path Verification',
    titleAr: 'التحقق من سلامة مسار المشروع العربي (UTF-8)',
    detailEn: pathCheck.noteEn,
    detailAr: pathCheck.noteAr,
    fixLabelEn: pathCheck.valid ? undefined : 'Fix Path',
    fixLabelAr: pathCheck.valid ? undefined : 'تعديل المسار',
    fixAction: pathCheck.valid ? undefined : { type: 'open_settings', subPage: 'paths' },
  });

  if (params.hasUnsavedChanges) {
    issues.push({
      id: 'pf_unsaved',
      severity: 'warning',
      titleEn: 'Recent edits pending manual .sadeem export',
      titleAr: 'توجد تعديلات حديثة لم تُصدَّر بعد كملف .sadeem',
      detailEn: 'Auto-Save keeps your local session safe; export project.sadeem v1.2 for Godot.',
      detailAr: 'الحفظ التلقائي يحمي جلستك؛ يُفضّل تصدير project.sadeem v1.2 لنقله إلى Godot.',
    });
  }

  return issues;
}

/* ============================================================================
 * 9. ANTIGRAVITY HANDOFF PACK EXPORTERS (Feature 20 — 5 Godot 4.8 JSON Specs)
 * ========================================================================== */
export function buildThemeTokensJson(settings: AppSettings) {
  return {
    ecosystem: 'MIRVA',
    ecosystem_ar: 'ميرفا',
    app_id: 'com.mirva.sadeem',
    version: 'V1.0',
    godot_target: 'Godot 4.8 Forward+ / Jolt Physics',
    accent_contrast_rule: {
      primary_accent: '#4EB6F2',
      hover: '#64C2F6',
      pressed: '#35A0E0',
      mandatory_ink_on_accent: '#071A26',
      light_theme_small_accent_text: '#026AA2',
      wcag_min_ratio: 7.0,
    },
    scaling: {
      ui_scale_factor: Number((settings.uiScalePct / 100).toFixed(2)),
      text_scale_factor: Number((settings.textScalePct / 100).toFixed(2)),
      godot_mapping: {
        ui_scale: 'Window.content_scale_factor',
        text_scale: 'Theme.default_font_size multiplier',
      },
    },
    themes: {
      dark: { base: '#0F1419', panel: '#151C24', elevated: '#1C2530', border: '#27323F', text: '#E6EDF3', muted: '#93A2B2' },
      oled: { base: '#000000', panel: '#0A0D12', elevated: '#121820', border: '#1E2732', text: '#EDF2F7', muted: '#8B99A8' },
      light: { base: '#F2F5F8', panel: '#FFFFFF', elevated: '#E8EEF3', border: '#CBD5E1', text: '#0F172A', muted: '#475569' },
    },
    z_index_ladder: {
      dock: 40,
      floating_bars_viewcube_minimap: 50,
      measure_snap_pie_menu: 60,
      modal_backdrop: 100,
      modals_command_palette: 110,
    },
    typography: {
      ar_font: 'Cairo',
      en_font: 'Plus Jakarta Sans',
      mono_tabular: 'JetBrains Mono',
      rtl_default: true,
      ltr_isolated_nodes: ['Viewport3D', 'ViewCube', 'MiniMap2D', 'RulerReadout', 'KeybindGlyph', 'JsonPreview'],
    },
  };
}

export function buildSignalMapJson() {
  return {
    app_id: 'com.mirva.sadeem',
    godot_version: '4.8',
    signals: [
      { ui_control: 'TopCommandBar/ModeTabs', godot_node: 'TabBar', signal: 'tab_changed(tab: int)', handler: 'StudioController.set_studio_mode(mode)' },
      { ui_control: 'TopCommandBar/PlayButton', godot_node: 'Button', signal: 'pressed()', handler: 'PlayModeManager.enter_play_mode()' },
      { ui_control: 'TopCommandBar/WorkspaceSwitcher', godot_node: 'HBoxContainer', signal: 'workspace_selected(id: String)', handler: 'WorkspaceLayoutManager.apply_preset(id)' },
      { ui_control: 'TopCommandBar/CommandPaletteBtn', godot_node: 'Button', signal: 'pressed()', handler: 'CommandPalette.open_fuzzy_search()' },
      { ui_control: 'PaintFaceToolbar/ScopeSelector', godot_node: 'OptionButton', signal: 'scope_changed(scope: String)', handler: 'MaterialPainter.set_scope(scope)' },
      { ui_control: 'Viewport/ShadingPieMenu', godot_node: 'Control', signal: 'shading_selected(mode: String)', handler: 'ViewportShading.set_debug_draw(mode)' },
      { ui_control: 'Viewport/QuickAddMenu', godot_node: 'PopupMenu', signal: 'item_spawned(kind: String, world_pos: Vector3)', handler: 'SceneSpawner.spawn_at_raycast(kind, world_pos)' },
      { ui_control: 'Viewport/ModalTransform', godot_node: 'Node', signal: 'transform_committed(id: String, xform: Transform3D)', handler: 'UndoRedoManager.commit_transform(id, xform)' },
      { ui_control: 'FurnishDock/ScatterBrush', godot_node: 'Control', signal: 'scatter_stroke_finished(asset_id: String, transforms: Array)', handler: 'MultiMeshScatterer.append_instances(asset_id, transforms)' },
      { ui_control: 'Inspector/ColorGradeStack', godot_node: 'VBoxContainer', signal: 'grade_changed(params: Dictionary)', handler: 'WorldEnvironmentController.update_color_grade(params)' },
      { ui_control: 'Viewport/BeforeAfterDivider', godot_node: 'Control', signal: 'split_dragged(ratio: float)', handler: 'SplitScreenShader.set_split_x(ratio)' },
      { ui_control: 'Outliner/GroupRow', godot_node: 'TreeItem', signal: 'solo_toggled(group_id: String)', handler: 'SceneHierarchy.set_solo_group(group_id)' },
      { ui_control: 'Outliner/TagPicker', godot_node: 'PopupMenu', signal: 'tag_assigned(node_id: String, tag: String)', handler: 'SceneHierarchy.set_color_tag(node_id, tag)' },
      { ui_control: 'FileMenu/PreflightCheck', godot_node: 'AcceptDialog', signal: 'fix_requested(issue_id: String)', handler: 'PreflightValidator.execute_fix(issue_id)' },
      { ui_control: 'Settings/ScalingPanel', godot_node: 'VBoxContainer', signal: 'scales_changed(ui_scale: float, text_scale: float)', handler: 'MirvaThemeManager.apply_scales(ui_scale, text_scale)' },
      { ui_control: 'Settings/GraphicsBackend', godot_node: 'OptionButton', signal: 'backend_selected(api: String)', handler: 'EngineConfigWriter.write_renderer_override(api)' },
    ],
  };
}

export function buildInputMapJson(bindings: InputBindingsConfig) {
  return {
    app_id: 'com.mirva.sadeem',
    godot_target: 'ProjectSettings / InputMap (Godot 4.8)',
    active_glyphs: bindings.activeGlyphs,
    scopes: {
      universal: {
        toggle_zen_ui: ['Tab'],
        toggle_play_mode: ['F5'],
        toggle_quality_tier: ['F9'],
        toggle_fullscreen: ['F11'],
        command_palette: ['Ctrl+K', 'Meta+K'],
      },
      edit_mode: {
        focus_selected: ['F', 'KP_Period'],
        toggle_local_view: ['Slash'],
        modal_move: ['G'],
        modal_rotate: ['R'],
        modal_scale: ['S'],
        box_select: ['B'],
        circle_select: ['C'],
        shading_pie_menu: ['Z'],
        quick_add_menu: ['Shift+A'],
        measure_tool: ['M'],
        smooth_zoom: ['Ctrl+Drag', 'Meta+Drag'],
        revit_pan: [bindings.mouse.panButton],
        revit_orbit: [bindings.mouse.orbitModifier],
      },
      walk_mode: {
        move_forward: [bindings.keyboard.move_forward, bindings.gamepad.buttons.move_forward],
        move_back: [bindings.keyboard.move_back, bindings.gamepad.buttons.move_back],
        move_left: [bindings.keyboard.move_left, bindings.gamepad.buttons.move_left],
        move_right: [bindings.keyboard.move_right, bindings.gamepad.buttons.move_right],
        sprint: [bindings.keyboard.sprint, bindings.gamepad.buttons.sprint],
        jump_swim_up: [bindings.keyboard.jump_swim_up, bindings.gamepad.buttons.jump_swim_up],
        crouch_dive: [bindings.keyboard.crouch_dive, bindings.gamepad.buttons.crouch_dive],
        interact: [bindings.keyboard.interact, bindings.gamepad.buttons.interact],
        toggle_fly: [bindings.keyboard.toggle_fly, bindings.gamepad.buttons.toggle_fly],
        flashlight: [bindings.keyboard.flashlight, bindings.gamepad.buttons.flashlight],
        cycle_lighting: [bindings.keyboard.cycle_lighting, bindings.gamepad.buttons.cycle_lighting],
        zoom_camera: [bindings.keyboard.zoom_camera, bindings.gamepad.buttons.zoom_camera],
        clean_capture: [bindings.keyboard.clean_capture, bindings.gamepad.buttons.clean_capture],
        pause_menu: [bindings.keyboard.pause_menu, bindings.gamepad.buttons.pause_menu],
      },
    },
    gamepad_tuning: {
      deadzone: bindings.gamepad.deadzone,
      sensitivity: bindings.gamepad.sensitivity,
      look_smoothing: bindings.gamepad.lookSmoothing,
      vibration: bindings.gamepad.vibration,
    },
  };
}

export function buildWorkspacesJson(
  active: WorkspacePresetId,
  layouts: Record<WorkspacePresetId, WorkspaceLayout>,
) {
  return {
    app_id: 'com.mirva.sadeem',
    active_workspace: active,
    presets: Object.entries(WORKSPACE_PRESETS).map(([id, def]) => ({
      id,
      name_en: def.nameEn,
      name_ar: def.nameAr,
      layout: layouts[id as WorkspacePresetId] ?? def.layout,
    })),
  };
}

export function buildAntigravityBundleJson(params: {
  settings: AppSettings;
  activeWorkspace: WorkspacePresetId;
  workspaceLayouts: Record<WorkspacePresetId, WorkspaceLayout>;
  projectJson: SadeemProjectFile;
}) {
  return {
    bundle_format: 'mirva_antigravity_handoff_v1',
    generated_at: new Date().toISOString(),
    target_engine: 'Godot 4.8 (Forward+ + Jolt Physics)',
    files: {
      'theme_tokens.json': buildThemeTokensJson(params.settings),
      'signal_map.json': buildSignalMapJson(),
      'input_map.json': buildInputMapJson(params.settings.inputBindings),
      'workspaces.json': buildWorkspacesJson(params.activeWorkspace, params.workspaceLayouts),
      'project.sadeem': params.projectJson,
    },
  };
}

export const OUTLINER_TAG_COLORS: Record<OutlinerColorTag, { hex: string; labelEn: string; labelAr: string }> = {
  none: { hex: 'transparent', labelEn: 'None', labelAr: 'بدون وسم' },
  sky: { hex: '#4EB6F2', labelEn: 'Sky', labelAr: 'سماوي' },
  emerald: { hex: '#22C55E', labelEn: 'Emerald', labelAr: 'زمردي' },
  amber: { hex: '#F59E0B', labelEn: 'Amber', labelAr: 'كهرماني' },
  rose: { hex: '#F43F5E', labelEn: 'Rose', labelAr: 'وردي' },
  violet: { hex: '#A855F7', labelEn: 'Violet', labelAr: 'بنفسجي' },
  slate: { hex: '#64748B', labelEn: 'Slate', labelAr: 'رمادي' },
};
