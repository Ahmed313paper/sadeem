import {
  DesignVariantItem,
  EnvironmentState,
  HistorySnapshot,
  HistoryState,
  MaterialOverride,
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  PolyTier,
  ProjectSummary,
  SadeemProjectFile,
  SavedCameraItem,
  SceneNodeInfo,
  SectionBoxState,
  UnitSystem,
} from '../types/sadeem';

export const MAX_HISTORY_ENTRIES = 50;

export function createInitialHistory(present: HistorySnapshot): HistoryState {
  return {
    past: [],
    present,
    future: [],
  };
}

export function pushHistory(state: HistoryState, nextPresent: HistorySnapshot): HistoryState {
  const past = [...state.past, state.present];
  if (past.length > MAX_HISTORY_ENTRIES) {
    past.shift();
  }
  return {
    past,
    present: nextPresent,
    future: [],
  };
}

export function undoHistory(state: HistoryState): HistoryState {
  if (state.past.length === 0) return state;
  const previous = state.past[state.past.length - 1];
  const newPast = state.past.slice(0, -1);
  return {
    past: newPast,
    present: previous,
    future: [state.present, ...state.future],
  };
}

export function redoHistory(state: HistoryState): HistoryState {
  if (state.future.length === 0) return state;
  const next = state.future[0];
  const newFuture = state.future.slice(1);
  return {
    past: [...state.past, state.present],
    present: next,
    future: newFuture,
  };
}

export interface PaintRequest {
  targetNode: string;
  materialSlot: string;
  islandId?: string;
  scope: PaintScope;
  faceIds: number[];
  material: PBRMaterialItem;
  appendFaces?: boolean;
}

/**
 * Applies a non-destructive material override according to the active Paint Scope.
 * - face: affects only the specific faceIds on targetNode (merges faces when appendFaces=true)
 * - island: affects the connected sub-mesh islandId on targetNode
 * - material_slot: affects all faces of targetNode sharing that materialSlot
 * - replace_matching: replaces all overrides/slots matching materialSlot globally
 */
