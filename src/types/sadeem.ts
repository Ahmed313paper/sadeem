export type ThemeMode = 'dark' | 'oled' | 'light';
export type LangCode = 'ar' | 'en';
export type UnitSystem = 'm' | 'cm';
export type AppScreen = 'hub' | 'studio';
export type HubTab = 'projects' | 'materials' | 'settings' | 'about';
export type StudioMode = 'select' | 'paint' | 'furnish' | 'walk';
export type PaintScope = 'face' | 'island' | 'material_slot' | 'replace_matching';
export type TransformMode = 'translate' | 'rotate' | 'scale';
export type LightingPreset = 'day' | 'evening' | 'night';
export type TonemapMode = 'AgX' | 'ACES';
export type ProjectionMode = 'perspective' | 'orthographic';
export type BottomDockTab = 'materials' | 'furniture' | 'cameras';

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
}

export type OutlinerGroupKey =
  | 'architecture'
  | 'doors_windows'
  | 'furniture'
  | 'lights_probes'
  | 'cameras'
  | 'variants';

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
  kind: 'surface' | 'furniture' | 'none';
  nodeId?: string;
  nodeLabel?: string;
  materialSlot?: string;
  islandId?: string;
  faceIds?: number[];
  furnitureId?: string;
}

export interface MeasureState {
  active: boolean;
  pointA: [number, number, number] | null;
  pointB: [number, number, number] | null;
  distanceMeters: number | null;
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
  // Navigation & Controls
  defaultNavMode: 'revit' | 'walkthrough';
  mouseSensitivity: number;
  zoomSpeed: number;
  invertY: boolean;
  eyeHeightM: number;
  // Paths & Storage
  libraryPath: string;
  screenshotPath: string;
  autoSaveIntervalMin: 0 | 5 | 10;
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
  environment: EnvironmentState;
  sectionBox: SectionBoxState;
}

export interface HistoryState {
  past: HistorySnapshot[];
  present: HistorySnapshot;
  future: HistorySnapshot[];
}

export interface ViewportTelemetry {
  fps: number;
  vramMb: number;
  triangles: number;
  drawCalls: number;
  isSoftwareGl: boolean;
}

export interface SadeemProjectFile {
  schema_version: '1.0';
  app: 'com.mirva.sadeem';
  project_name: string;
  source_glb: {
    path: string;
    sha256: string;
    units: 'meters';
    up_axis: '+Y';
  };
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
  environment: {
    preset: LightingPreset;
    sun_azimuth_deg: number;
    sun_elevation_deg: number;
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
  cameras: Array<{
    id: string;
    name: string;
    position: [number, number, number];
    target: [number, number, number];
    fov: number;
    preset: LightingPreset;
  }>;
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
}
