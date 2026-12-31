import {
  AppSettings,
  ArchitecturalHotspot,
  AudioEmitterItem,
  ColorGradeState,
  CustomLightItem,
  DesignVariantItem,
  DroneTourConfig,
  EnvironmentState,
  HistoryEntry,
  HistorySnapshot,
  HistoryState,
  InputBindingsConfig,
  LaunchScreenConfig,
  MaterialOverride,
  OutlinerColorTag,
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  PolyTier,
  PreflightIssue,
  ProjectSummary,
  SadeemProjectFile,
  SavedCameraItem,
  SavedMeasurement,
  ScatterAssetId,
  ScatterInstance,
  SceneLevelConfig,
  SceneNodeInfo,
  SectionBoxState,
  StandaloneExportPreset,
  UnitSystem,
  WorkspaceLayout,
  WorkspacePresetId,
} from '../types/sadeem';
import { DEFAULT_INPUT_BINDINGS } from './phase2Logic';
import { DEFAULT_COLOR_GRADE, WORKSPACE_PRESETS } from './phase3Logic';

export const MAX_HISTORY_ENTRIES = 50;

export function createInitialHistory(present: HistorySnapshot): HistoryState {
  return {
    past: [],
    present: {
      snapshot: present,
      labelEn: 'Initial Project State',
      labelAr: 'الحالة الابتدائية للمشروع',
      timestampIso: new Date().toISOString(),
    },
    future: [],
  };
}

