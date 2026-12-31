export type ThemeMode = 'auto' | 'dark' | 'oled' | 'light';
export type ResolvedThemeMode = 'dark' | 'oled' | 'light';
export type PlatformOs = 'windows' | 'macos' | 'linux';
export type PlatformOverride = 'auto' | PlatformOs;
export type LangCode = 'ar' | 'en';
export type UnitSystem = 'm' | 'cm';
export type AreaUnitSystem = 'm2' | 'ft2';
export type AppScreen = 'hub' | 'studio';
export type HubTab = 'projects' | 'materials' | 'settings' | 'about';
export type StudioMode = 'select' | 'paint' | 'furnish' | 'walk';
export type PaintScope = 'face' | 'island' | 'material_slot' | 'replace_matching';
export type TransformMode = 'translate' | 'rotate' | 'scale';
export type LightingPreset = 'morning' | 'day' | 'evening' | 'night';
export type TonemapMode = 'AgX' | 'ACES';
export type ProjectionMode = 'perspective' | 'orthographic';
export type BottomDockTab = 'materials' | 'furniture' | 'cameras';
export type FurnishSubTab = 'furniture' | 'lights' | 'audio' | 'hotspots' | 'scatter';
export type ShadingMode = 'wireframe' | 'solid' | 'material_preview' | 'rendered';
export type SelectionToolMode = 'none' | 'box' | 'circle';
export type OutlinerColorTag = 'none' | 'sky' | 'emerald' | 'amber' | 'rose' | 'violet' | 'slate';
export type WorkspacePresetId = 'paint_materials' | 'furnish_stage' | 'arch_review' | 'render_capture';
export type ScatterAssetId = 'shrub' | 'grass_tuft' | 'pebble' | 'book_stack' | 'mini_pot';
export type GraphicsBackend = 'auto' | 'vulkan' | 'd3d12' | 'metal' | 'opengl3';
export type TextureCap = '1k_safe' | '2k_balanced' | 'original';
export type VramBudgetGb = 0 | 2 | 3 | 4 | 6;
export type IdleThrottleSec = 0 | 5 | 10 | 30;

export interface ShadingOptions {
  mode: ShadingMode;
  xray: boolean;
  backfaceCulling: boolean;
}

export interface ModalTransformState {
  active: boolean;
  mode: TransformMode;
  axisLock: 'free' | 'x' | 'y' | 'z' | 'yz' | 'xz' | 'xy';
  typedBuffer: string;
  targetKind: 'furniture' | 'light' | 'hotspot';
  targetId: string;
  originPos: [number, number, number];
  originRotDeg: [number, number, number];
  originScale: [number, number, number];
}

export interface ScatterConfig {
  active: boolean;
  assetId: ScatterAssetId;
  radiusM: number;
  density: number; // 1..10 per stroke
  minScale: number;
  maxScale: number;
  randomYaw: boolean;
  alignToNormal: boolean;
  eraseMode: boolean;
}

export interface ScatterInstance {
  id: string;
  assetId: ScatterAssetId;
  position: [number, number, number];
  yawDeg: number;
  scale: number;
  normal: [number, number, number];
}

export interface ColorGradePreset {
  id: string;
  nameEn: string;
  nameAr: string;
  exposure: number; // -1..1
  contrast: number; // -50..50
  highlights: number; // -50..50
  shadows: number; // -50..50
  clarity: number; // 0..50
  whiteBalance: number; // -50..50 (cool..warm)
  tint: number; // -50..50 (green..magenta)
  saturation: number; // -50..50
  vignette: number; // 0..60
}

export interface ColorGradeState extends ColorGradePreset {
  enabled: boolean;
  presetId: string;
  beforeAfterSplit: boolean;
  splitPositionPct: number; // 10..90
  customPresets: ColorGradePreset[];
}

export interface WorkspaceLayout {
  outlinerW: number;
  inspectorW: number;
  dockH: number;
  showOutliner: boolean;
  showInspector: boolean;
  showDock: boolean;
}

export interface PreflightIssue {
  id: string;
  severity: 'error' | 'warning' | 'ok';
  titleEn: string;
  titleAr: string;
  detailEn: string;
  detailAr: string;
  fixLabelEn?: string;
  fixLabelAr?: string;
  fixAction?:
    | { type: 'focus_node'; nodeId: string }
    | { type: 'open_health' }
    | { type: 'open_materials' }
    | { type: 'open_relink' }
    | { type: 'open_settings'; subPage: SettingsSubPage };
}