export function applyMaterialOverride(
  existing: MaterialOverride[],
  req: PaintRequest,
  allNodes: SceneNodeInfo[],
): MaterialOverride[] {
  const makeOverride = (
    targetNode: string,
    materialSlot: string,
    scope: PaintScope,
    faceIds: number[],
    islandId?: string,
  ): MaterialOverride => ({
    id: `ov_${targetNode}_${scope}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    targetNode,
    materialSlot,
    islandId,
    scope,
    faceIds: [...new Set(faceIds)].sort((a, b) => a - b),
    materialId: req.material.id,
    tint: '#FFFFFF',
    roughnessMult: 1.0,
    metallicMult: 1.0,
    normalStrength: req.material.normalStrength,
    emissionEnabled: Boolean(req.material.emissiveColor && (req.material.emissiveEnergy ?? 0) > 0),
    emissionColor: req.material.emissiveColor ?? '#FFD699',
    emissionEnergy: req.material.emissiveEnergy ?? 0,
    uvScale: [...req.material.defaultUvScale] as [number, number],
    uvRotationDeg: 0,
    uvOffset: [0, 0],
    triplanar: Boolean(req.material.triplanarDefault),
  });

  if (req.scope === 'replace_matching') {
    const matchingNodes = allNodes.filter((n) => n.materialSlot === req.materialSlot);
    const targetIds = new Set(matchingNodes.map((n) => n.id));
    if (targetIds.size === 0) targetIds.add(req.targetNode);

    const preserved = existing.filter((o) => !targetIds.has(o.targetNode));
    const added: MaterialOverride[] = [];
    for (const nodeId of targetIds) {
      added.push(
        makeOverride(nodeId, req.materialSlot, 'replace_matching', [0, 1, 2, 3, 4, 5]),
      );
    }
    return [...preserved, ...added];
  }

  if (req.scope === 'material_slot') {
    const filtered = existing.filter(
      (o) => !(o.targetNode === req.targetNode && o.materialSlot === req.materialSlot),
    );
    return [
      ...filtered,
      makeOverride(req.targetNode, req.materialSlot, 'material_slot', [0, 1, 2, 3, 4, 5]),
    ];
  }

  if (req.scope === 'island') {
    const islandKey = req.islandId ?? 'island_0';
    const filtered = existing.filter(
      (o) => !(o.targetNode === req.targetNode && o.scope === 'island' && o.islandId === islandKey),
    );
    return [
      ...filtered,
      makeOverride(req.targetNode, req.materialSlot, 'island', req.faceIds, islandKey),
    ];
  }

  // Scope === 'face'
  if (req.appendFaces) {
    const lastFaceMatchIndex = [...existing]
      .reverse()
      .findIndex(
        (o) =>
          o.targetNode === req.targetNode &&
          o.scope === 'face' &&
          o.materialId === req.material.id,
      );
    if (lastFaceMatchIndex !== -1) {
      const idx = existing.length - 1 - lastFaceMatchIndex;
      const merged = [...new Set([...existing[idx].faceIds, ...req.faceIds])].sort((a, b) => a - b);
      return existing.map((o, i) => (i === idx ? { ...o, faceIds: merged } : o));
    }
  }

  // Remove exact overlapping faceIds from older face-level overrides on the same node
  const faceSet = new Set(req.faceIds);
  const cleaned: MaterialOverride[] = [];
  for (const ov of existing) {
    if (ov.targetNode === req.targetNode && ov.scope === 'face') {
      const remaining = ov.faceIds.filter((f) => !faceSet.has(f));
      if (remaining.length > 0) {
        cleaned.push({ ...ov, faceIds: remaining });
      }
    } else {
      cleaned.push(ov);
    }
  }

  return [
    ...cleaned,
    makeOverride(req.targetNode, req.materialSlot, 'face', req.faceIds, req.islandId),
  ];
}

/**
 * Resolves the active MaterialOverride for a specific (nodeId, faceIndex, islandId).
 * Last matching override wins (later face overrides layer on top of slot/global overrides).
 */
export function resolveOverrideForFace(
  overrides: MaterialOverride[],
  nodeId: string,
  faceIndex: number,
  islandId?: string,
): MaterialOverride | null {
  let matched: MaterialOverride | null = null;
  for (const ov of overrides) {
    if (ov.targetNode !== nodeId) continue;
    if (ov.scope === 'material_slot' || ov.scope === 'replace_matching') {
      matched = ov;
    } else if (ov.scope === 'island') {
      if (!islandId || ov.islandId === islandId) {
        matched = ov;
      }
    } else if (ov.scope === 'face') {
      if (ov.faceIds.includes(faceIndex)) {
        matched = ov;
      }
    }
  }
  return matched;
}

/**
 * Rule-based Revit/GLB surface name auto-mapper to CC0 PBR materials.
 */
export function autoMapRevitSurface(
  surfaceName: string,
  materials: PBRMaterialItem[],
): PBRMaterialItem | null {
  const normalized = surfaceName.toLowerCase();
  let bestMatch: { mat: PBRMaterialItem; score: number } | null = null;

  for (const mat of materials) {
    for (const kw of mat.revitKeywords) {
      if (normalized.includes(kw.toLowerCase())) {
        const score = kw.length;
        if (!bestMatch || score > bestMatch.score) {
          bestMatch = { mat, score };
        }
      }
    }
  }

  return bestMatch ? bestMatch.mat : null;
}

/**
 * Analyzes triangle count against 4GB VRAM workstation budgets (Quadro M2200).
 */
export function analyzePolycount(triangles: number): PolyTier {
  if (triangles <= 25000) return 'optimal';
  if (triangles <= 85000) return 'moderate';
  return 'heavy';
}

export function formatUnitDistance(meters: number, units: UnitSystem): string {
  if (units === 'cm') {
    return `${(meters * 100).toFixed(1)} cm`;
  }
  return `${meters.toFixed(2)} m`;
}

/**
 * Strict semver comparison for `sadeem-vX.Y.Z` release tags.
 * Returns 1 if a > b, -1 if a < b, 0 if equal.
 */
export function parseSadeemVersionTag(tag: string): [number, number, number] | null {
  const match = /^sadeem-v(\d+)\.(\d+)\.(\d+)$/.exec(tag.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

export function compareSemver(a: [number, number, number], b: [number, number, number]): number {
  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return 1;
    if (a[i] < b[i]) return -1;
  }
  return 0;
}

export interface GitHubReleaseLike {
  tag_name: string;
  draft: boolean;
  prerelease: boolean;
  body?: string;
  html_url?: string;
}

export function findLatestSadeemRelease(
  releases: GitHubReleaseLike[],
  currentVersion: [number, number, number] = [1, 0, 0],
): { hasPublished: boolean; updateAvailable: boolean; latest?: GitHubReleaseLike; parsedVersion?: string } {
  const valid = releases
    .filter((r) => !r.draft && !r.prerelease)
    .map((r) => ({ release: r, semver: parseSadeemVersionTag(r.tag_name) }))
    .filter((item): item is { release: GitHubReleaseLike; semver: [number, number, number] } => item.semver !== null);

  if (valid.length === 0) {
    return { hasPublished: false, updateAvailable: false };
  }

  valid.sort((x, y) => compareSemver(y.semver, x.semver));
  const top = valid[0];
  const isNewer = compareSemver(top.semver, currentVersion) > 0;
  return {
    hasPublished: true,
    updateAvailable: isNewer,
    latest: top.release,
    parsedVersion: `V${top.semver[0]}.${top.semver[1]}.${top.semver[2]}`,
  };
}

/**
 * Serializes live editor state into the exact non-destructive `project.sadeem` v1.0 schema.
 */
export function buildSadeemProjectJson(params: {
  project: ProjectSummary;
  overrides: MaterialOverride[];
  placedFurniture: PlacedFurnitureItem[];
  environment: EnvironmentState;
  cameras: SavedCameraItem[];
  variants: DesignVariantItem[];
  sectionBox: SectionBoxState;
}): SadeemProjectFile {
  return {
    schema_version: '1.0',
    app: 'com.mirva.sadeem',
    project_name: params.project.name,
    source_glb: {
      path: `./${params.project.sourceGlbName}`,
      sha256: params.project.sha256,
      units: 'meters',
      up_axis: '+Y',
    },
    material_overrides: params.overrides.map((ov) => ({
      target_node: ov.targetNode,
      scope: ov.scope,
      face_ids: ov.faceIds,
      material_id: ov.materialId,
      tint: ov.tint,
      roughness_mult: Number(ov.roughnessMult.toFixed(2)),
      metallic_mult: Number(ov.metallicMult.toFixed(2)),
      normal_strength: Number(ov.normalStrength.toFixed(2)),
      emission: {
        enabled: ov.emissionEnabled,
        color: ov.emissionColor,
        energy: Number(ov.emissionEnergy.toFixed(2)),
      },
      uv_scale: [Number(ov.uvScale[0].toFixed(2)), Number(ov.uvScale[1].toFixed(2))],
      uv_rotation_deg: Math.round(ov.uvRotationDeg),
      uv_offset: [Number(ov.uvOffset[0].toFixed(2)), Number(ov.uvOffset[1].toFixed(2))],
      triplanar: ov.triplanar,
    })),
    placed_furniture: params.placedFurniture.map((f) => ({
      id: f.id,
      asset_id: f.catalogId,
      name: f.name,
      position: f.position.map((v) => Number(v.toFixed(3))) as [number, number, number],
      rotation_deg: f.rotationDeg.map((v) => Math.round(v)) as [number, number, number],
      scale: f.scale.map((v) => Number(v.toFixed(3))) as [number, number, number],
      snap_to_surface: f.snapToSurface,
      collision: f.collisionEnabled,
    })),
    environment: {
      preset: params.environment.preset,
      sun_azimuth_deg: Math.round(params.environment.sunAzimuthDeg),
      sun_elevation_deg: Math.round(params.environment.sunElevationDeg),
      hdri_id: params.environment.hdriId,
      tonemap: params.environment.tonemap,
      exposure: Number(params.environment.exposure.toFixed(2)),
      contrast: Number(params.environment.contrast.toFixed(2)),
      saturation: Number(params.environment.saturation.toFixed(2)),
      warmth: Number(params.environment.warmth.toFixed(2)),
      ssao: params.environment.ssao,
      glow: params.environment.glow,
      pool_water_ripples: params.environment.poolWaterRipples,
    },
    cameras: params.cameras.map((c) => ({
      id: c.id,
      name: c.nameEn,
      position: c.position,
      target: c.target,
      fov: c.fov,
      preset: c.preset,
    })),
    design_variants: params.variants.map((v) => ({
      id: v.id,
      name: v.nameEn,
      override_count: v.overrides.length,
    })),
    section_box: {
      enabled: params.sectionBox.enabled,
      min: params.sectionBox.min,
      max: params.sectionBox.max,
    },
  };
}

/**
 * Hierarchical Escape / Back navigation state machine (MIRVA guardrail #6).
 */
export interface EscapeContext {
  hasOpenModal: boolean;
  cleanCapture: boolean;
  eyedropperActive: boolean;
  measureActive: boolean;
  studioMode: 'select' | 'paint' | 'furnish' | 'walk';
  settingsOpenInStudio: boolean;
  screen: 'hub' | 'studio';
  hubTab: 'projects' | 'materials' | 'settings' | 'about';
  settingsSubPageOpen: boolean;
}

export type EscapeAction =
  | 'close_modal'
  | 'exit_clean_capture'
  | 'cancel_eyedropper'
  | 'cancel_measure'
  | 'exit_tool_to_select'
  | 'close_settings_subpage'
  | 'close_studio_settings'
  | 'return_hub_root'
  | 'noop';

export function resolveEscapeAction(ctx: EscapeContext): EscapeAction {
  if (ctx.hasOpenModal) return 'close_modal';
  if (ctx.cleanCapture) return 'exit_clean_capture';
  if (ctx.settingsSubPageOpen) return 'close_settings_subpage';
  if (ctx.settingsOpenInStudio) return 'close_studio_settings';
  if (ctx.screen === 'studio') {
    if (ctx.eyedropperActive) return 'cancel_eyedropper';
    if (ctx.measureActive) return 'cancel_measure';
    if (ctx.studioMode !== 'select') return 'exit_tool_to_select';
    return 'noop';
  }
  if (ctx.screen === 'hub' && ctx.hubTab !== 'projects') {
    return 'return_hub_root';
  }
  return 'noop';
}

/**
 * Computes honest local storage size in KB (never returns fake 0 MB if data exists).
 */
export function estimateLocalStorageBytes(): number {
  if (typeof window === 'undefined' || !window.localStorage) return 0;
  let total = 0;
  for (let i = 0; i < window.localStorage.length; i++) {
    const key = window.localStorage.key(i);
    if (!key) continue;
    const val = window.localStorage.getItem(key) ?? '';
    total += (key.length + val.length) * 2;
  }
  return total;
}

export function formatStorageSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