export function pushHistory(
  state: HistoryState,
  nextPresent: HistorySnapshot,
  labelEn = 'Scene Edit',
  labelAr = 'تعديل في المشهد',
): HistoryState {
  const past = [...state.past, state.present];
  if (past.length > MAX_HISTORY_ENTRIES) {
    past.shift();
  }
  return {
    past,
    present: {
      snapshot: nextPresent,
      labelEn,
      labelAr,
      timestampIso: new Date().toISOString(),
    },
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

/**
 * Jumps directly to any index inside the flattened [past, present, future] timeline.
 */
export function jumpToHistoryIndex(state: HistoryState, targetIndex: number): HistoryState {
  const all: HistoryEntry[] = [...state.past, state.present, ...state.future];
  if (targetIndex < 0 || targetIndex >= all.length) return state;
  return {
    past: all.slice(0, targetIndex),
    present: all[targetIndex],
    future: all.slice(targetIndex + 1),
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
 * Serializes live editor state into the non-destructive `project.sadeem` v1.1 schema.
 */
export function buildSadeemProjectJson(params: {
  project: ProjectSummary;
  overrides: MaterialOverride[];
  placedFurniture: PlacedFurnitureItem[];
  customLights?: CustomLightItem[];
  audioEmitters?: AudioEmitterItem[];
  hotspots?: ArchitecturalHotspot[];
  measurements?: SavedMeasurement[];
  levels?: SceneLevelConfig[];
  nodes?: SceneNodeInfo[];
  environment: EnvironmentState;
  cameras: SavedCameraItem[];
  droneTour?: DroneTourConfig;
  variants: DesignVariantItem[];
  sectionBox: SectionBoxState;
  launchScreen?: LaunchScreenConfig;
  inputBindings?: InputBindingsConfig;
  eyeHeightM?: number;
  adaptiveFpsTarget?: number;
  exportPreset?: StandaloneExportPreset;
  // Phase 3 v1.2 additions
  settings?: AppSettings;
  activeWorkspace?: WorkspacePresetId;
  workspaceLayouts?: Record<WorkspacePresetId, WorkspaceLayout>;
  scatterInstances?: ScatterInstance[];
  colorGrade?: ColorGradeState;
  outlinerTags?: Record<string, OutlinerColorTag>;
  preflightIssues?: PreflightIssue[];
}): SadeemProjectFile {
  const ib = params.inputBindings ?? DEFAULT_INPUT_BINDINGS;
  const ls = params.launchScreen;
  const ep = params.exportPreset;
  const sp = params.environment.sunPath;
  const w = params.environment.weather;
  const grade = params.colorGrade ?? DEFAULT_COLOR_GRADE;
  const wsActive: WorkspacePresetId = params.activeWorkspace ?? 'paint_materials';
  const wsLayouts: Record<WorkspacePresetId, WorkspaceLayout> = params.workspaceLayouts ?? {
    paint_materials: WORKSPACE_PRESETS.paint_materials.layout,
    furnish_stage: WORKSPACE_PRESETS.furnish_stage.layout,
    arch_review: WORKSPACE_PRESETS.arch_review.layout,
    render_capture: WORKSPACE_PRESETS.render_capture.layout,
  };

  // Group scatter instances by asset_id for Godot 4.8 MultiMeshInstance3D mapping
  const scatterByAsset = new Map<ScatterAssetId, ScatterInstance[]>();
  for (const inst of params.scatterInstances ?? []) {
    const arr = scatterByAsset.get(inst.assetId) ?? [];
    arr.push(inst);
    scatterByAsset.set(inst.assetId, arr);
  }
  const scatterGroups = Array.from(scatterByAsset.entries()).map(([assetId, list]) => ({
    asset_id: assetId,
    godot_node: 'MultiMeshInstance3D' as const,
    instance_count: list.length,
    instances: list.map((i) => ({
      pos: i.position,
      yaw_deg: i.yawDeg,
      scale: i.scale,
    })),
  }));

  const pfIssues = params.preflightIssues ?? [];
  const pfErrors = pfIssues.filter((i) => i.severity === 'error').length;
  const pfWarnings = pfIssues.filter((i) => i.severity === 'warning').length;
  const pfOk = pfIssues.filter((i) => i.severity === 'ok').length;

  return {
    schema_version: '1.2',
    app: 'com.mirva.sadeem',
    project_name: params.project.name,
    source_glb: {
      path: `./${params.project.sourceGlbName}`,
      sha256: params.project.sha256,
      units: 'meters',
      up_axis: '+Y',
    },
    launch_screen: {
      title: ls?.title ?? params.project.name,
      subtitle: ls?.subtitle ?? 'Architectural Walkthrough',
      architect: ls?.architect ?? 'MIRVA Studio',
      accent: ls?.accentColor ?? '#4EB6F2',
      kiosk_idle_sec: ls?.kioskIdleSec ?? 0,
    },
    input_bindings: {
      active_glyphs: ib.activeGlyphs,
      keyboard: { ...ib.keyboard },
      mouse: {
        sensitivity: ib.mouse.sensitivity,
        zoom_speed: ib.mouse.zoomSpeed,
        invert_x: ib.mouse.invertX,
        invert_y: ib.mouse.invertY,
      },
      gamepad: {
        deadzone: ib.gamepad.deadzone,
        sensitivity: ib.gamepad.sensitivity,
        invert_x: ib.gamepad.invertX,
        invert_y: ib.gamepad.invertY,
        vibration: ib.gamepad.vibration,
      },
    },
    levels: (params.levels ?? []).map((lv) => ({
      id: lv.id,
      name: lv.nameEn,
      elevation_m: lv.elevationM,
      visible: lv.visible,
    })),
    doors: (params.nodes ?? [])
      .filter((n) => n.doorRig)
      .map((n) => ({
        node_id: n.id,
        door_type: n.doorRig!.doorType,
        slide_axis: n.doorRig!.slideAxis,
        opening_min: n.doorRig!.openingMin,
        opening_max: n.doorRig!.openingMax,
        collision: n.doorRig!.collisionPreset,
      })),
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
    custom_lights: (params.customLights ?? []).map((l) => ({
      id: l.id,
      kind: l.kind,
      name: l.name,
      position: l.position.map((v) => Number(v.toFixed(2))) as [number, number, number],
      color_temp_k: l.colorTempK,
      intensity: Number(l.intensity.toFixed(2)),
      range_m: Number(l.rangeM.toFixed(1)),
      cast_shadow: l.castShadow,
      auto_day_night: l.autoDayNight,
    })),
    audio_emitters: (params.audioEmitters ?? []).map((a) => ({
      id: a.id,
      preset: a.preset,
      name: a.name,
      position: a.position.map((v) => Number(v.toFixed(2))) as [number, number, number],
      volume_pct: a.volumePct,
      max_distance_m: a.maxDistanceM,
      indoor_lowpass_muffling: a.indoorLowPassMuffling,
    })),
    hotspots: (params.hotspots ?? []).map((h) => ({
      id: h.id,
      title_en: h.titleEn,
      title_ar: h.titleAr,
      area_m2: h.areaM2,
      material_tags: h.materialTags,
      note_en: h.noteEn,
      note_ar: h.noteAr,
      position: h.position.map((v) => Number(v.toFixed(2))) as [number, number, number],
    })),
    measurements: (params.measurements ?? []).map((m) => ({
      id: m.id,
      mode: m.mode,
      points: m.points,
      distance_m: m.distanceM,
      area_m2: m.areaM2,
    })),
    environment: {
      preset: params.environment.preset,
      sun_azimuth_deg: Math.round(params.environment.sunAzimuthDeg),
      sun_elevation_deg: Math.round(params.environment.sunElevationDeg),
      sun_path: {
        city: sp.city,
        lat: sp.lat,
        lon: sp.lon,
        month: sp.month,
        hour: Number(sp.hour.toFixed(2)),
        north_deg: Math.round(sp.northDeg),
      },
      weather: {
        clouds: Number(w.clouds.toFixed(2)),
        fog: Number(w.fog.toFixed(2)),
        rain: w.rain,
        wet_ground_sheen: w.wetGroundSheen,
        wind_strength: Number(w.windStrength.toFixed(2)),
      },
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
    walkthrough: {
      eye_height_m: Number((params.eyeHeightM ?? 1.65).toFixed(2)),
      adaptive_fps_target: params.adaptiveFpsTarget ?? 30,
    },
    cameras: params.cameras.map((c) => ({
      id: c.id,
      name: c.nameEn,
      position: c.position,
      target: c.target,
      fov: c.fov,
      preset: c.preset,
    })),
    drone_tour: {
      fps: params.droneTour?.fps ?? 30,
      resolution: params.droneTour?.resolution ?? '1920x1080',
      keyframes: (params.droneTour?.keyframes ?? []).map((k) => ({
        id: k.id,
        name: k.name,
        position: k.position,
        target: k.target,
        fov: k.fov,
        duration_sec: k.durationSec,
        ease: k.ease,
      })),
    },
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
    export_preset: {
      target: ep?.target ?? 'windows_x64',
      display_name: ep?.displayName ?? params.project.name,
      version: ep?.version ?? '1.0.0',
      default_quality: ep?.defaultQuality ?? 'balanced',
      mode: ep?.inputMode ?? 'play_only',
    },
    ui_prefs: {
      theme_mode: params.settings?.theme ?? 'auto',
      language: params.settings?.lang ?? 'ar',
      ui_scale: Number(((params.settings?.uiScalePct ?? 100) / 100).toFixed(2)),
      text_scale: Number(((params.settings?.textScalePct ?? 100) / 100).toFixed(2)),
      platform_glyphs: params.settings?.platformOverride ?? 'auto',
    },
    workspaces: {
      active: wsActive,
      layouts: wsLayouts,
    },
    scatter_groups: scatterGroups,
    adjustments: {
      enabled: grade.enabled,
      preset_id: grade.presetId,
      exposure: Number(grade.exposure.toFixed(2)),
      contrast: grade.contrast,
      highlights: grade.highlights,
      shadows: grade.shadows,
      clarity: grade.clarity,
      white_balance: grade.whiteBalance,
      tint: grade.tint,
      saturation: grade.saturation,
      vignette: grade.vignette,
    },
    outliner_tags: params.outlinerTags ?? {},
    desktop_settings: {
      graphics_backend: params.settings?.graphicsBackend ?? 'auto',
      vram_cap_gb: params.settings?.vramBudgetGb ?? 4,
      texture_cap: params.settings?.textureCap ?? '1k_safe',
      idle_fps: params.settings?.idleThrottleSec ? 12 : 60,
      portable_mode: params.settings?.portableMode ?? false,
      native_file_dialogs: params.settings?.nativeFileDialogs ?? true,
      file_association_sadeem: params.settings?.fileAssociationSadeem ?? true,
    },
    preflight_snapshot: {
      errors: pfErrors,
      warnings: pfWarnings,
      passed: pfOk,
    },
  };
}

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
  playModeActive?: boolean;
  playPauseOpen?: boolean;
  launchScreenOpen?: boolean;
  // Phase 3 additions
  commandPaletteOpen?: boolean;
  pieMenuOpen?: boolean;
  quickAddOpen?: boolean;
  modalTransformActive?: boolean;
  selectionToolActive?: boolean;
  localViewActive?: boolean;
}

export type EscapeAction =
  | 'close_command_palette'
  | 'close_pie_menu'
  | 'close_quick_add'
  | 'cancel_modal_transform'
  | 'cancel_selection_tool'
  | 'close_modal'
  | 'close_launch_screen'
  | 'toggle_play_pause'
  | 'exit_clean_capture'
  | 'cancel_eyedropper'
  | 'cancel_measure'
  | 'exit_local_view'
  | 'exit_tool_to_select'
  | 'close_settings_subpage'
  | 'close_studio_settings'
  | 'return_hub_root'
  | 'noop';

export function resolveEscapeAction(ctx: EscapeContext): EscapeAction {
  if (ctx.commandPaletteOpen) return 'close_command_palette';
  if (ctx.pieMenuOpen) return 'close_pie_menu';
  if (ctx.quickAddOpen) return 'close_quick_add';
  if (ctx.modalTransformActive) return 'cancel_modal_transform';
  if (ctx.hasOpenModal) return 'close_modal';
  if (ctx.launchScreenOpen) return 'close_launch_screen';
  if (ctx.settingsSubPageOpen) return 'close_settings_subpage';
  if (ctx.settingsOpenInStudio) return 'close_studio_settings';
  if (ctx.playModeActive) return 'toggle_play_pause';
  if (ctx.cleanCapture) return 'exit_clean_capture';
  if (ctx.screen === 'studio') {
    if (ctx.selectionToolActive) return 'cancel_selection_tool';
    if (ctx.eyedropperActive) return 'cancel_eyedropper';
    if (ctx.measureActive) return 'cancel_measure';
    if (ctx.localViewActive) return 'exit_local_view';
    if (ctx.studioMode !== 'select') return 'exit_tool_to_select';
    return 'noop';
  }
  if (ctx.screen === 'hub' && ctx.hubTab !== 'projects') {
    return 'return_hub_root';
  }
  return 'noop';
}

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