export type MaterialCategoryId =
  | 'plaster_walls'
  | 'wood_parquet'
  | 'stone_marble'
  | 'concrete_asphalt'
  | 'brick_masonry'
  | 'metals'
  | 'glass_translucent'
  | 'fabrics_upholstery'
  | 'nature_ground'
  | 'water_emissive';

export type MaterialPatternType =
  | 'plaster'
  | 'microcement'
  | 'chevron_wood'
  | 'wood_planks'
  | 'fluted_wood'
  | 'marble'
  | 'travertine'
  | 'limestone'
  | 'concrete'
  | 'asphalt'
  | 'brick'
  | 'stone_split'
  | 'metal_brushed'
  | 'metal_matte'
  | 'glass'
  | 'boucle'
  | 'linen'
  | 'leather'
  | 'velvet'
  | 'rug'
  | 'grass'
  | 'foliage'
  | 'ceramic'
  | 'water'
  | 'emissive';

export interface PBRMaterialItem {
  id: string;
  nameEn: string;
  nameAr: string;
  category: MaterialCategoryId;
  resolution: '1K' | '2K';
  source: 'Poly Haven' | 'ambientCG' | 'User';
  license: 'CC0' | 'Local';
  baseColor: string;
  secondaryColor?: string;
  roughness: number;
  metalness: number;
  normalStrength: number;
  opacity?: number;
  transparent?: boolean;
  emissiveColor?: string;
  emissiveEnergy?: number;
  pattern: MaterialPatternType;
  defaultUvScale: [number, number];
  triplanarDefault?: boolean;
  revitKeywords: string[];
  vramMb: number;
}

export interface MaterialOverride {
  id: string;
  targetNode: string;
  materialSlot: string;
  islandId?: string;
  scope: PaintScope;
  faceIds: number[];
  materialId: string;
  tint: string;
  roughnessMult: number;
  metallicMult: number;
  normalStrength: number;
  emissionEnabled: boolean;
  emissionColor: string;
  emissionEnergy: number;
  uvScale: [number, number];
  uvRotationDeg: number;
  uvOffset: [number, number];
  triplanar: boolean;
}

export type PolyTier = 'optimal' | 'moderate' | 'heavy';

export interface FurnitureCatalogItem {
  id: string;
  nameEn: string;
  nameAr: string;
  categoryEn: string;
  categoryAr: string;
  source: 'Poly Haven CC0' | 'Blender GLB' | 'SketchUp Clean GLB';
  triangles: number;
  dimensionsM: [number, number, number];
  kind:
    | 'sofa'
    | 'coffee_table'
    | 'lounge_chair'
    | 'olive_pot'
    | 'floor_lamp'
    | 'dining_chair'
    | 'pool_lounger'
    | 'bookshelf'
    | 'side_table'
    | 'ceramic_planter';
  defaultMaterialId: string;
  accentColor: string;
}

export interface PlacedFurnitureItem {
  id: string;
  catalogId: string;
  name: string;
  position: [number, number, number];
  rotationDeg: [number, number, number];
  scale: [number, number, number];
  snapToSurface: boolean;
  collisionEnabled: boolean;
  triangles: number;
  visible: boolean;
  locked: boolean;
  levelId?: SceneLevelId;
}

export interface SavedCameraItem {
  id: string;
  nameEn: string;
  nameAr: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  preset: LightingPreset;
  accentHex: string;
}

export interface DesignVariantItem {
  id: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  overrides: MaterialOverride[];
}

export interface SectionBoxState {
  enabled: boolean;
  min: [number, number, number];
  max: [number, number, number];
}

export interface SunPathState {
  city: string;
  lat: number;
  lon: number;
  month: number; // 1..12
  hour: number; // 5..21
  northDeg: number; // 0..359
  playingDayAnim: boolean;
}

export interface WeatherState {
  clouds: number; // 0..1
  fog: number; // 0..1
  rain: boolean;
  wetGroundSheen: boolean;
  windStrength: number; // 0..1
}

export interface CustomLightingMood {
  id: string;
  nameEn: string;
  nameAr: string;
  environment: EnvironmentState;
}

export interface EnvironmentState {
  preset: LightingPreset;
  sunAzimuthDeg: number;
  sunElevationDeg: number;
  timeOfDayHours: number;
  hdriId: string;
  tonemap: TonemapMode;
  exposure: number;
  contrast: number;
  saturation: number;
  warmth: number;
  ssao: boolean;
  glow: boolean;
  poolWaterRipples: boolean;
  sunPath: SunPathState;
  weather: WeatherState;
}

export type OutlinerGroupKey =
  | 'architecture'
  | 'doors_windows'
  | 'furniture'
  | 'lights_probes'
  | 'cameras'
  | 'variants';

export type SceneLevelId = 'site_pool' | 'level_0' | 'level_1' | 'roof';

export interface SceneLevelConfig {
  id: SceneLevelId;
  nameEn: string;
  nameAr: string;
  elevationM: number;
  visible: boolean;
}

export type RevitCategory =
  | 'Wall'
  | 'Floor'
  | 'Roof'
  | 'Door'
  | 'Window'
  | 'Curtain Wall'
  | 'Stair'
  | 'Furniture'
  | 'Plumbing'
  | 'Foliage'
  | 'Pool'
  | 'Road'
  | 'Generic Model';

export interface DoorRigConfig {
  doorType: 'sliding' | 'hinged';
  slideAxis: 'x' | 'z';
  openingMin: number;
  openingMax: number;
  hingeSide: 'left' | 'right';
  swingAngleDeg: number;
  promptEn: string;
  promptAr: string;
  collisionPreset: 'trimesh' | 'box';
}

export interface SceneNodeInfo {
  id: string;
  labelEn: string;
  labelAr: string;
  group: OutlinerGroupKey;
  materialSlot: string;
  defaultMaterialId: string;
  vertices: number;
  triangles: number;
  visible: boolean;
  locked: boolean;
  interactiveDoor?: boolean;
  doorOpen?: boolean;
  highPolyWarning?: boolean;
  // Phase 2 Deep Revit / Blender Intelligence
  revitCategory?: RevitCategory;
  levelId?: SceneLevelId;
  dimensionsM?: [number, number, number];
  customProps?: Record<string, string>;
  boxColliderOverride?: boolean;
  markedForDecimation?: boolean;
  doorRig?: DoorRigConfig;
}

export interface ProjectSummary {
  id: string;
  name: string;
  sourceGlbName: string;
  sourceGlbSizeMb: number;
  lastModifiedIso: string;
  pinned: boolean;
  sceneType: 'villa' | 'empty';
  previewTheme: 'villa' | 'atrium' | 'courtyard' | 'empty';
  sha256: string;
}

export interface SelectedTarget {
  kind: 'surface' | 'furniture' | 'light' | 'audio' | 'hotspot' | 'none';
  nodeId?: string;
  nodeLabel?: string;
  materialSlot?: string;
  islandId?: string;
  faceIds?: number[];
  furnitureId?: string;
  lightId?: string;
  audioId?: string;
  hotspotId?: string;
}

export type MeasureMode = 'distance' | 'height' | 'area';
export type MeasureSnapKind = 'vertex' | 'midpoint' | 'perpendicular' | 'surface';

export interface SavedMeasurement {
  id: string;
  mode: MeasureMode;
  points: [number, number, number][];
  distanceM: number;
  deltaXZM: number;
  deltaYM: number;
  areaM2: number;
}

export interface MeasureState {
  active: boolean;
  mode: MeasureMode;
  areaUnit: AreaUnitSystem;
  snapEnabled: boolean;
  activeSnapKind: MeasureSnapKind | null;
  pointA: [number, number, number] | null;
  pointB: [number, number, number] | null;
  polygonPoints: [number, number, number][];
  distanceMeters: number | null;
  deltaXZ: number | null;
  deltaY: number | null;
  areaM2: number | null;
  saved: SavedMeasurement[];
}

export interface SnapConfig {
  enabled: boolean;
  floor: boolean;
  wall: boolean;
  ceiling: boolean;
  tabletop: boolean;
  wallStandoffM: number;
  gridM: 0 | 0.05 | 0.1 | 0.25 | 0.5 | 1;
  angleDeg: 0 | 15 | 45 | 90;
}

export type CustomLightKind = 'spot' | 'cove_led' | 'bollard' | 'point';

export interface CustomLightItem {
  id: string;
  kind: CustomLightKind;
  name: string;
  position: [number, number, number];
  colorTempK: number; // 2200..6500
  useHexTint: boolean;
  hexTint: string;
  intensity: number;
  rangeM: number;
  coneAngleDeg: number;
  castShadow: boolean;
  autoDayNight: boolean;
  enabled: boolean;
}

export type AudioEmitterPreset = 'pool_water' | 'birds_breeze' | 'wind' | 'distant_city' | 'custom_wav';

export interface AudioEmitterItem {
  id: string;
  preset: AudioEmitterPreset;
  name: string;
  position: [number, number, number];
  volumePct: number;
  maxDistanceM: number;
  loop: boolean;
  indoorLowPassMuffling: boolean;
  enabled: boolean;
  customFileName?: string;
}

export interface ArchitecturalHotspot {
  id: string;
  titleEn: string;
  titleAr: string;
  areaM2: number;
  materialTags: string[];
  noteEn: string;
  noteAr: string;
  position: [number, number, number];
  levelId: SceneLevelId;
}

export interface DroneKeyframe {
  id: string;
  name: string;
  position: [number, number, number];
  target: [number, number, number];
  fov: number;
  durationSec: number;
  ease: 'linear' | 'ease_in_out';
}

export interface DroneTourConfig {
  fps: 30 | 60;
  resolution: '1920x1080' | '2560x1440' | '3840x2160';
  bitratePreset: 'standard' | 'high' | 'archival';
  keyframes: DroneKeyframe[];
}

export interface LaunchScreenConfig {
  title: string;
  subtitle: string;
  architect: string;
  coverImageUrl: string;
  accentColor: string;
  showWalkthroughBtn: boolean;
  showDroneTourBtn: boolean;
  showRoomSelectBtn: boolean;
  showSettingsBtn: boolean;
  showExitBtn: boolean;
  kioskIdleSec: 0 | 30 | 60 | 120 | 300;
  kioskCycleLighting: boolean;
}

export interface StandaloneExportPreset {
  target: 'windows_x64' | 'linux_x64' | 'macos_arm64';
  displayName: string;
  version: string;
  includeLaunchScreen: boolean;
  defaultQuality: 'performance' | 'balanced' | 'high';
  inputMode: 'play_only' | 'play_and_paint';
}

export type InputGlyphStyle = 'auto' | 'keyboard' | 'xbox' | 'playstation';
export type InputDeviceKind = 'keyboard' | 'xbox' | 'playstation';

export type BindableActionId =
  | 'move_forward'
  | 'move_back'
  | 'move_left'
  | 'move_right'
  | 'sprint'
  | 'jump_swim_up'
  | 'crouch_dive'
  | 'interact'
  | 'toggle_fly'
  | 'flashlight'
  | 'cycle_lighting'
  | 'zoom_camera'
  | 'measure_tool'
  | 'play_mode'
  | 'clean_capture'
  | 'pause_menu';

export interface InputBindingsConfig {
  activeGlyphs: InputGlyphStyle;
  keyboard: Record<BindableActionId, string>;
  mouse: {
    sensitivity: number;
    zoomSpeed: number;
    invertX: boolean;
    invertY: boolean;
    panButton: 'MMB' | 'RMB';
    orbitModifier: 'Shift+MMB' | 'Alt+LMB';
  };
  gamepad: {
    deadzone: number; // 0.05..0.35
    sensitivity: number;
    invertX: boolean;
    invertY: boolean;
    vibration: boolean;
    lookSmoothing: number; // 0..0.85
    buttons: Record<BindableActionId, string>;
  };
}

export interface ArrayPreviewConfig {
  active: boolean;
  sourceFurnitureId: string;
  count: number;
  spacingM: number;
  axis: 'x' | 'z';
  fitTotalDistance: boolean;
  totalDistanceM: number;
}

export type SettingsSubPage =
  | 'performance'
  | 'navigation'
  | 'paths'
  | 'audio'
  | 'interface'
  | 'updates'
  | 'about';

export interface AppSettings {
  // Performance & Render
  qualityPreset: 'performance' | 'balanced' | 'high';
  ssao: boolean;
  glow: boolean;
  fxaa: boolean;
  shadowMapRes: 1024 | 2048;
  fpsCap: 30 | 60 | 0;
  renderScale: 75 | 100;
  adaptiveFpsGuard: boolean;
  adaptiveFpsTarget: 24 | 30 | 45;
  vramBudgetGb: VramBudgetGb;
  textureCap: TextureCap;
  idleThrottleSec: IdleThrottleSec;
  graphicsBackend: GraphicsBackend;
  // Navigation & Controls
  defaultNavMode: 'revit' | 'walkthrough';
  mouseSensitivity: number;
  zoomSpeed: number;
  invertY: boolean;
  eyeHeightM: number;
  orbitAroundSelection: boolean;
  trackpadMode: boolean;
  platformOverride: PlatformOverride;
  inputBindings: InputBindingsConfig;
  // Paths & Storage
  libraryPath: string;
  screenshotPath: string;
  autoSaveIntervalMin: 0 | 2 | 5 | 10;
  nativeFileDialogs: boolean;
  fileAssociationSadeem: boolean;
  desktopNotifications: boolean;
  portableMode: boolean;
  // Audio
  audioMasterMute: boolean;
  volFootsteps: number;
  volAmbient: number;
  volPoolWater: number;
  volDoors: number;
  volUiClicks: number;
  // Interface & System
  lang: LangCode;
  theme: ThemeMode;
  units: UnitSystem;
  uiScalePct: number;
  textScalePct: number;
  geminiApiKey: string;
  // Updates
  autoCheckUpdates: boolean;
}

export interface UpdateCheckResult {
  status: 'idle' | 'checking' | 'up_to_date' | 'none_published' | 'update_available' | 'error';
  latestVersion?: string;
  releaseNotes?: string;
  downloadUrl?: string;
  checkedAtIso?: string;
  errorCode?: string;
  errorMessage?: string;
}

export interface DiagnosticNotice {
  id: string;
  severity: 'error' | 'warning' | 'info';
  title: string;
  message: string;
  code: string;
  nextStep: string;
}

export interface HistorySnapshot {
  materialOverrides: MaterialOverride[];
  placedFurniture: PlacedFurnitureItem[];
  customLights: CustomLightItem[];
  audioEmitters: AudioEmitterItem[];
  hotspots: ArchitecturalHotspot[];
  environment: EnvironmentState;
  sectionBox: SectionBoxState;
}

export interface HistoryEntry {
  snapshot: HistorySnapshot;
  labelEn: string;
  labelAr: string;
  timestampIso: string;
}

export interface HistoryState {
  past: HistoryEntry[];
  present: HistoryEntry;
  future: HistoryEntry[];
}

export interface ViewportTelemetry {
  fps: number;
  vramMb: number;
  triangles: number;
  drawCalls: number;
  isSoftwareGl: boolean;
  cameraPos?: [number, number, number];
  cameraYawDeg?: number;
  inPool?: boolean;
  zoneLabelEn?: string;
  zoneLabelAr?: string;
  adaptiveThrottleLevel?: number; // 0 = off, 1..4 throttled
  idleEcoActive?: boolean;
}

export interface SadeemProjectFile {
  schema_version: '1.2';
  app: 'com.mirva.sadeem';
  project_name: string;
  source_glb: {
    path: string;
    sha256: string;
    units: 'meters';
    up_axis: '+Y';
  };
  launch_screen: {
    title: string;
    subtitle: string;
    architect: string;
    accent: string;
    kiosk_idle_sec: number;
  };
  input_bindings: {
    active_glyphs: InputGlyphStyle;
    keyboard: Record<string, string>;
    mouse: { sensitivity: number; zoom_speed: number; invert_x: boolean; invert_y: boolean };
    gamepad: { deadzone: number; sensitivity: number; invert_x: boolean; invert_y: boolean; vibration: boolean };
  };
  levels: Array<{ id: SceneLevelId; name: string; elevation_m: number; visible: boolean }>;
  doors: Array<{
    node_id: string;
    door_type: 'sliding' | 'hinged';
    slide_axis: 'x' | 'z';
    opening_min: number;
    opening_max: number;
    collision: 'trimesh' | 'box';
  }>;
  material_overrides: Array<{
    target_node: string;
    scope: PaintScope;
    face_ids: number[];
    material_id: string;
    tint: string;
    roughness_mult: number;
    metallic_mult: number;
    normal_strength: number;
    emission: { enabled: boolean; color: string; energy: number };
    uv_scale: [number, number];
    uv_rotation_deg: number;
    uv_offset: [number, number];
    triplanar: boolean;
  }>;
  placed_furniture: Array<{
    id: string;
    asset_id: string;
    name: string;
    position: [number, number, number];
    rotation_deg: [number, number, number];
    scale: [number, number, number];
    snap_to_surface: boolean;
    collision: boolean;
  }>;
  custom_lights: Array<{
    id: string;
    kind: CustomLightKind;
    name: string;
    position: [number, number, number];
    color_temp_k: number;
    intensity: number;
    range_m: number;
    cast_shadow: boolean;
    auto_day_night: boolean;
  }>;
  audio_emitters: Array<{
    id: string;
    preset: AudioEmitterPreset;
    name: string;
    position: [number, number, number];
    volume_pct: number;
    max_distance_m: number;
    indoor_lowpass_muffling: boolean;
  }>;
  hotspots: Array<{
    id: string;
    title_en: string;
    title_ar: string;
    area_m2: number;
    material_tags: string[];
    note_en: string;
    note_ar: string;
    position: [number, number, number];
  }>;
  measurements: Array<{
    id: string;
    mode: MeasureMode;
    points: [number, number, number][];
    distance_m: number;
    area_m2: number;
  }>;
  environment: {
    preset: LightingPreset;
    sun_azimuth_deg: number;
    sun_elevation_deg: number;
    sun_path: {
      city: string;
      lat: number;
      lon: number;
      month: number;
      hour: number;
      north_deg: number;
    };
    weather: {
      clouds: number;
      fog: number;
      rain: boolean;
      wet_ground_sheen: boolean;
      wind_strength: number;
    };
    hdri_id: string;
    tonemap: TonemapMode;
    exposure: number;
    contrast: number;
    saturation: number;
    warmth: number;
    ssao: boolean;
    glow: boolean;
    pool_water_ripples: boolean;
  };
  walkthrough: {
    eye_height_m: number;
    adaptive_fps_target: number;
  };
  cameras: Array<{
    id: string;
    name: string;
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    preset: LightingPreset;
  }>;
  drone_tour: {
    fps: 30 | 60;
    resolution: string;
    keyframes: Array<{
      id: string;
      name: string;
      position: [number, number, number];
      target: [number, number, number];
      fov: number;
      duration_sec: number;
      ease: 'linear' | 'ease_in_out';
    }>;
  };
  design_variants: Array<{
    id: string;
    name: string;
    override_count: number;
  }>;
  section_box: {
    enabled: boolean;
    min: [number, number, number];
    max: [number, number, number];
  };
  export_preset: {
    target: string;
    display_name: string;
    version: string;
    default_quality: string;
    mode: string;
  };
  ui_prefs: {
    theme_mode: ThemeMode;
    language: LangCode;
    ui_scale: number;
    text_scale: number;
    platform_glyphs: PlatformOverride;
  };
  workspaces: {
    active: WorkspacePresetId;
    layouts: Record<WorkspacePresetId, WorkspaceLayout>;
  };
  scatter_groups: Array<{
    asset_id: ScatterAssetId;
    godot_node: 'MultiMeshInstance3D';
    instance_count: number;
    instances: Array<{ pos: [number, number, number]; yaw_deg: number; scale: number }>;
  }>;
  adjustments: {
    enabled: boolean;
    preset_id: string;
    exposure: number;
    contrast: number;
    highlights: number;
    shadows: number;
    clarity: number;
    white_balance: number;
    tint: number;
    saturation: number;
    vignette: number;
  };
  outliner_tags: Record<string, OutlinerColorTag>;
  desktop_settings: {
    graphics_backend: GraphicsBackend;
    vram_cap_gb: VramBudgetGb;
    texture_cap: TextureCap;
    idle_fps: number;
    portable_mode: boolean;
    native_file_dialogs: boolean;
    file_association_sadeem: boolean;
  };
  preflight_snapshot: {
    errors: number;
    warnings: number;
    passed: number;
  };
}
