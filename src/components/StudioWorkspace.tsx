import React, { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  AlignCenterHorizontal,
  AlignEndHorizontal,
  AlignHorizontalDistributeCenter,
  AlignStartHorizontal,
  AlignVerticalDistributeCenter,
  Armchair,
  BookmarkPlus,
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Columns2,
  Command,
  Compass,
  Copy,
  DoorOpen,
  Eraser,
  Eye,
  EyeOff,
  Focus,
  Footprints,
  History,
  Layers,
  LayoutGrid,
  Leaf,
  Lightbulb,
  Lock,
  Map as MapIcon,
  MapPin,
  Monitor,
  Moon,
  MousePointer2,
  Package,
  Paintbrush,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Pipette,
  Play,
  Plus,
  Redo2,
  RotateCcw,
  Ruler,
  Scissors,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Star,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  Undo2,
  Unlock,
  Video,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  AppSettings,
  ArchitecturalHotspot,
  ArrayPreviewConfig,
  AudioEmitterItem,
  AudioEmitterPreset,
  BottomDockTab,
  ColorGradePreset,
  ColorGradeState,
  CustomLightItem,
  CustomLightKind,
  CustomLightingMood,
  DesignVariantItem,
  DoorRigConfig,
  EnvironmentState,
  FurnishSubTab,
  FurnitureCatalogItem,
  InputDeviceKind,
  LangCode,
  LightingPreset,
  MaterialCategoryId,
  MaterialOverride,
  MeasureState,
  ModalTransformState,
  OutlinerColorTag,
  OutlinerGroupKey,
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  PlatformOs,
  ProjectSummary,
  ResolvedThemeMode,
  SavedCameraItem,
  ScatterConfig,
  ScatterInstance,
  SceneLevelConfig,
  SceneLevelId,
  SceneNodeInfo,
  SectionBoxState,
  SelectedTarget,
  SelectionToolMode,
  ShadingOptions,
  SnapConfig,
  StudioMode,
  TransformMode,
  UpdateCheckResult,
  ViewportTelemetry,
  WorkspaceLayout,
  WorkspacePresetId,
} from '../types/sadeem';
import { t } from '../i18n/translations';
import { HDRI_SLOTS, MATERIAL_CATEGORIES } from '../data/materials';
import { getMaterialSwatchUrl } from '../engine/proceduralTextures';
import { analyzePolycount, resolveOverrideForFace } from '../utils/projectLogic';
import {
  computeSolarPosition,
  evaluateSceneHealth,
  kelvinToHex,
  SOLAR_CITY_PRESETS,
} from '../utils/phase2Logic';
import {
  COLOR_GRADE_PRESETS,
  DEFAULT_COLOR_GRADE,
  formatOsShortcut,
  OUTLINER_TAG_COLORS,
  SCATTER_ASSETS,
  WORKSPACE_PRESETS,
} from '../utils/phase3Logic';
import { spatialAudioEngine } from '../utils/spatialAudio';
import { SadeemIconMark } from './BrandMark';
import { Viewport3D, Viewport3DHandle } from './Viewport3D';
import { MiniMap2D } from './MiniMap2D';

interface StudioWorkspaceProps {
  viewportRef: React.RefObject<Viewport3DHandle | null>;
  lang: LangCode;
  settings: AppSettings;
  project: ProjectSummary;
  studioMode: StudioMode;
  onStudioModeChange: (m: StudioMode) => void;
  playMode: boolean;
  onEnterPlayMode: () => void;
  playPauseOpen: boolean;
  onRequestPlayPause: () => void;
  walkFlyMode: boolean;
  onToggleWalkFly: () => void;
  paintScope: PaintScope;
  onPaintScopeChange: (s: PaintScope) => void;
  eyedropperActive: boolean;
  onToggleEyedropper: () => void;
  cleanCapture: boolean;
  onToggleCleanCapture: () => void;
  zenMode: boolean;
  onToggleZenMode: () => void;
  canUndo: boolean;
  canRedo: boolean;
  historyCount: number;
  onUndo: () => void;
  onRedo: () => void;
  onOpenHistoryDrawer: () => void;
  materials: PBRMaterialItem[];
  activeMaterialId: string;
  onSelectActiveMaterial: (id: string) => void;
  favoriteMaterialIds: string[];
  recentMaterialIds: string[];
  onToggleFavoriteMaterial: (id: string) => void;
  materialOverrides: MaterialOverride[];
  onPaintSurface: (req: {
    nodeId: string;
    materialSlot: string;
    islandId?: string;
    faceIds: number[];
    materialId: string;
    appendFaces: boolean;
  }) => void;
  onUpdateActiveOverride: (overrideId: string, patch: Partial<MaterialOverride>) => void;
  onReplaceMatchingSlot: (nodeId: string, materialSlot: string, materialId: string) => void;
  onResetSurfaceToSource: (nodeId: string) => void;
  onEyedropSurface: (nodeId: string, faceIndex: number, islandId?: string) => void;
  sceneNodes: SceneNodeInfo[];
  onToggleNodeVisibility: (nodeId: string) => void;
  onToggleNodeLock: (nodeId: string) => void;
  onUpdateDoorRig: (nodeId: string, patch: Partial<DoorRigConfig>) => void;
  isolatedNodeId: string | null;
  onToggleIsolateNode: (nodeId: string) => void;
  levels: SceneLevelConfig[];
  isolatedLevelId: SceneLevelId | null;
  onToggleLevelVisibility: (lvl: SceneLevelId) => void;
  onToggleIsolateLevel: (lvl: SceneLevelId | null) => void;
  placedFurniture: PlacedFurnitureItem[];
  furnitureCatalog: FurnitureCatalogItem[];
  onPlaceFurniture: (catalogId: string, pos?: [number, number, number]) => void;
  onUpdateFurniture: (id: string, patch: Partial<PlacedFurnitureItem>) => void;
  onDuplicateFurniture: (id: string) => void;
  onRequestDeleteFurniture: (id: string) => void;
  snapConfig: SnapConfig;
  onUpdateSnapConfig: (patch: Partial<SnapConfig>) => void;
  arrayPreview: ArrayPreviewConfig | null;
  onUpdateArrayPreview: (cfg: ArrayPreviewConfig | null) => void;
  onApplyArrayCopy: () => void;
  customLights: CustomLightItem[];
  onAddCustomLight: (kind: CustomLightKind) => void;
  onUpdateCustomLight: (id: string, patch: Partial<CustomLightItem>) => void;
  onDeleteCustomLight: (id: string) => void;
  audioEmitters: AudioEmitterItem[];
  onAddAudioEmitter: (preset: AudioEmitterPreset) => void;
  onUpdateAudioEmitter: (id: string, patch: Partial<AudioEmitterItem>) => void;
  onDeleteAudioEmitter: (id: string) => void;
  hotspots: ArchitecturalHotspot[];
  onAddHotspot: () => void;
  onUpdateHotspot: (id: string, patch: Partial<ArchitecturalHotspot>) => void;
  onDeleteHotspot: (id: string) => void;
  onTriggerHotspot: (hs: ArchitecturalHotspot) => void;
  selectedTarget: SelectedTarget;
  onSelectTarget: (target: SelectedTarget) => void;
  environment: EnvironmentState;
  customMoods: CustomLightingMood[];
  onSaveCustomMood: () => void;
  onApplyCustomMood: (mood: CustomLightingMood) => void;
  onUpdateEnvironment: (patch: Partial<EnvironmentState>) => void;
  onApplyLightingPreset: (preset: LightingPreset) => void;
  onCycleLighting: () => void;
  sectionBox: SectionBoxState;
  onUpdateSectionBox: (sb: SectionBoxState) => void;
  measureState: MeasureState;
  onUpdateMeasure: (m: MeasureState) => void;
  transformMode: TransformMode;
  onTransformModeChange: (m: TransformMode) => void;
  angleSnapDeg: 15 | 45 | 90;
  onAngleSnapChange: (deg: 15 | 45 | 90) => void;
  doorOpen: boolean;
  onToggleDoor: () => void;
  savedCameras: SavedCameraItem[];
  onJumpToCamera: (cam: SavedCameraItem) => void;
  onAddCurrentCamera: () => void;
  tourPlaying: boolean;
  onToggleTour: () => void;
  designVariants: DesignVariantItem[];
  activeVariantId: string;
  onSelectVariant: (id: string) => void;
  showMiniMap: boolean;
  onToggleMiniMap: () => void;
  lastAutoSaveIso: string | null;
  telemetry: ViewportTelemetry;
  onTelemetry: (tel: ViewportTelemetry) => void;
  onGamepadStateChange: (info: { connectedName: string | null; activeDevice: InputDeviceKind }) => void;
  updateStatus: UpdateCheckResult;
  onBackToHub: () => void;
  onOpenSettingsOverlay: () => void;
  onOpenJsonModal: () => void;
  onOpenImportModal: (mode: 'glb' | 'sadeem') => void;
  onOpenPbrImportModal: () => void;
  onOpenAutoMapModal: () => void;
  onOpenSmartReloadModal: () => void;
  onOpenSceneHealthModal: () => void;
  onOpenLaunchConfigModal: () => void;
  onOpenStandaloneExportModal: () => void;
  onOpenCaptureVideoModal: () => void;
  onRequestResetOverrides: () => void;
  onSaveProjectLocal: () => void;
  onCapturePng: () => void;
  onDiagnosticError: (code: string, title: string, message: string, nextStep: string) => void;
  // Phase 3 Props
  platformOs: PlatformOs;
  resolvedTheme: ResolvedThemeMode;
  osPrefersDark: boolean;
  onCycleThemeMode: () => void;
  activeWorkspace: WorkspacePresetId;
  workspaceLayout: WorkspaceLayout;
  onSelectWorkspace: (presetId: WorkspacePresetId) => void;
  onUpdateWorkspaceLayout: (patch: Partial<WorkspaceLayout>) => void;
  onResetWorkspaceLayout: () => void;
  shading: ShadingOptions;
  onUpdateShading: (patch: Partial<ShadingOptions>) => void;
  localViewActive: boolean;
  onExitLocalView: () => void;
  selectionTool: SelectionToolMode;
  onSelectionToolChange: (mode: SelectionToolMode) => void;
  multiSelectedIds: string[];
  onMultiSelectIds: (ids: string[]) => void;
  onAlignSelected: (mode: 'left' | 'center_x' | 'right' | 'center_z') => void;
  onDistributeSelected: (axis: 'x' | 'z') => void;
  modalTransform: ModalTransformState | null;
  scatterConfig: ScatterConfig;
  onUpdateScatterConfig: (patch: Partial<ScatterConfig>) => void;
  scatterInstances: ScatterInstance[];
  onAddScatterBatch: (batch: ScatterInstance[]) => void;
  onEraseScatter: (center: [number, number, number], radiusM: number) => void;
  onClearScatter: () => void;
  colorGrade: ColorGradeState;
  onUpdateColorGrade: (patch: Partial<ColorGradeState>) => void;
  onApplyColorGradePreset: (preset: ColorGradePreset) => void;
  onSaveCustomColorGradePreset: () => void;
  outlinerTags: Record<string, OutlinerColorTag>;
  onCycleOutlinerTag: (id: string) => void;
  soloGroup: OutlinerGroupKey | null;
  onToggleSoloGroup: (group: OutlinerGroupKey) => void;
  onOpenCommandPalette: () => void;
  onOpenShadingPie: () => void;
  onOpenQuickAdd: () => void;
  onOpenPreflightModal: () => void;
  onOpenHandoffModal: () => void;
}

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = (props) => {
  const { lang, settings, studioMode, cleanCapture, zenMode, playMode } = props;

  const [openMenu, setOpenMenu] = useState<'file' | 'edit' | 'view' | 'render' | 'workspace' | null>(null);
  const [outlinerQuery, setOutlinerQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [dockTab, setDockTab] = useState<BottomDockTab>('materials');
  const [furnishSubTab, setFurnishSubTab] = useState<FurnishSubTab>('furniture');
  const [matSearch, setMatSearch] = useState('');
  const [matCategory, setMatCategory] = useState<MaterialCategoryId | 'all' | 'favorites' | 'recents'>('all');
  const [dockVisibleLimit, setDockVisibleLimit] = useState(40);
  const [previewingAudioId, setPreviewingAudioId] = useState<string | null>(null);
  const dragSplitRef = useRef<{
    kind: 'outliner' | 'inspector' | 'dock';
    startCoord: number;
    startSize: number;
  } | null>(null);

  const showOutliner = props.workspaceLayout.showOutliner;
  const showInspector = props.workspaceLayout.showInspector;
  const showDockPanel = props.workspaceLayout.showDock && !zenMode;
  const hideChrome = cleanCapture || playMode;
  const hideDock = cleanCapture || playMode || !showDockPanel || studioMode === 'walk';

  const startSplitterDrag = (
    kind: 'outliner' | 'inspector' | 'dock',
    e: React.PointerEvent<HTMLDivElement>,
  ) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    const startCoord = kind === 'dock' ? e.clientY : e.clientX;
    const startSize =
      kind === 'outliner'
        ? props.workspaceLayout.outlinerW
        : kind === 'inspector'
          ? props.workspaceLayout.inspectorW
          : props.workspaceLayout.dockH;
    dragSplitRef.current = { kind, startCoord, startSize };
  };

  const moveSplitterDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragSplitRef.current;
    if (!drag) return;
    const isRtl = lang === 'ar';
    if (drag.kind === 'dock') {
      const delta = drag.startCoord - e.clientY;
      props.onUpdateWorkspaceLayout({ dockH: drag.startSize + delta });
    } else if (drag.kind === 'outliner') {
      const delta = (e.clientX - drag.startCoord) * (isRtl ? -1 : 1);
      props.onUpdateWorkspaceLayout({ outlinerW: drag.startSize + delta });
    } else {
      const delta = (drag.startCoord - e.clientX) * (isRtl ? -1 : 1);
      props.onUpdateWorkspaceLayout({ inspectorW: drag.startSize + delta });
    }
  };

  const endSplitterDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragSplitRef.current) {
      dragSplitRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    }
  };

  const activeMaterial =
    props.materials.find((m) => m.id === props.activeMaterialId) ?? props.materials[0];

  const sceneHealth = useMemo(
    () => evaluateSceneHealth(props.sceneNodes, props.placedFurniture),
    [props.sceneNodes, props.placedFurniture],
  );

  const selectedSurfaceOverride = useMemo(() => {
    if (props.selectedTarget.kind !== 'surface' || !props.selectedTarget.nodeId) return null;
    const faceId = props.selectedTarget.faceIds?.[0] ?? 0;
    return resolveOverrideForFace(
      props.materialOverrides,
      props.selectedTarget.nodeId,
      faceId,
      props.selectedTarget.islandId,
    );
  }, [props.selectedTarget, props.materialOverrides]);

  const selectedSurfaceNode =
    props.selectedTarget.kind === 'surface' && props.selectedTarget.nodeId
      ? props.sceneNodes.find((n) => n.id === props.selectedTarget.nodeId) ?? null
      : null;

  const inspectedMaterial = useMemo(() => {
    if (selectedSurfaceOverride) {
      return props.materials.find((m) => m.id === selectedSurfaceOverride.materialId) ?? activeMaterial;
    }
    if (selectedSurfaceNode) {
      return props.materials.find((m) => m.id === selectedSurfaceNode.defaultMaterialId) ?? activeMaterial;
    }
    return activeMaterial;
  }, [selectedSurfaceOverride, selectedSurfaceNode, props.materials, activeMaterial]);

  const selectedFurniture =
    props.selectedTarget.kind === 'furniture'
      ? props.placedFurniture.find((f) => f.id === props.selectedTarget.furnitureId) ?? null
      : null;

  const selectedLight =
    props.selectedTarget.kind === 'light'
      ? props.customLights.find((l) => l.id === props.selectedTarget.lightId) ?? null
      : null;

  const selectedAudio =
    props.selectedTarget.kind === 'audio'
      ? props.audioEmitters.find((a) => a.id === props.selectedTarget.audioId) ?? null
      : null;

  const selectedHotspot =
    props.selectedTarget.kind === 'hotspot'
      ? props.hotspots.find((h) => h.id === props.selectedTarget.hotspotId) ?? null
      : null;

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    return props.materials.filter((m) => {
      if (matCategory === 'favorites' && !props.favoriteMaterialIds.includes(m.id)) return false;
      if (matCategory === 'recents' && !props.recentMaterialIds.includes(m.id)) return false;
      if (
        matCategory !== 'all' &&
        matCategory !== 'favorites' &&
        matCategory !== 'recents' &&
        m.category !== matCategory
      ) {
        return false;
      }
      if (!q) return true;
      return (
        m.nameEn.toLowerCase().includes(q) ||
        m.nameAr.includes(q) ||
        m.source.toLowerCase().includes(q)
      );
    });
  }, [props.materials, matSearch, matCategory, props.favoriteMaterialIds, props.recentMaterialIds]);

  const filteredNodesByGroup = useMemo(() => {
    const q = outlinerQuery.trim().toLowerCase();
    const map: Record<OutlinerGroupKey, SceneNodeInfo[]> = {
      architecture: [],
      doors_windows: [],
      furniture: [],
      lights_probes: [],
      cameras: [],
      variants: [],
    };
    for (const n of props.sceneNodes) {
      if (
        q &&
        !n.labelEn.toLowerCase().includes(q) &&
        !n.labelAr.includes(q) &&
        !n.id.toLowerCase().includes(q)
      ) {
        continue;
      }
      map[n.group].push(n);
    }
    return map;
  }, [props.sceneNodes, outlinerQuery]);

  const toggleGroup = (g: string) =>
    setCollapsedGroups((prev) => ({ ...prev, [g]: !prev[g] }));

  const compactNumber = (n: number) => {
    if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
    return String(n);
  };

  const mutateInspectedSurface = (patch: Partial<MaterialOverride>) => {
    if (selectedSurfaceOverride) {
      props.onUpdateActiveOverride(selectedSurfaceOverride.id, patch);
      return;
    }
    if (props.selectedTarget.kind === 'surface' && props.selectedTarget.nodeId) {
      props.onPaintSurface({
        nodeId: props.selectedTarget.nodeId,
        materialSlot: props.selectedTarget.materialSlot ?? 'Revit_Surface',
        islandId: props.selectedTarget.islandId,
        faceIds: props.selectedTarget.faceIds ?? [0],
        materialId: inspectedMaterial.id,
        appendFaces: false,
      });
    }
  };

  const updateSunPath = (patch: Partial<EnvironmentState['sunPath']>) => {
    const nextSp = { ...props.environment.sunPath, ...patch };
    const solar = computeSolarPosition(
      nextSp.lat,
      nextSp.month,
      nextSp.hour,
      nextSp.northDeg,
    );
    props.onUpdateEnvironment({
      sunPath: nextSp,
      timeOfDayHours: nextSp.hour,
      sunAzimuthDeg: solar.azimuthDeg,
      sunElevationDeg: Math.max(4, solar.elevationDeg),
    });
  };

  const hasUpdateDot = props.updateStatus.status === 'update_available';
  const solarComputed = computeSolarPosition(
    props.environment.sunPath.lat,
    props.environment.sunPath.month,
    props.environment.sunPath.hour,
    props.environment.sunPath.northDeg,
  );

  const handleToggleAudioPreview = (em: AudioEmitterItem) => {
    if (previewingAudioId === em.id) {
      spatialAudioEngine.stop();
      setPreviewingAudioId(null);
      return;
    }
    const volPct = settings.audioMasterMute
      ? 0
      : Math.max(5, Math.round(em.volumePct * (settings.volAmbient / 100)));
    spatialAudioEngine.preview(em.preset, volPct, em.indoorLowPassMuffling);
    setPreviewingAudioId(em.id);
  };

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden bg-[var(--sadeem-base)] text-[var(--sadeem-text)] mirva-ui-chrome"
      onClick={() => openMenu && setOpenMenu(null)}
    >
      {/* ===================================================================== */}
      {/* TOP COMMAND BAR (hidden in Clean Capture & Standalone Play Mode)       */}
      {/* ===================================================================== */}
      {!hideChrome && (
        <header className="relative z-50 flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-1">
          {/* Start Zone: Brand + File/Edit/View/Render + Undo/Redo/History */}
          <div className="flex shrink-0 flex-wrap items-center gap-0.5">
            <button
              type="button"
              onClick={props.onBackToHub}
              aria-label={t(lang, 'fileBackToHub')}
              title={t(lang, 'fileBackToHub')}
              className="flex items-center gap-1.5 rounded-md pe-1.5 ps-1 py-1 hover:bg-[var(--sadeem-elevated)] shrink-0"
            >
              <SadeemIconMark size={24} />
              <span className="hidden 2xl:inline text-xs font-bold tracking-tight" translate="no">
                {lang === 'ar' ? 'سديم' : 'SADEEM'}
              </span>
            </button>

            <div className="mx-0.5 h-4 w-px bg-[var(--sadeem-border)]" aria-hidden="true" />

            {(
              [
                { id: 'file', label: t(lang, 'menuFile') },
                { id: 'edit', label: t(lang, 'menuEdit') },
                { id: 'view', label: t(lang, 'menuView') },
                { id: 'render', label: t(lang, 'menuRender') },
              ] as const
            ).map((menu) => (
              <div key={menu.id} className="relative" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() => setOpenMenu((cur) => (cur === menu.id ? null : menu.id))}
                  aria-expanded={openMenu === menu.id}
                  className={`whitespace-nowrap rounded px-2 py-1 text-xs font-medium ${
                    openMenu === menu.id
                      ? 'bg-[var(--sadeem-elevated)] text-[var(--sadeem-accent-text)]'
                      : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                  }`}
                >
                  {menu.label}
                </button>

                {openMenu === menu.id && (
                  <div className="absolute start-0 top-full mt-1 z-110 w-64 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-1 shadow-xl text-xs">
                    {menu.id === 'file' && (
                      <>
                        <MenuBtn label={t(lang, 'fileBackToHub')} onClick={() => { setOpenMenu(null); props.onBackToHub(); }} />
                        <MenuBtn label={t(lang, 'fileNewProject')} shortcut="GLB/FBX" onClick={() => { setOpenMenu(null); props.onOpenImportModal('glb'); }} />
                        <MenuBtn label={t(lang, 'fileOpenProject')} shortcut=".sadeem" onClick={() => { setOpenMenu(null); props.onOpenImportModal('sadeem'); }} />
                        <MenuBtn label={t(lang, 'fileSave')} shortcut={formatOsShortcut('Ctrl+S', props.platformOs)} onClick={() => { setOpenMenu(null); props.onSaveProjectLocal(); }} />
                        <MenuBtn
                          label={lang === 'ar' ? 'إعادة التحميل الذكية (Smart Reload Diff)' : 'Smart Reload / Live Re-Import'}
                          onClick={() => { setOpenMenu(null); props.onOpenSmartReloadModal(); }}
                        />
                        <div className="my-1 border-t border-[var(--sadeem-border)]" />
                        <MenuBtn
                          label={lang === 'ar' ? 'فحص الجاهزية قبل التصدير (Preflight)' : 'Preflight Health Check'}
                          accent
                          onClick={() => { setOpenMenu(null); props.onOpenPreflightModal(); }}
                        />
                        <MenuBtn
                          label={lang === 'ar' ? 'حزمة تسليم Antigravity (Godot 4.8)' : 'Export Antigravity Handoff Pack (Godot 4.8)'}
                          accent
                          shortcut="5 JSON"
                          onClick={() => { setOpenMenu(null); props.onOpenHandoffModal(); }}
                        />
                        <div className="my-1 border-t border-[var(--sadeem-border)]" />
                        <MenuBtn
                          label={lang === 'ar' ? 'تخصيص شاشة الإطلاق والكيوسك' : 'Customize Launch Screen & Kiosk'}
                          onClick={() => { setOpenMenu(null); props.onOpenLaunchConfigModal(); }}
                        />
                        <MenuBtn
                          label={lang === 'ar' ? 'تصدير تطبيق مستقل (.exe Preset)' : 'Export Standalone App (.exe Preset)'}
                          onClick={() => { setOpenMenu(null); props.onOpenStandaloneExportModal(); }}
                        />
                        <MenuBtn
                          label={t(lang, 'fileInspectJson')}
                          shortcut="v1.2"
                          onClick={() => { setOpenMenu(null); props.onOpenJsonModal(); }}
                        />
                      </>
                    )}
                    {menu.id === 'edit' && (
                      <>
                        <MenuBtn label={t(lang, 'editUndo')} shortcut={formatOsShortcut('Ctrl+Z', props.platformOs)} disabled={!props.canUndo} onClick={() => { setOpenMenu(null); props.onUndo(); }} />
                        <MenuBtn label={t(lang, 'editRedo')} shortcut={formatOsShortcut('Ctrl+Y', props.platformOs)} disabled={!props.canRedo} onClick={() => { setOpenMenu(null); props.onRedo(); }} />
                        <MenuBtn
                          label={lang === 'ar' ? `سجل التعديلات (${props.historyCount} خطوة)` : `History Stack (${props.historyCount} steps)`}
                          onClick={() => { setOpenMenu(null); props.onOpenHistoryDrawer(); }}
                        />
                        <MenuBtn
                          label={lang === 'ar' ? 'لوحة الأوامر السريعة' : 'Command Palette'}
                          shortcut={formatOsShortcut('Ctrl+K', props.platformOs)}
                          onClick={() => { setOpenMenu(null); props.onOpenCommandPalette(); }}
                        />
                        <div className="my-1 border-t border-[var(--sadeem-border)]" />
                        <MenuBtn label={t(lang, 'editAutoMap')} onClick={() => { setOpenMenu(null); props.onOpenAutoMapModal(); }} />
                        <MenuBtn label={t(lang, 'editResetOverrides')} danger onClick={() => { setOpenMenu(null); props.onRequestResetOverrides(); }} />
                      </>
                    )}
                    {menu.id === 'view' && (
                      <>
                        <MenuBtn label={t(lang, 'viewToggleOutliner')} onClick={() => { setOpenMenu(null); props.onUpdateWorkspaceLayout({ showOutliner: !showOutliner }); }} />
                        <MenuBtn label={t(lang, 'viewToggleInspector')} onClick={() => { setOpenMenu(null); props.onUpdateWorkspaceLayout({ showInspector: !showInspector }); }} />
                        <MenuBtn label={t(lang, 'viewToggleDock')} shortcut="Tab" onClick={() => { setOpenMenu(null); props.onToggleZenMode(); }} />
                        <MenuBtn
                          label={lang === 'ar' ? 'قائمة التظليل الدائرية (Shading Pie)' : 'Shading Pie Menu'}
                          shortcut="Z"
                          onClick={() => { setOpenMenu(null); props.onOpenShadingPie(); }}
                        />
                        <MenuBtn
                          label={lang === 'ar' ? 'خريطة المسقط المصغرة (Mini-Map 2D)' : 'Toggle 2D Floor Plan Mini-Map'}
                          onClick={() => { setOpenMenu(null); props.onToggleMiniMap(); }}
                        />
                        <MenuBtn
                          label={lang === 'ar' ? 'تقرير المجسم وحارس المضلعات' : 'Scene Health & Model Report'}
                          onClick={() => { setOpenMenu(null); props.onOpenSceneHealthModal(); }}
                        />
                        <div className="my-1 border-t border-[var(--sadeem-border)]" />
                        <MenuBtn label={t(lang, 'viewCleanCapture')} shortcut="P" onClick={() => { setOpenMenu(null); props.onToggleCleanCapture(); }} />
                        <MenuBtn label={t(lang, 'viewResetCamera')} onClick={() => { setOpenMenu(null); props.viewportRef.current?.resetCameraHome(); }} />
                      </>
                    )}
                    {menu.id === 'render' && (
                      <>
                        <MenuBtn
                          label={lang === 'ar' ? 'التقاط 2× PNG وطابور فيديو الدرون' : 'High-Res PNG & Drone Video Queue'}
                          accent
                          onClick={() => { setOpenMenu(null); props.onOpenCaptureVideoModal(); }}
                        />
                        <MenuBtn
                          label={lang === 'ar' ? 'طبقات تصحيح الألوان ومقارنة قبل/بعد' : 'Color Grading & Before/After Split'}
                          accent
                          onClick={() => {
                            setOpenMenu(null);
                            props.onSelectTarget({ kind: 'none' });
                            props.onUpdateWorkspaceLayout({ showInspector: true });
                            props.onUpdateColorGrade({ enabled: true, beforeAfterSplit: !props.colorGrade.beforeAfterSplit });
                          }}
                        />
                        <MenuBtn label={t(lang, 'renderScreenshot')} shortcut="PNG" onClick={() => { setOpenMenu(null); props.onCapturePng(); }} />
                        <MenuBtn label={t(lang, 'renderPlayTour')} onClick={() => { setOpenMenu(null); props.onToggleTour(); }} />
                        <MenuBtn
                          label={lang === 'ar' ? 'إعداد العرض التلقائي (Auto-Kiosk)' : 'Auto-Kiosk Exhibition Mode'}
                          onClick={() => { setOpenMenu(null); props.onOpenLaunchConfigModal(); }}
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Feature 7: Workspace Preset Switcher Dropdown */}
            <div className="relative hidden lg:block ms-1" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                onClick={() => setOpenMenu((cur) => (cur === 'workspace' ? null : 'workspace'))}
                className="flex items-center gap-1 rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 text-[11px] font-semibold text-[var(--sadeem-text)] hover:border-[#4EB6F2]"
                title={lang === 'ar' ? 'تبديل مساحة العمل' : 'Switch Workspace Preset'}
              >
                <LayoutGrid className="h-3 w-3 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                <span className="max-w-[110px] truncate">
                  {lang === 'ar'
                    ? WORKSPACE_PRESETS[props.activeWorkspace].nameAr
                    : WORKSPACE_PRESETS[props.activeWorkspace].nameEn}
                </span>
                <ChevronDown className="h-3 w-3 opacity-60" aria-hidden="true" />
              </button>
              {openMenu === 'workspace' && (
                <div className="absolute start-0 top-full mt-1 z-110 w-56 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-1 shadow-xl text-xs">
                  {(Object.keys(WORKSPACE_PRESETS) as WorkspacePresetId[]).map((wsId) => {
                    const def = WORKSPACE_PRESETS[wsId];
                    const active = props.activeWorkspace === wsId;
                    return (
                      <button
                        key={wsId}
                        type="button"
                        onClick={() => {
                          props.onSelectWorkspace(wsId);
                          setOpenMenu(null);
                        }}
                        className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-start ${
                          active
                            ? 'bg-[#4EB6F2] text-[#071A26] font-bold'
                            : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                        }`}
                      >
                        <span className="truncate">{lang === 'ar' ? def.nameAr : def.nameEn}</span>
                      </button>
                    );
                  })}
                  <div className="my-1 border-t border-[var(--sadeem-border)]" />
                  <MenuBtn
                    label={lang === 'ar' ? 'إعادة ضبط تخطيط المساحة' : 'Reset Workspace Layout'}
                    onClick={() => {
                      props.onResetWorkspaceLayout();
                      setOpenMenu(null);
                    }}
                  />
                </div>
              )}
            </div>

            {/* Undo / Redo / History Drawer */}
            <div className="hidden xl:flex items-center gap-0.5 ms-0.5">
              <button
                type="button"
                disabled={!props.canUndo}
                onClick={props.onUndo}
                aria-label={t(lang, 'editUndo')}
                title={`${t(lang, 'editUndo')} (${formatOsShortcut('Ctrl+Z', props.platformOs)})`}
                className="flex h-7 w-7 items-center justify-center rounded text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)] disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!props.canRedo}
                onClick={props.onRedo}
                aria-label={t(lang, 'editRedo')}
                title={`${t(lang, 'editRedo')} (${formatOsShortcut('Ctrl+Y', props.platformOs)})`}
                className="flex h-7 w-7 items-center justify-center rounded text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)] disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={props.onOpenHistoryDrawer}
                aria-label={lang === 'ar' ? 'سجل التعديلات' : 'History Stack'}
                title={lang === 'ar' ? 'سجل التعديلات (50 خطوة)' : 'History Stack (50 steps)'}
                className="flex h-7 w-7 items-center justify-center rounded text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
              >
                <History className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Center Zone: Primary Mode Switcher + Standalone Play Mode [F5] */}
          <div className="flex shrink-0 flex-wrap items-center gap-1.5">
            <div
              role="tablist"
              aria-label="Studio Mode"
              className="flex items-center gap-0.5 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-0.5"
            >
              {(
                [
                  { id: 'select', label: t(lang, 'modeSelect'), icon: MousePointer2 },
                  { id: 'paint', label: t(lang, 'modePaint'), icon: Paintbrush },
                  { id: 'furnish', label: t(lang, 'modeFurnish'), icon: Armchair },
                  { id: 'walk', label: t(lang, 'modeWalk'), icon: Footprints },
                ] as Array<{ id: StudioMode; label: string; icon: React.ComponentType<{ className?: string }> }>
              ).map((mode) => {
                const Icon = mode.icon;
                const active = studioMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      props.onStudioModeChange(mode.id);
                      if (mode.id === 'furnish') setDockTab('furniture');
                      if (mode.id === 'paint') setDockTab('materials');
                    }}
                    className={`flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-xs font-semibold ${
                      active
                        ? 'bg-[#4EB6F2] text-[#071A26]'
                        : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Feature 1: Standalone Play Mode [F5] */}
            <button
              type="button"
              onClick={props.onEnterPlayMode}
              title={lang === 'ar' ? 'وضع العرض التفاعلي (F5)' : 'Standalone Play Mode (F5)'}
              className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#35A0E0] bg-[#4EB6F2] px-2.5 py-1 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{lang === 'ar' ? 'تشغيل العرض' : 'Play'}</span>
              <span dir="ltr" className="hidden xl:inline font-mono-tabular text-[10px] opacity-75">
                F5
              </span>
            </button>
          </div>

          {/* End Zone: 4 Moods, Section, Ruler, MiniMap, Capture, Health Pill, FPS, Settings */}
          <div className="flex shrink-0 flex-wrap items-center gap-1">
            {/* Feature 18: 4 Saved Lighting Moods */}
            <div className="hidden lg:flex items-center rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-0.5">
              {(
                [
                  { id: 'morning', icon: Sunrise, label: lang === 'ar' ? 'صباح' : 'Morning' },
                  { id: 'day', icon: Sun, label: t(lang, 'lightDay') },
                  { id: 'evening', icon: Sunset, label: t(lang, 'lightEvening') },
                  { id: 'night', icon: Moon, label: t(lang, 'lightNight') },
                ] as const
              ).map((lt) => {
                const Icon = lt.icon;
                const active = props.environment.preset === lt.id;
                return (
                  <button
                    key={lt.id}
                    type="button"
                    onClick={() => props.onApplyLightingPreset(lt.id)}
                    aria-label={lt.label}
                    title={lt.label}
                    className={`flex h-6 w-6 items-center justify-center rounded ${
                      active
                        ? 'bg-[#4EB6F2] text-[#071A26]'
                        : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => props.onUpdateSectionBox({ ...props.sectionBox, enabled: !props.sectionBox.enabled })}
              aria-label={t(lang, 'sectionBox')}
              title={t(lang, 'sectionBox')}
              className={`flex h-7 w-7 items-center justify-center rounded-md border ${
                props.sectionBox.enabled
                  ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                  : 'border-transparent text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
              }`}
            >
              <Scissors className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() =>
                props.onUpdateMeasure({
                  ...props.measureState,
                  active: !props.measureState.active,
                  pointA: null,
                  pointB: null,
                  polygonPoints: [],
                  distanceMeters: null,
                  deltaXZ: null,
                  deltaY: null,
                  areaM2: null,
                })
              }
              aria-label={t(lang, 'measureTool')}
              title={`${t(lang, 'measureTool')} (M)`}
              className={`flex h-7 w-7 items-center justify-center rounded-md border ${
                props.measureState.active
                  ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                  : 'border-transparent text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
              }`}
            >
              <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={props.onToggleMiniMap}
              aria-label={lang === 'ar' ? 'خريطة المسقط 2D' : '2D Mini-Map'}
              title={lang === 'ar' ? 'خريطة المسقط 2D' : '2D Mini-Map'}
              className={`flex h-7 w-7 items-center justify-center rounded-md border ${
                props.showMiniMap
                  ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                  : 'border-transparent text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={props.onOpenCaptureVideoModal}
              aria-label={lang === 'ar' ? 'التقاط PNG وطابور الفيديو' : 'Capture & Video Queue'}
              title={lang === 'ar' ? 'التقاط 2× PNG وفيديو الدرون' : 'High-Res PNG & Video Queue'}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {/* Feature 10: Scene Health Pill */}
            <button
              type="button"
              onClick={props.onOpenSceneHealthModal}
              title={lang === 'ar' ? 'حارس المضلعات وصحة المشهد' : 'Polycount Guard & Scene Health'}
              className={`hidden xl:flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold ${
                sceneHealth.status === 'heavy'
                  ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                  : sceneHealth.status === 'moderate'
                    ? 'border-[#4EB6F2]/50 bg-[#4EB6F2]/15 text-[#026AA2] dark:text-[#4EB6F2]'
                    : 'border-emerald-500/45 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
              }`}
            >
              <Activity className="h-3 w-3" aria-hidden="true" />
              <span className="capitalize">
                {sceneHealth.status === 'heavy'
                  ? lang === 'ar'
                    ? 'ثقيل'
                    : 'Heavy'
                  : sceneHealth.status === 'moderate'
                    ? lang === 'ar'
                      ? 'متوسط'
                      : 'Moderate'
                    : lang === 'ar'
                      ? 'مثالي'
                      : 'Optimal'}
              </span>
            </button>

            {/* Feature 8: Command Palette Trigger */}
            <button
              type="button"
              onClick={props.onOpenCommandPalette}
              aria-label={lang === 'ar' ? 'لوحة الأوامر السريعة' : 'Command Palette'}
              title={
                lang === 'ar'
                  ? `لوحة الأوامر السريعة (${formatOsShortcut('Ctrl+K', props.platformOs)})`
                  : `Command Palette (${formatOsShortcut('Ctrl+K', props.platformOs)})`
              }
              className="hidden md:flex items-center gap-1 rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 text-[11px] font-semibold text-[var(--sadeem-muted)] hover:border-[#4EB6F2] hover:text-[var(--sadeem-text)]"
            >
              <Command className="h-3 w-3 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
              <span dir="ltr" translate="no" className="font-mono-tabular text-[10px]">
                {formatOsShortcut('Ctrl+K', props.platformOs)}
              </span>
            </button>

            {/* Live FPS / VRAM / ECO Idle Throttle readout (LTR) */}
            <div
              dir="ltr"
              translate="no"
              className="hidden 2xl:flex items-center gap-1.5 rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 font-mono-tabular text-[11px] text-[var(--sadeem-muted)]"
            >
              <span className="text-[var(--sadeem-text)]">{props.telemetry.fps} FPS</span>
              {props.telemetry.idleEcoActive && (
                <span className="rounded bg-emerald-500/20 px-1 text-[9px] font-bold text-emerald-400">ECO</span>
              )}
              <span aria-hidden="true">·</span>
              <span>{props.telemetry.vramMb} MB</span>
              {(props.telemetry.adaptiveThrottleLevel ?? 0) > 0 && (
                <span className="text-amber-400">· Guard L{props.telemetry.adaptiveThrottleLevel}</span>
              )}
            </div>

            {/* Feature 12: Quick Theme Cycle (Auto OS / Dark / OLED / Light) */}
            <button
              type="button"
              onClick={props.onCycleThemeMode}
              aria-label={lang === 'ar' ? 'تبديل السمة' : 'Cycle Theme Mode'}
              title={
                settings.theme === 'auto'
                  ? lang === 'ar'
                    ? `سمة تلقائية (${props.osPrefersDark ? 'داكن' : 'فاتح'})`
                    : `Auto OS (${props.osPrefersDark ? 'Dark' : 'Light'})`
                  : `Theme: ${settings.theme.toUpperCase()}`
              }
              className="hidden sm:flex h-7 w-7 items-center justify-center rounded-md text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
            >
              {settings.theme === 'auto' ? (
                <Monitor className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
              ) : props.resolvedTheme === 'light' ? (
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => props.onUpdateWorkspaceLayout({ showOutliner: !showOutliner })}
              aria-label={t(lang, 'viewToggleOutliner')}
              className={`flex h-7 w-7 items-center justify-center rounded-md ${
                showOutliner ? 'text-[var(--sadeem-accent-text)]' : 'text-[var(--sadeem-muted)]'
              } hover:bg-[var(--sadeem-elevated)]`}
            >
              <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => props.onUpdateWorkspaceLayout({ showInspector: !showInspector })}
              aria-label={t(lang, 'viewToggleInspector')}
              className={`flex h-7 w-7 items-center justify-center rounded-md ${
                showInspector ? 'text-[var(--sadeem-accent-text)]' : 'text-[var(--sadeem-muted)]'
              } hover:bg-[var(--sadeem-elevated)]`}
            >
              <PanelRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={props.onOpenSettingsOverlay}
              aria-label={t(lang, 'navSettings')}
              className="relative flex h-7 w-7 items-center justify-center rounded-md text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              {hasUpdateDot && (
                <span className="absolute top-1 end-1 h-2 w-2 rounded-full bg-red-500" />
              )}
            </button>
          </div>
        </header>
      )}

      {/* ===================================================================== */}
      {/* MIDDLE WORKSPACE ROW: Outliner + 3D Viewport (>=70%) + Inspector       */}
      {/* ===================================================================== */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT COLLAPSIBLE PANEL — OUTLINER + LEVELS ISOLATION (Feature 16) */}
        {!hideChrome && showOutliner && studioMode !== 'walk' && (
          <aside
            style={{ width: props.workspaceLayout.outlinerW }}
            className="flex max-w-[26vw] min-w-[175px] shrink-0 flex-col border-e border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-3 py-2">
              <span className="font-bold text-[var(--sadeem-text)]">{t(lang, 'outlinerTitle')}</span>
              {(props.isolatedNodeId || props.isolatedLevelId) && (
                <button
                  type="button"
                  onClick={() => {
                    if (props.isolatedNodeId) props.onToggleIsolateNode(props.isolatedNodeId);
                    if (props.isolatedLevelId) props.onToggleIsolateLevel(null);
                  }}
                  className="text-[11px] font-semibold text-[var(--sadeem-accent-text)] hover:underline"
                >
                  {t(lang, 'unisolate')}
                </button>
              )}
            </div>

            {/* Feature 16: Floor / Level & Roof Isolation Strip */}
            <div className="border-b border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2 space-y-1.5">
              <div className="flex items-center justify-between text-[10px] font-bold text-[var(--sadeem-muted)]">
                <span className="flex items-center gap-1">
                  <Layers className="h-3 w-3 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'الأدوار والسقف' : 'Levels & Roof'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => props.onToggleIsolateLevel(null)}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    props.isolatedLevelId === null
                      ? 'bg-[#4EB6F2] text-[#071A26]'
                      : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                  }`}
                >
                  {lang === 'ar' ? 'الكل' : 'All'}
                </button>
              </div>
              <div className="space-y-0.5">
                {props.levels.map((lv) => {
                  const isIso = props.isolatedLevelId === lv.id;
                  return (
                    <div
                      key={lv.id}
                      className={`flex items-center justify-between rounded px-1.5 py-1 text-[11px] ${
                        isIso
                          ? 'bg-[#4EB6F2]/20 text-[var(--sadeem-accent-text)] font-semibold'
                          : 'hover:bg-[var(--sadeem-elevated)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => props.onToggleIsolateLevel(isIso ? null : lv.id)}
                        className="min-w-0 flex-1 truncate text-start"
                      >
                        {lang === 'ar' ? lv.nameAr : lv.nameEn}
                      </button>
                      <button
                        type="button"
                        onClick={() => props.onToggleLevelVisibility(lv.id)}
                        aria-label={`Toggle ${lv.nameEn}`}
                        className="flex h-5 w-5 items-center justify-center rounded text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                      >
                        {lv.visible ? (
                          <Eye className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <EyeOff className="h-3 w-3 opacity-45" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-b border-[var(--sadeem-border)] p-2">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute start-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sadeem-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  value={outlinerQuery}
                  onChange={(e) => setOutlinerQuery(e.target.value)}
                  placeholder={t(lang, 'searchOutliner')}
                  className="w-full rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] py-1 ps-8 pe-2 text-[11px] placeholder:text-[var(--sadeem-muted)]"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-1.5 space-y-2">
              {props.multiSelectedIds.length >= 2 && (
                <div className="flex items-center justify-between rounded-md border border-[#35A0E0]/50 bg-[#4EB6F2]/15 px-2 py-1 text-[10px] font-bold text-[var(--sadeem-accent-text)]">
                  <span>
                    {lang === 'ar'
                      ? `تحديد متعدد: ${props.multiSelectedIds.length} عناصر`
                      : `Multi-Selected: ${props.multiSelectedIds.length}`}
                  </span>
                  <button
                    type="button"
                    onClick={() => props.onMultiSelectIds([])}
                    className="underline hover:opacity-80"
                  >
                    {lang === 'ar' ? 'مسح' : 'Clear'}
                  </button>
                </div>
              )}

              {(
                [
                  { key: 'architecture', title: t(lang, 'groupArchitecture') },
                  { key: 'doors_windows', title: t(lang, 'groupDoorsWindows') },
                  { key: 'furniture', title: t(lang, 'groupFurniture') },
                  { key: 'lights_probes', title: t(lang, 'groupLightsProbes') },
                ] as Array<{ key: OutlinerGroupKey; title: string }>
              ).map(({ key, title }) => {
                const items = filteredNodesByGroup[key];
                const collapsed = Boolean(collapsedGroups[key]);
                const isSolo = props.soloGroup === key;
                return (
                  <div key={key}>
                    <div className="flex items-center justify-between gap-1 rounded px-1.5 py-1 text-[11px] font-bold text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]">
                      <button
                        type="button"
                        onClick={() => toggleGroup(key)}
                        className="flex min-w-0 flex-1 items-center gap-1 text-start"
                      >
                        <span className="truncate">{title}</span>
                      </button>
                      <div className="flex items-center gap-1 font-mono-tabular">
                        <button
                          type="button"
                          onClick={() => props.onToggleSoloGroup(key)}
                          title={lang === 'ar' ? 'عزل المجموعة (Solo)' : 'Solo Group'}
                          className={`flex h-4 w-4 items-center justify-center rounded text-[9px] font-extrabold ${
                            isSolo
                              ? 'bg-[#4EB6F2] text-[#071A26]'
                              : 'border border-[var(--sadeem-border)] text-[var(--sadeem-muted)] hover:border-[#4EB6F2]'
                          }`}
                        >
                          S
                        </button>
                        <span>{items.length}</span>
                        <button type="button" onClick={() => toggleGroup(key)} aria-label={title}>
                          {collapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
                        </button>
                      </div>
                    </div>

                    {!collapsed && (
                      <div className="mt-0.5 space-y-0.5">
                        {items.map((node) => {
                          const selected =
                            props.selectedTarget.kind === 'surface' &&
                            props.selectedTarget.nodeId === node.id;
                          const tagKey = props.outlinerTags[node.id] ?? 'none';
                          const tagInfo = OUTLINER_TAG_COLORS[tagKey];
                          return (
                            <div
                              key={node.id}
                              className={`flex items-center gap-1 rounded-md px-1.5 py-1 ${
                                selected
                                  ? 'bg-[#4EB6F2]/18 text-[var(--sadeem-accent-text)]'
                                  : 'hover:bg-[var(--sadeem-elevated)]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() => props.onCycleOutlinerTag(node.id)}
                                title={lang === 'ar' ? `وسم لوني: ${tagInfo.labelAr}` : `Color Tag: ${tagInfo.labelEn}`}
                                className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-[var(--sadeem-border)]"
                                style={{
                                  backgroundColor: tagKey === 'none' ? 'transparent' : tagInfo.hex,
                                }}
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  props.onSelectTarget({
                                    kind: 'surface',
                                    nodeId: node.id,
                                    materialSlot: node.materialSlot,
                                    faceIds: [0],
                                  })
                                }
                                className="min-w-0 flex-1 text-start"
                              >
                                <div className="flex items-center gap-1">
                                  <span className="truncate text-[11px] font-medium">
                                    {lang === 'ar' ? node.labelAr : node.labelEn}
                                  </span>
                                  {node.highPolyWarning && (
                                    <AlertTriangle className="h-3 w-3 shrink-0 text-[var(--sadeem-amber)]" />
                                  )}
                                </div>
                                <div
                                  dir="ltr"
                                  className={`font-mono-tabular text-[10px] ${
                                    node.highPolyWarning
                                      ? 'font-semibold text-[var(--sadeem-amber)]'
                                      : 'text-[var(--sadeem-muted)]'
                                  }`}
                                >
                                  {compactNumber(node.triangles)} tris
                                </div>
                              </button>

                              {node.interactiveDoor && (
                                <button
                                  type="button"
                                  onClick={props.onToggleDoor}
                                  aria-label={t(lang, 'toggleDoor')}
                                  className={`flex h-5 w-5 items-center justify-center rounded ${
                                    props.doorOpen
                                      ? 'text-[var(--sadeem-accent-text)]'
                                      : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                                  }`}
                                >
                                  <DoorOpen className="h-3 w-3" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => props.onToggleIsolateNode(node.id)}
                                aria-label={`Isolate ${node.labelEn}`}
                                className={`flex h-5 w-5 items-center justify-center rounded ${
                                  props.isolatedNodeId === node.id
                                    ? 'text-[var(--sadeem-accent-text)]'
                                    : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                                }`}
                              >
                                <Focus className="h-3 w-3" />
                              </button>

                              <button
                                type="button"
                                onClick={() => props.onToggleNodeLock(node.id)}
                                aria-label={`Lock ${node.labelEn}`}
                                className="flex h-5 w-5 items-center justify-center rounded text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                              >
                                {node.locked ? (
                                  <Lock className="h-3 w-3 text-[var(--sadeem-amber)]" />
                                ) : (
                                  <Unlock className="h-3 w-3 opacity-50" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => props.onToggleNodeVisibility(node.id)}
                                aria-label={`Toggle visibility ${node.labelEn}`}
                                className="flex h-5 w-5 items-center justify-center rounded text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                              >
                                {node.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 opacity-45" />}
                              </button>
                            </div>
                          );
                        })}

                        {key === 'furniture' &&
                          props.placedFurniture.map((pf) => {
                            const isSelected =
                              props.selectedTarget.furnitureId === pf.id ||
                              props.multiSelectedIds.includes(pf.id);
                            const tagKey = props.outlinerTags[pf.id] ?? 'none';
                            const tagInfo = OUTLINER_TAG_COLORS[tagKey];
                            return (
                              <div
                                key={pf.id}
                                className={`flex items-center gap-1 rounded-md px-1.5 py-1 ${
                                  isSelected
                                    ? 'bg-[#4EB6F2]/18 text-[var(--sadeem-accent-text)]'
                                    : 'hover:bg-[var(--sadeem-elevated)]'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() => props.onCycleOutlinerTag(pf.id)}
                                  title={lang === 'ar' ? `وسم لوني: ${tagInfo.labelAr}` : `Color Tag: ${tagInfo.labelEn}`}
                                  className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-[var(--sadeem-border)]"
                                  style={{
                                    backgroundColor: tagKey === 'none' ? 'transparent' : tagInfo.hex,
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    if (e.shiftKey) {
                                      const next = props.multiSelectedIds.includes(pf.id)
                                        ? props.multiSelectedIds.filter((x) => x !== pf.id)
                                        : [...props.multiSelectedIds, pf.id];
                                      props.onMultiSelectIds(next);
                                    } else {
                                      props.onMultiSelectIds([pf.id]);
                                      props.onSelectTarget({ kind: 'furniture', furnitureId: pf.id, nodeId: pf.id });
                                    }
                                  }}
                                  className="min-w-0 flex-1 text-start"
                                >
                                  <div className="truncate text-[11px] font-medium">{pf.name}</div>
                                  <div dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
                                    {compactNumber(pf.triangles)} tris
                                  </div>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => props.onUpdateFurniture(pf.id, { visible: !pf.visible })}
                                  className="flex h-5 w-5 items-center justify-center rounded text-[var(--sadeem-muted)]"
                                >
                                  {pf.visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3 opacity-45" />}
                                </button>
                              </div>
                            );
                          })}

                        {key === 'lights_probes' && (
                          <>
                            {props.customLights.map((lt) => (
                              <button
                                key={lt.id}
                                type="button"
                                onClick={() => props.onSelectTarget({ kind: 'light', lightId: lt.id })}
                                className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] ${
                                  props.selectedTarget.lightId === lt.id
                                    ? 'bg-[#4EB6F2]/18 text-[var(--sadeem-accent-text)] font-semibold'
                                    : 'hover:bg-[var(--sadeem-elevated)]'
                                }`}
                              >
                                <Lightbulb className="h-3 w-3 shrink-0 text-amber-300" />
                                <span className="truncate">{lt.name}</span>
                              </button>
                            ))}
                            {props.audioEmitters.map((em) => (
                              <button
                                key={em.id}
                                type="button"
                                onClick={() => props.onSelectTarget({ kind: 'audio', audioId: em.id })}
                                className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] ${
                                  props.selectedTarget.audioId === em.id
                                    ? 'bg-[#4EB6F2]/18 text-[var(--sadeem-accent-text)] font-semibold'
                                    : 'hover:bg-[var(--sadeem-elevated)]'
                                }`}
                              >
                                <Volume2 className="h-3 w-3 shrink-0 text-emerald-400" />
                                <span className="truncate">{em.name}</span>
                              </button>
                            ))}
                            {props.hotspots.map((hs) => (
                              <button
                                key={hs.id}
                                type="button"
                                onClick={() => props.onSelectTarget({ kind: 'hotspot', hotspotId: hs.id })}
                                className={`flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] ${
                                  props.selectedTarget.hotspotId === hs.id
                                    ? 'bg-[#4EB6F2]/18 text-[var(--sadeem-accent-text)] font-semibold'
                                    : 'hover:bg-[var(--sadeem-elevated)]'
                                }`}
                              >
                                <MapPin className="h-3 w-3 shrink-0 text-[#4EB6F2]" />
                                <span className="truncate">{lang === 'ar' ? hs.titleAr : hs.titleEn}</span>
                              </button>
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Cameras & Variants in Outliner */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('cameras')}
                  className="flex w-full items-center justify-between rounded px-1.5 py-1 text-[11px] font-bold text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                >
                  <span>{t(lang, 'groupCameras')}</span>
                  <span className="font-mono-tabular">{props.savedCameras.length}</span>
                </button>
                {!collapsedGroups['cameras'] && (
                  <div className="mt-0.5 space-y-0.5">
                    {props.savedCameras.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => props.onJumpToCamera(c)}
                        className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-[11px] text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
                      >
                        <Camera className="h-3 w-3 shrink-0 text-[var(--sadeem-accent-text)]" />
                        <span className="truncate">{lang === 'ar' ? c.nameAr : c.nameEn}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('variants')}
                  className="flex w-full items-center justify-between rounded px-1.5 py-1 text-[11px] font-bold text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                >
                  <span>{t(lang, 'groupVariants')}</span>
                  <span className="font-mono-tabular">{props.designVariants.length}</span>
                </button>
                {!collapsedGroups['variants'] && (
                  <div className="mt-0.5 space-y-0.5">
                    {props.designVariants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => props.onSelectVariant(v.id)}
                        className={`flex w-full items-center justify-between rounded-md px-2 py-1 text-[11px] ${
                          props.activeVariantId === v.id
                            ? 'bg-[#4EB6F2] text-[#071A26] font-semibold'
                            : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                        }`}
                      >
                        <span className="truncate">{lang === 'ar' ? v.nameAr : v.nameEn}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </aside>
        )}

        {/* Feature 7: Vertical Draggable Splitter (Outliner <-> Viewport) */}
        {!hideChrome && showOutliner && studioMode !== 'walk' && (
          <div
            role="separator"
            aria-orientation="vertical"
            title={lang === 'ar' ? 'اسحب لتغيير العرض · نقرتين للطي' : 'Drag to resize · Double-click to collapse'}
            onPointerDown={(e) => startSplitterDrag('outliner', e)}
            onPointerMove={moveSplitterDrag}
            onPointerUp={endSplitterDrag}
            onDoubleClick={() => props.onUpdateWorkspaceLayout({ showOutliner: false })}
            className="sadeem-splitter-v"
          />
        )}

        {/* CENTER INTERACTIVE 3D VIEWPORT */}
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <Viewport3D
            ref={props.viewportRef}
            lang={lang}
            units={settings.units}
            sceneType={props.project.sceneType}
            studioMode={studioMode}
            playMode={playMode}
            playPauseOpen={props.playPauseOpen}
            walkFlyMode={props.walkFlyMode}
            onToggleWalkFly={props.onToggleWalkFly}
            onRequestPlayPause={props.onRequestPlayPause}
            paintScope={props.paintScope}
            onPaintScopeChange={props.onPaintScopeChange}
            eyedropperActive={props.eyedropperActive}
            onToggleEyedropper={props.onToggleEyedropper}
            cleanCapture={cleanCapture}
            onExitCleanCapture={props.onToggleCleanCapture}
            materials={props.materials}
            activeMaterialId={props.activeMaterialId}
            materialOverrides={props.materialOverrides}
            sceneNodes={props.sceneNodes}
            levels={props.levels}
            isolatedLevelId={props.isolatedLevelId}
            isolatedNodeId={props.isolatedNodeId}
            placedFurniture={props.placedFurniture}
            furnitureCatalog={props.furnitureCatalog}
            customLights={props.customLights}
            audioEmitters={props.audioEmitters}
            hotspots={props.hotspots}
            selectedTarget={props.selectedTarget}
            onSelectTarget={props.onSelectTarget}
            onTriggerHotspot={props.onTriggerHotspot}
            onPaintSurface={props.onPaintSurface}
            onEyedropSurface={props.onEyedropSurface}
            onDropFurnitureAt={(catId, pos) => props.onPlaceFurniture(catId, pos)}
            onUpdateFurniture={props.onUpdateFurniture}
            onDuplicateFurniture={props.onDuplicateFurniture}
            onDeleteFurniture={props.onRequestDeleteFurniture}
            snapConfig={props.snapConfig}
            onUpdateSnapConfig={props.onUpdateSnapConfig}
            arrayPreview={props.arrayPreview}
            environment={props.environment}
            onCycleLighting={props.onCycleLighting}
            sectionBox={props.sectionBox}
            onUpdateSectionBox={props.onUpdateSectionBox}
            measureState={props.measureState}
            onUpdateMeasure={props.onUpdateMeasure}
            transformMode={props.transformMode}
            onTransformModeChange={props.onTransformModeChange}
            angleSnapDeg={props.angleSnapDeg}
            onAngleSnapChange={props.onAngleSnapChange}
            doorOpen={props.doorOpen}
            onToggleDoor={props.onToggleDoor}
            tourPlaying={props.tourPlaying}
            onStopTour={props.onToggleTour}
            savedCameras={props.savedCameras}
            eyeHeightM={settings.eyeHeightM}
            mouseSensitivity={settings.mouseSensitivity}
            invertY={settings.invertY}
            inputBindings={settings.inputBindings}
            adaptiveFpsGuard={settings.adaptiveFpsGuard}
            adaptiveFpsTarget={settings.adaptiveFpsTarget}
            renderScale={settings.renderScale}
            onGamepadStateChange={props.onGamepadStateChange}
            onTelemetry={props.onTelemetry}
            onDiagnosticError={props.onDiagnosticError}
            shading={props.shading}
            localViewActive={props.localViewActive}
            onExitLocalView={props.onExitLocalView}
            orbitAroundSelection={settings.orbitAroundSelection}
            trackpadMode={settings.trackpadMode}
            selectionTool={props.selectionTool}
            onSelectionToolChange={props.onSelectionToolChange}
            multiSelectedIds={props.multiSelectedIds}
            onMultiSelectIds={props.onMultiSelectIds}
            modalTransform={props.modalTransform}
            scatterConfig={props.scatterConfig}
            scatterInstances={props.scatterInstances}
            onAddScatterBatch={props.onAddScatterBatch}
            onEraseScatter={props.onEraseScatter}
            colorGrade={props.colorGrade}
            onUpdateColorGrade={props.onUpdateColorGrade}
            idleThrottleSec={settings.idleThrottleSec}
            onOpenShadingPie={props.onOpenShadingPie}
            onOpenQuickAdd={props.onOpenQuickAdd}
            platformOs={props.platformOs}
          />

          {/* Feature 25: Floating Interactive 2D Mini-Map (Studio mode, bottom-right, z-50) */}
          {!hideChrome && props.showMiniMap && (
            <div className="absolute bottom-3 right-3 z-50">
              <MiniMap2D
                lang={lang}
                cameraPos={props.telemetry.cameraPos ?? [11.2, 6.4, 12.6]}
                cameraYawDeg={props.telemetry.cameraYawDeg ?? 0}
                activeLevel={props.isolatedLevelId ?? 'all'}
                onChangeLevel={(lv) => props.onToggleIsolateLevel(lv === 'all' ? null : lv)}
                audioEmitters={props.audioEmitters}
                hotspots={props.hotspots}
                onTeleport={(pos) => props.viewportRef.current?.teleportTo(pos[0], pos[2], props.isolatedLevelId ?? 'level_0')}
                onClose={props.onToggleMiniMap}
              />
            </div>
          )}
        </main>

        {/* Feature 7: Vertical Draggable Splitter (Viewport <-> Inspector) */}
        {!hideChrome && showInspector && studioMode !== 'walk' && (
          <div
            role="separator"
            aria-orientation="vertical"
            title={lang === 'ar' ? 'اسحب لتغيير العرض · نقرتين للطي' : 'Drag to resize · Double-click to collapse'}
            onPointerDown={(e) => startSplitterDrag('inspector', e)}
            onPointerMove={moveSplitterDrag}
            onPointerUp={endSplitterDrag}
            onDoubleClick={() => props.onUpdateWorkspaceLayout({ showInspector: false })}
            className="sadeem-splitter-v"
          />
        )}

        {/* RIGHT COLLAPSIBLE PANEL — CONTEXT-AWARE INSPECTOR */}
        {!hideChrome && showInspector && studioMode !== 'walk' && (
          <aside
            style={{ width: props.workspaceLayout.inspectorW }}
            className="flex max-w-[26vw] min-w-[220px] shrink-0 flex-col border-s border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-xs"
          >
            <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-3 py-2">
              <span className="font-bold text-[var(--sadeem-text)]">
                {selectedFurniture
                  ? t(lang, 'inspectorFurniture')
                  : selectedLight
                    ? lang === 'ar'
                      ? 'مفتش الإضاءة اليدوية'
                      : 'Custom Light Inspector'
                    : selectedAudio
                      ? lang === 'ar'
                        ? 'مفتش الصوت المكاني'
                        : 'Spatial Audio Inspector'
                      : selectedHotspot
                        ? lang === 'ar'
                          ? 'مفتش نقطة المعلومات'
                          : 'Hotspot Inspector'
                        : props.selectedTarget.kind === 'surface' || studioMode === 'paint'
                          ? t(lang, 'inspectorSurface')
                          : t(lang, 'inspectorEnvironment')}
              </span>
              {props.selectedTarget.kind !== 'none' && (
                <button
                  type="button"
                  onClick={() => props.onSelectTarget({ kind: 'none' })}
                  className="text-[11px] text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                >
                  {t(lang, 'inspectorEnvironment')}
                </button>
              )}
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              {/* Feature 9: Multi-Select Align & Distribute Bar */}
              {props.multiSelectedIds.length >= 2 && (
                <div className="space-y-2 rounded-lg border border-[#35A0E0]/50 bg-[#4EB6F2]/10 p-2.5">
                  <div className="flex items-center justify-between text-[11px] font-bold text-[var(--sadeem-accent-text)]">
                    <span>
                      {lang === 'ar'
                        ? `محاذاة وتوزيع (${props.multiSelectedIds.length})`
                        : `Align & Distribute (${props.multiSelectedIds.length})`}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1" dir="ltr">
                    <button
                      type="button"
                      onClick={() => props.onAlignSelected('left')}
                      title="Align Left X"
                      className="flex items-center justify-center gap-1 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] py-1 text-[10px] font-semibold hover:border-[#4EB6F2]"
                    >
                      <AlignStartHorizontal className="h-3 w-3" />
                      <span>Left</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onAlignSelected('center_x')}
                      title="Center X"
                      className="flex items-center justify-center gap-1 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] py-1 text-[10px] font-semibold hover:border-[#4EB6F2]"
                    >
                      <AlignCenterHorizontal className="h-3 w-3" />
                      <span>Mid X</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onAlignSelected('right')}
                      title="Align Right X"
                      className="flex items-center justify-center gap-1 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] py-1 text-[10px] font-semibold hover:border-[#4EB6F2]"
                    >
                      <AlignEndHorizontal className="h-3 w-3" />
                      <span>Right</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onAlignSelected('center_z')}
                      title="Center Z"
                      className="flex items-center justify-center gap-1 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] py-1 text-[10px] font-semibold hover:border-[#4EB6F2]"
                    >
                      <AlignCenterHorizontal className="h-3 w-3 rotate-90" />
                      <span>Mid Z</span>
                    </button>
                    <button
                      type="button"
                      disabled={props.multiSelectedIds.length < 3}
                      onClick={() => props.onDistributeSelected('x')}
                      title="Distribute Evenly X (3+ items)"
                      className="flex items-center justify-center gap-1 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] py-1 text-[10px] font-semibold hover:border-[#4EB6F2] disabled:opacity-40"
                    >
                      <AlignHorizontalDistributeCenter className="h-3 w-3" />
                      <span>Dist X</span>
                    </button>
                    <button
                      type="button"
                      disabled={props.multiSelectedIds.length < 3}
                      onClick={() => props.onDistributeSelected('z')}
                      title="Distribute Evenly Z (3+ items)"
                      className="flex items-center justify-center gap-1 rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] py-1 text-[10px] font-semibold hover:border-[#4EB6F2] disabled:opacity-40"
                    >
                      <AlignVerticalDistributeCenter className="h-3 w-3" />
                      <span>Dist Z</span>
                    </button>
                  </div>
                </div>
              )}

              {/* CASE 1: PLACED FURNITURE + LINEAR ARRAY COPY (Feature 17) */}
              {selectedFurniture ? (
                <div className="space-y-3.5">
                  <div>
                    <div className="text-sm font-bold">{selectedFurniture.name}</div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] text-[var(--sadeem-muted)]">
                      <span>{t(lang, 'vertexBadgeLabel')}:</span>
                      <span dir="ltr" className="font-mono-tabular font-semibold text-[var(--sadeem-text)]">
                        {selectedFurniture.triangles.toLocaleString()} tris
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5" dir="ltr">
                    <div className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                      {t(lang, 'positionLabel')}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                        <label key={axis} className="space-y-0.5">
                          <span className="text-[10px] font-mono-tabular text-[var(--sadeem-muted)]">{axis}</span>
                          <input
                            type="number"
                            step={0.1}
                            inputMode="decimal"
                            autoComplete="off"
                            value={selectedFurniture.position[idx]}
                            onChange={(e) => {
                              const next = [...selectedFurniture.position] as [number, number, number];
                              next[idx] = parseFloat(e.target.value) || 0;
                              props.onUpdateFurniture(selectedFurniture.id, { position: next });
                            }}
                            className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 font-mono-tabular text-[11px]"
                          />
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2" dir="ltr">
                    <SliderRow
                      label={`${t(lang, 'rotationLabel')} (Y)`}
                      value={selectedFurniture.rotationDeg[1]}
                      min={0}
                      max={360}
                      step={props.angleSnapDeg}
                      display={(v) => `${Math.round(v)}°`}
                      onChange={(v) =>
                        props.onUpdateFurniture(selectedFurniture.id, { rotationDeg: [0, v, 0] })
                      }
                    />
                    <SliderRow
                      label={t(lang, 'scaleLabel')}
                      value={selectedFurniture.scale[0]}
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      display={(v) => `${v.toFixed(2)}×`}
                      onChange={(v) =>
                        props.onUpdateFurniture(selectedFurniture.id, { scale: [v, v, v] })
                      }
                    />
                  </div>

                  {/* Feature 17: Regular Linear Array Copy */}
                  <div className="space-y-2 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[11px]">
                        {lang === 'ar' ? 'تكرار مصفوفي خطي (Array Copy)' : 'Linear Array Copy'}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          props.onUpdateArrayPreview(
                            props.arrayPreview?.active
                              ? null
                              : {
                                  active: true,
                                  sourceFurnitureId: selectedFurniture.id,
                                  count: 4,
                                  spacingM: 1.2,
                                  axis: 'x',
                                  fitTotalDistance: false,
                                  totalDistanceM: 4.5,
                                },
                          )
                        }
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          props.arrayPreview?.active
                            ? 'bg-[#4EB6F2] text-[#071A26]'
                            : 'border border-[var(--sadeem-border)] text-[var(--sadeem-accent-text)]'
                        }`}
                      >
                        {props.arrayPreview?.active
                          ? lang === 'ar'
                            ? 'إلغاء المعاينة'
                            : 'Cancel'
                          : lang === 'ar'
                            ? 'معاينة'
                            : 'Preview'}
                      </button>
                    </div>
                    {props.arrayPreview?.active && (
                      <div className="space-y-2 pt-1" dir="ltr">
                        <div className="grid grid-cols-2 gap-1.5">
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-[var(--sadeem-muted)]">Count (2–20)</span>
                            <input
                              type="number"
                              min={2}
                              max={20}
                              value={props.arrayPreview.count}
                              onChange={(e) =>
                                props.onUpdateArrayPreview({
                                  ...props.arrayPreview!,
                                  count: Math.max(2, Math.min(20, parseInt(e.target.value, 10) || 2)),
                                })
                              }
                              className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-1 font-mono-tabular text-[11px]"
                            />
                          </label>
                          <label className="space-y-0.5">
                            <span className="text-[10px] text-[var(--sadeem-muted)]">
                              {props.arrayPreview.fitTotalDistance ? 'Total Dist (m)' : 'Spacing (m)'}
                            </span>
                            <input
                              type="number"
                              step={0.1}
                              min={0.3}
                              value={
                                props.arrayPreview.fitTotalDistance
                                  ? props.arrayPreview.totalDistanceM
                                  : props.arrayPreview.spacingM
                              }
                              onChange={(e) => {
                                const val = Math.max(0.3, parseFloat(e.target.value) || 1);
                                props.onUpdateArrayPreview(
                                  props.arrayPreview!.fitTotalDistance
                                    ? { ...props.arrayPreview!, totalDistanceM: val }
                                    : { ...props.arrayPreview!, spacingM: val },
                                );
                              }}
                              className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-1 font-mono-tabular text-[11px]"
                            />
                          </label>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <div className="flex gap-1">
                            {(['x', 'z'] as const).map((ax) => (
                              <button
                                key={ax}
                                type="button"
                                onClick={() => props.onUpdateArrayPreview({ ...props.arrayPreview!, axis: ax })}
                                className={`rounded px-2 py-0.5 font-mono-tabular font-bold uppercase ${
                                  props.arrayPreview!.axis === ax
                                    ? 'bg-[#4EB6F2] text-[#071A26]'
                                    : 'border border-[var(--sadeem-border)]'
                                }`}
                              >
                                Axis {ax}
                              </button>
                            ))}
                          </div>
                          <label className="flex items-center gap-1">
                            <input
                              type="checkbox"
                              checked={props.arrayPreview.fitTotalDistance}
                              onChange={(e) =>
                                props.onUpdateArrayPreview({
                                  ...props.arrayPreview!,
                                  fitTotalDistance: e.target.checked,
                                })
                              }
                            />
                            <span>Fit Total</span>
                          </label>
                        </div>
                        <button
                          type="button"
                          onClick={props.onApplyArrayCopy}
                          className="w-full rounded-md bg-[#4EB6F2] py-1.5 text-[11px] font-bold text-[#071A26] hover:bg-[#64C2F6]"
                        >
                          {lang === 'ar'
                            ? `تطبيق المصفوفة (+${props.arrayPreview.count - 1} نسخ)`
                            : `Apply Array (+${props.arrayPreview.count - 1} copies)`}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => props.onDuplicateFurniture(selectedFurniture.id)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] py-1.5 font-semibold hover:bg-[var(--sadeem-elevated)]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{t(lang, 'gizmoDuplicate')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onRequestDeleteFurniture(selectedFurniture.id)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-danger)]/50 py-1.5 font-semibold text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-danger)]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t(lang, 'gizmoDelete')}</span>
                    </button>
                  </div>
                </div>
              ) : selectedLight ? (
                /* CASE 2: CUSTOM LIGHT INSPECTOR (Feature 19) */
                <div className="space-y-3">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                      {lang === 'ar' ? 'اسم وحدة الإضاءة' : 'Fixture Name'}
                    </span>
                    <input
                      type="text"
                      autoComplete="off"
                      value={selectedLight.name}
                      onChange={(e) => props.onUpdateCustomLight(selectedLight.id, { name: e.target.value })}
                      className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-1.5" dir="ltr">
                    {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                      <label key={axis} className="space-y-0.5">
                        <span className="text-[10px] text-[var(--sadeem-muted)]">{axis}</span>
                        <input
                          type="number"
                          step={0.2}
                          value={selectedLight.position[idx]}
                          onChange={(e) => {
                            const next = [...selectedLight.position] as [number, number, number];
                            next[idx] = parseFloat(e.target.value) || 0;
                            props.onUpdateCustomLight(selectedLight.id, { position: next });
                          }}
                          className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 font-mono-tabular text-[11px]"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="space-y-2.5" dir="ltr">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] text-[var(--sadeem-muted)]">
                        Color ({selectedLight.useHexTint ? selectedLight.hexTint : `${selectedLight.colorTempK}K`})
                      </span>
                      <span
                        className="h-4 w-8 rounded border border-white/20"
                        style={{
                          backgroundColor: selectedLight.useHexTint
                            ? selectedLight.hexTint
                            : kelvinToHex(selectedLight.colorTempK),
                        }}
                      />
                    </div>
                    <SliderRow
                      label="Kelvin Temp"
                      value={selectedLight.colorTempK}
                      min={2200}
                      max={6500}
                      step={100}
                      display={(v) => `${v}K`}
                      onChange={(v) => props.onUpdateCustomLight(selectedLight.id, { colorTempK: v, useHexTint: false })}
                    />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-1.5 text-[11px]">
                        <input
                          type="checkbox"
                          checked={selectedLight.useHexTint}
                          onChange={(e) => props.onUpdateCustomLight(selectedLight.id, { useHexTint: e.target.checked })}
                        />
                        <span>Custom Hex Tint</span>
                      </label>
                      <input
                        type="color"
                        value={selectedLight.hexTint}
                        onChange={(e) =>
                          props.onUpdateCustomLight(selectedLight.id, { hexTint: e.target.value, useHexTint: true })
                        }
                        className="h-6 w-8 cursor-pointer rounded border border-[var(--sadeem-border)] bg-transparent"
                      />
                    </div>
                    <SliderRow
                      label="Intensity"
                      value={selectedLight.intensity}
                      min={0.2}
                      max={5}
                      step={0.1}
                      display={(v) => v.toFixed(1)}
                      onChange={(v) => props.onUpdateCustomLight(selectedLight.id, { intensity: v })}
                    />
                    <SliderRow
                      label="Range (m)"
                      value={selectedLight.rangeM}
                      min={2}
                      max={20}
                      step={0.5}
                      display={(v) => `${v.toFixed(1)}m`}
                      onChange={(v) => props.onUpdateCustomLight(selectedLight.id, { rangeM: v })}
                    />
                    {selectedLight.kind === 'spot' && (
                      <SliderRow
                        label="Cone Angle"
                        value={selectedLight.coneAngleDeg}
                        min={15}
                        max={75}
                        step={5}
                        display={(v) => `${v}°`}
                        onChange={(v) => props.onUpdateCustomLight(selectedLight.id, { coneAngleDeg: v })}
                      />
                    )}
                  </div>
                  <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-2 text-[11px]">
                    <label className="flex items-center justify-between">
                      <span>{lang === 'ar' ? 'تبديل تلقائي نهار/ليل' : 'Auto Day/Night Switch'}</span>
                      <input
                        type="checkbox"
                        checked={selectedLight.autoDayNight}
                        onChange={(e) => props.onUpdateCustomLight(selectedLight.id, { autoDayNight: e.target.checked })}
                      />
                    </label>
                    <label className="flex items-center justify-between">
                      <span>{lang === 'ar' ? 'ظلال ناعمة (تأثير VRAM)' : 'Soft Shadows (VRAM cost)'}</span>
                      <input
                        type="checkbox"
                        checked={selectedLight.castShadow}
                        onChange={(e) => props.onUpdateCustomLight(selectedLight.id, { castShadow: e.target.checked })}
                      />
                    </label>
                    {selectedLight.castShadow && (
                      <p className="rounded bg-amber-500/10 p-2 text-[10px] text-amber-300">
                        {lang === 'ar'
                          ? 'تحذير 4GB VRAM: إبقاء الظلال على أقل من 3 مصابيح يحافظ على سلاسة Quadro M2200.'
                          : '4GB VRAM Tip: Keep shadow-casting lights ≤ 3 for smooth Quadro M2200 FPS.'}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => props.onDeleteCustomLight(selectedLight.id)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-danger)]/50 py-1.5 font-semibold text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-danger)]/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'حذف الإضاءة' : 'Delete Light'}</span>
                  </button>
                </div>
              ) : selectedAudio ? (
                /* CASE 3: SPATIAL AUDIO INSPECTOR (Feature 23) */
                <div className="space-y-3">
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                      {lang === 'ar' ? 'مصدر الصوت المكاني' : 'Audio Anchor Name'}
                    </span>
                    <input
                      type="text"
                      autoComplete="off"
                      value={selectedAudio.name}
                      onChange={(e) => props.onUpdateAudioEmitter(selectedAudio.id, { name: e.target.value })}
                      className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 text-xs"
                    />
                  </div>
                  <div className="space-y-2" dir="ltr">
                    <SliderRow
                      label="Volume"
                      value={selectedAudio.volumePct}
                      min={0}
                      max={100}
                      step={5}
                      display={(v) => `${v}%`}
                      onChange={(v) => props.onUpdateAudioEmitter(selectedAudio.id, { volumePct: v })}
                    />
                    <SliderRow
                      label="Max Distance"
                      value={selectedAudio.maxDistanceM}
                      min={4}
                      max={40}
                      step={1}
                      display={(v) => `${v}m`}
                      onChange={(v) => props.onUpdateAudioEmitter(selectedAudio.id, { maxDistanceM: v })}
                    />
                  </div>
                  <label className="flex items-center justify-between text-[11px]">
                    <span>{lang === 'ar' ? 'كتم تردد داخلي (Low-Pass)' : 'Indoor Low-Pass Muffling'}</span>
                    <input
                      type="checkbox"
                      checked={selectedAudio.indoorLowPassMuffling}
                      onChange={(e) =>
                        props.onUpdateAudioEmitter(selectedAudio.id, { indoorLowPassMuffling: e.target.checked })
                      }
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => handleToggleAudioPreview(selectedAudio)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#4EB6F2] py-2 font-bold text-[#071A26] hover:bg-[#64C2F6]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    <span>
                      {previewingAudioId === selectedAudio.id
                        ? lang === 'ar'
                          ? 'إيقاف المعاينة الصوتية'
                          : 'Stop Sound Preview'
                        : lang === 'ar'
                          ? 'معاينة الصوت (Web Audio API)'
                          : 'Preview Sound (Web Audio)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      spatialAudioEngine.stop();
                      setPreviewingAudioId(null);
                      props.onDeleteAudioEmitter(selectedAudio.id);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-danger)]/50 py-1.5 font-semibold text-[var(--sadeem-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'حذف مصدر الصوت' : 'Delete Audio Anchor'}</span>
                  </button>
                </div>
              ) : selectedHotspot ? (
                /* CASE 4: ARCHITECTURAL HOTSPOT INSPECTOR (Feature 24) */
                <div className="space-y-3">
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--sadeem-muted)]">{lang === 'ar' ? 'العنوان (عربي)' : 'Arabic Title'}</span>
                    <input
                      type="text"
                      autoComplete="off"
                      value={selectedHotspot.titleAr}
                      onChange={(e) => props.onUpdateHotspot(selectedHotspot.id, { titleAr: e.target.value })}
                      className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--sadeem-muted)]">{lang === 'ar' ? 'العنوان (إنجليزي)' : 'English Title'}</span>
                    <input
                      type="text"
                      dir="ltr"
                      autoComplete="off"
                      value={selectedHotspot.titleEn}
                      onChange={(e) => props.onUpdateHotspot(selectedHotspot.id, { titleEn: e.target.value })}
                      className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 text-xs"
                    />
                  </div>
                  <div className="space-y-1" dir="ltr">
                    <span className="text-[11px] text-[var(--sadeem-muted)]">Area (m²)</span>
                    <input
                      type="number"
                      step={0.5}
                      value={selectedHotspot.areaM2}
                      onChange={(e) =>
                        props.onUpdateHotspot(selectedHotspot.id, { areaM2: parseFloat(e.target.value) || 0 })
                      }
                      className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 font-mono-tabular text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-[var(--sadeem-muted)]">{lang === 'ar' ? 'ملاحظة التصميم' : 'Design Note'}</span>
                    <textarea
                      rows={3}
                      value={lang === 'ar' ? selectedHotspot.noteAr : selectedHotspot.noteEn}
                      onChange={(e) =>
                        props.onUpdateHotspot(
                          selectedHotspot.id,
                          lang === 'ar' ? { noteAr: e.target.value } : { noteEn: e.target.value },
                        )
                      }
                      className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1.5 text-xs"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => props.onDeleteHotspot(selectedHotspot.id)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-danger)]/50 py-1.5 font-semibold text-[var(--sadeem-danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'حذف نقطة المعلومات' : 'Delete Hotspot'}</span>
                  </button>
                </div>
              ) : props.selectedTarget.kind === 'surface' || studioMode === 'paint' ? (
                /* CASE 5: SURFACE / PAINT FACE + REVIT METADATA (Feature 8) + DOOR RIG (Feature 11) */
                <div className="space-y-3.5">
                  <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-[var(--sadeem-muted)]">
                      <span>{t(lang, 'revitSlotLabel')}</span>
                      {selectedSurfaceNode?.revitCategory && (
                        <span className="rounded bg-[#4EB6F2]/15 px-1.5 py-0.5 font-mono-tabular font-bold text-[#4EB6F2]">
                          {selectedSurfaceNode.revitCategory}
                        </span>
                      )}
                    </div>
                    <div dir="ltr" className="truncate font-mono-tabular text-xs font-bold text-[var(--sadeem-accent-text)]">
                      {props.selectedTarget.materialSlot ?? 'Revit_Plaster_Ivory'}
                    </div>
                    {selectedSurfaceNode && (
                      <>
                        <div className="truncate text-[11px] text-[var(--sadeem-muted)]">
                          {lang === 'ar' ? selectedSurfaceNode.labelAr : selectedSurfaceNode.labelEn}
                        </div>
                        {/* Feature 8: Deep Revit/Blender AABB & Metadata */}
                        {selectedSurfaceNode.dimensionsM && (
                          <div dir="ltr" className="pt-1 font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
                            AABB: {selectedSurfaceNode.dimensionsM.join(' × ')} m ·{' '}
                            {selectedSurfaceNode.triangles.toLocaleString()} tris
                          </div>
                        )}
                      </>
                    )}
                  </div>

                  {/* Feature 11: Auto Door Rig Inspector Card */}
                  {selectedSurfaceNode?.doorRig && (
                    <div className="rounded-lg border border-[#35A0E0]/45 bg-[#4EB6F2]/8 p-2.5 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1 text-[11px] font-bold text-[var(--sadeem-accent-text)]">
                          <DoorOpen className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'إعداد حركة الباب (Door Rig)' : 'Auto Door Rig'}</span>
                        </span>
                        <button
                          type="button"
                          onClick={props.onToggleDoor}
                          className="rounded bg-[#4EB6F2] px-2 py-0.5 text-[10px] font-bold text-[#071A26]"
                        >
                          {props.doorOpen ? (lang === 'ar' ? 'إغلاق' : 'Close') : lang === 'ar' ? 'اختبار الفتح' : 'Test Open'}
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[10px]" dir="ltr">
                        <select
                          value={selectedSurfaceNode.doorRig.doorType}
                          onChange={(e) =>
                            props.onUpdateDoorRig(selectedSurfaceNode.id, {
                              doorType: e.target.value as DoorRigConfig['doorType'],
                            })
                          }
                          className="rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-1.5 py-1"
                        >
                          <option value="sliding">Sliding Pocket</option>
                          <option value="hinged">Hinged Leaf</option>
                        </select>
                        <select
                          value={selectedSurfaceNode.doorRig.collisionPreset}
                          onChange={(e) =>
                            props.onUpdateDoorRig(selectedSurfaceNode.id, {
                              collisionPreset: e.target.value as DoorRigConfig['collisionPreset'],
                            })
                          }
                          className="rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-1.5 py-1"
                        >
                          <option value="trimesh">Collision: Trimesh</option>
                          <option value="box">Collision: Box</option>
                        </select>
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]" dir="ltr">
                        Axis: {selectedSurfaceNode.doorRig.slideAxis.toUpperCase()} · Travel:{' '}
                        {selectedSurfaceNode.doorRig.openingMin}m → {selectedSurfaceNode.doorRig.openingMax}m
                      </div>
                    </div>
                  )}

                  {/* Paint Scope Selector */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                      {t(lang, 'paintScopeLabel')}
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: 'face', label: t(lang, 'scopeFace') },
                          { id: 'island', label: t(lang, 'scopeIsland') },
                          { id: 'material_slot', label: t(lang, 'scopeSlot') },
                          { id: 'replace_matching', label: t(lang, 'scopeReplace') },
                        ] as Array<{ id: PaintScope; label: string }>
                      ).map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => props.onPaintScopeChange(sc.id)}
                          className={`rounded-md px-2 py-1 text-[11px] font-semibold border ${
                            props.paintScope === sc.id
                              ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                              : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)] text-[var(--sadeem-text)]'
                          }`}
                        >
                          {sc.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Active PBR Material Card */}
                  <div className="flex items-center gap-2.5 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2">
                    <img
                      src={getMaterialSwatchUrl(inspectedMaterial)}
                      alt={lang === 'ar' ? inspectedMaterial.nameAr : inspectedMaterial.nameEn}
                      width={48}
                      height={48}
                      className="h-12 w-12 shrink-0 rounded-md"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-bold">
                        {lang === 'ar' ? inspectedMaterial.nameAr : inspectedMaterial.nameEn}
                      </div>
                      <div className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]" translate="no">
                        {inspectedMaterial.license} · {inspectedMaterial.source} · {inspectedMaterial.resolution}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5" dir="ltr">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="insp-tint" className="text-[11px] text-[var(--sadeem-muted)]">
                        {t(lang, 'albedoTint')}
                      </label>
                      <div className="flex items-center gap-1.5">
                        <input
                          id="insp-tint"
                          type="color"
                          value={selectedSurfaceOverride?.tint ?? '#FFFFFF'}
                          onChange={(e) => mutateInspectedSurface({ tint: e.target.value.toUpperCase() })}
                          className="h-6 w-7 cursor-pointer rounded border border-[var(--sadeem-border)] bg-transparent"
                        />
                        <span className="font-mono-tabular text-[11px]">
                          {selectedSurfaceOverride?.tint ?? '#FFFFFF'}
                        </span>
                      </div>
                    </div>

                    <SliderRow
                      label={t(lang, 'roughnessLabel')}
                      value={selectedSurfaceOverride?.roughnessMult ?? 1.0}
                      min={0.1}
                      max={2.0}
                      step={0.05}
                      display={(v) => `${(inspectedMaterial.roughness * v).toFixed(2)}`}
                      onChange={(v) => mutateInspectedSurface({ roughnessMult: v })}
                    />
                    <SliderRow
                      label={t(lang, 'metallicLabel')}
                      value={selectedSurfaceOverride?.metallicMult ?? 1.0}
                      min={0.0}
                      max={2.0}
                      step={0.05}
                      display={(v) => `${Math.min(1, inspectedMaterial.metalness * v).toFixed(2)}`}
                      onChange={(v) => mutateInspectedSurface({ metallicMult: v })}
                    />
                    <SliderRow
                      label={t(lang, 'normalStrengthLabel')}
                      value={selectedSurfaceOverride?.normalStrength ?? inspectedMaterial.normalStrength}
                      min={0.0}
                      max={1.2}
                      step={0.04}
                      display={(v) => v.toFixed(2)}
                      onChange={(v) => mutateInspectedSurface({ normalStrength: v })}
                    />

                    <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-2">
                      <label className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--sadeem-text)]">{t(lang, 'triplanarLabel')}</span>
                        <input
                          type="checkbox"
                          checked={selectedSurfaceOverride?.triplanar ?? Boolean(inspectedMaterial.triplanarDefault)}
                          onChange={(e) => mutateInspectedSurface({ triplanar: e.target.checked })}
                        />
                      </label>
                      <SliderRow
                        label={t(lang, 'uvRotationLabel')}
                        value={selectedSurfaceOverride?.uvRotationDeg ?? 0}
                        min={0}
                        max={360}
                        step={15}
                        display={(v) => `${Math.round(v)}°`}
                        onChange={(v) => mutateInspectedSurface({ uvRotationDeg: v })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 border-t border-[var(--sadeem-border)] pt-3">
                    <button
                      type="button"
                      onClick={props.onToggleEyedropper}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold border ${
                        props.eyedropperActive
                          ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                          : 'border-[var(--sadeem-border)] hover:bg-[var(--sadeem-elevated)]'
                      }`}
                    >
                      <Pipette className="h-3.5 w-3.5" />
                      <span>{t(lang, 'eyedropper')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const nodeId = props.selectedTarget.nodeId ?? 'Living_Wall_North';
                        const slot = props.selectedTarget.materialSlot ?? 'Revit_Plaster_Interior';
                        props.onReplaceMatchingSlot(nodeId, slot, props.activeMaterialId);
                      }}
                      className="rounded-lg bg-[#4EB6F2] py-1.5 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
                    >
                      {t(lang, 'btnReplaceMatching')}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (props.selectedTarget.nodeId) props.onResetSurfaceToSource(props.selectedTarget.nodeId);
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] py-1.5 text-xs font-medium text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{t(lang, 'btnResetSource')}</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* CASE 6: ENVIRONMENT + 4 MOODS + REAL SUN PATH STUDY (Feature 22) + WEATHER (Feature 21) */
                <div className="space-y-4">
                  {/* Feature 18: 4 Lighting Moods + Save Custom Mood */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[var(--sadeem-muted)]">
                        {lang === 'ar' ? 'أمزجة الإضاءة (4 + مخصصة)' : 'Lighting Moods (4 + Custom)'}
                      </span>
                      <button
                        type="button"
                        onClick={props.onSaveCustomMood}
                        className="flex items-center gap-1 text-[10px] font-semibold text-[var(--sadeem-accent-text)] hover:underline"
                      >
                        <BookmarkPlus className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'حفظ مزاج' : 'Save Mood'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-1">
                      {(
                        [
                          { id: 'morning', label: lang === 'ar' ? 'صباح' : 'Morning' },
                          { id: 'day', label: t(lang, 'lightDay') },
                          { id: 'evening', label: t(lang, 'lightEvening') },
                          { id: 'night', label: t(lang, 'lightNight') },
                        ] as const
                      ).map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => props.onApplyLightingPreset(p.id)}
                          className={`rounded-md py-1.5 text-[11px] font-semibold border ${
                            props.environment.preset === p.id
                              ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                              : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)]'
                          }`}
                        >
                          {p.label}
                        </button>
                      ))}
                    </div>
                    {props.customMoods.length > 0 && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {props.customMoods.map((cm) => (
                          <button
                            key={cm.id}
                            type="button"
                            onClick={() => props.onApplyCustomMood(cm)}
                            className="rounded border border-[#4EB6F2]/40 bg-[#4EB6F2]/10 px-2 py-0.5 text-[10px] font-semibold text-[var(--sadeem-accent-text)]"
                          >
                            {lang === 'ar' ? cm.nameAr : cm.nameEn}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Feature 22: Real Sun Path Study + Live SVG Solar Compass */}
                  <div className="space-y-2.5 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1 text-[11px] font-bold">
                        <Compass className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" />
                        <span>{lang === 'ar' ? 'دراسة مسار الشمس الحقيقي' : 'Real Sun Path Study'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateSunPath({ playingDayAnim: !props.environment.sunPath.playingDayAnim })
                        }
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          props.environment.sunPath.playingDayAnim
                            ? 'bg-[#4EB6F2] text-[#071A26]'
                            : 'border border-[var(--sadeem-border)] text-[var(--sadeem-accent-text)]'
                        }`}
                      >
                        {props.environment.sunPath.playingDayAnim
                          ? lang === 'ar'
                            ? 'إيقاف'
                            : 'Stop'
                          : lang === 'ar'
                            ? 'تحريك اليوم'
                            : 'Play Day'}
                      </button>
                    </div>

                    <select
                      value={props.environment.sunPath.city}
                      onChange={(e) => {
                        const preset = SOLAR_CITY_PRESETS.find((c) => c.id === e.target.value);
                        if (preset) updateSunPath({ city: preset.id, lat: preset.lat, lon: preset.lon });
                      }}
                      className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-1 text-[11px]"
                    >
                      {SOLAR_CITY_PRESETS.map((c) => (
                        <option key={c.id} value={c.id}>
                          {lang === 'ar' ? c.nameAr : c.nameEn} ({c.lat.toFixed(1)}°N)
                        </option>
                      ))}
                    </select>

                    {/* Live SVG Solar Compass & Arc */}
                    <div className="flex items-center gap-3" dir="ltr">
                      <svg viewBox="0 0 80 80" className="h-16 w-16 shrink-0">
                        <circle cx="40" cy="40" r="34" fill="#0F1419" stroke="#27323F" strokeWidth="1.2" />
                        <path d="M 10 46 Q 40 8 70 46" fill="none" stroke="#4EB6F2" strokeDasharray="3 2" strokeWidth="1" opacity="0.7" />
                        <text x="40" y="13" textAnchor="middle" fill="#93A2B2" fontSize="7" fontWeight="700">N</text>
                        {(() => {
                          const rad = ((solarComputed.azimuthDeg - 90) * Math.PI) / 180;
                          const dist = Math.max(6, (1 - Math.max(0, solarComputed.elevationDeg) / 90) * 30);
                          const sx = 40 + Math.cos(rad) * dist;
                          const sy = 40 + Math.sin(rad) * dist;
                          return (
                            <>
                              <line x1="40" y1="40" x2={sx} y2={sy} stroke="#FFD27F" strokeWidth="1.2" />
                              <circle cx={sx} cy={sy} r="4.5" fill="#FFD27F" />
                            </>
                          );
                        })()}
                      </svg>
                      <div className="font-mono-tabular text-[10px] space-y-0.5 text-[var(--sadeem-muted)]">
                        <div>Azimuth: <span className="text-[var(--sadeem-text)] font-bold">{solarComputed.azimuthDeg}°</span></div>
                        <div>Elevation: <span className="text-[var(--sadeem-text)] font-bold">{solarComputed.elevationDeg}°</span></div>
                        <div>Lat: {props.environment.sunPath.lat.toFixed(1)}° · Month {props.environment.sunPath.month}</div>
                      </div>
                    </div>

                    <div className="space-y-2" dir="ltr">
                      <SliderRow
                        label={lang === 'ar' ? 'الساعة' : 'Hour'}
                        value={props.environment.sunPath.hour}
                        min={5}
                        max={21}
                        step={0.25}
                        display={(v) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`}
                        onChange={(v) => updateSunPath({ hour: v })}
                      />
                      <SliderRow
                        label={lang === 'ar' ? 'الشهر' : 'Month'}
                        value={props.environment.sunPath.month}
                        min={1}
                        max={12}
                        step={1}
                        display={(v) => `M${v}`}
                        onChange={(v) => updateSunPath({ month: v })}
                      />
                      <SliderRow
                        label={lang === 'ar' ? 'زاوية الشمال' : 'North Azimuth'}
                        value={props.environment.sunPath.northDeg}
                        min={0}
                        max={355}
                        step={5}
                        display={(v) => `${v}°`}
                        onChange={(v) => updateSunPath({ northDeg: v })}
                      />
                    </div>
                  </div>

                  {/* Feature 21: Lightweight Weather Controls */}
                  <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-3">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-[var(--sadeem-muted)]">
                      <CloudRain className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" />
                      <span>{lang === 'ar' ? 'الطقس والرياح الخفيفة' : 'Lightweight Weather'}</span>
                    </div>
                    <div className="space-y-2" dir="ltr">
                      <SliderRow
                        label={lang === 'ar' ? 'الغيوم' : 'Clouds'}
                        value={props.environment.weather.clouds}
                        min={0}
                        max={1}
                        step={0.05}
                        display={(v) => `${Math.round(v * 100)}%`}
                        onChange={(v) =>
                          props.onUpdateEnvironment({ weather: { ...props.environment.weather, clouds: v } })
                        }
                      />
                      <SliderRow
                        label={lang === 'ar' ? 'كثافة الضباب' : 'Fog Density'}
                        value={props.environment.weather.fog}
                        min={0}
                        max={1}
                        step={0.05}
                        display={(v) => `${Math.round(v * 100)}%`}
                        onChange={(v) =>
                          props.onUpdateEnvironment({ weather: { ...props.environment.weather, fog: v } })
                        }
                      />
                      <SliderRow
                        label={lang === 'ar' ? 'رياح الأشجار' : 'Foliage Wind'}
                        value={props.environment.weather.windStrength}
                        min={0}
                        max={1}
                        step={0.05}
                        display={(v) => `${Math.round(v * 100)}%`}
                        onChange={(v) =>
                          props.onUpdateEnvironment({ weather: { ...props.environment.weather, windStrength: v } })
                        }
                      />
                    </div>
                    <div className="space-y-1.5 text-[11px]">
                      <label className="flex items-center justify-between">
                        <span>{lang === 'ar' ? 'مطر خفيف (Light Rain)' : 'Light Rain Streaks'}</span>
                        <input
                          type="checkbox"
                          checked={props.environment.weather.rain}
                          onChange={(e) =>
                            props.onUpdateEnvironment({
                              weather: { ...props.environment.weather, rain: e.target.checked },
                            })
                          }
                        />
                      </label>
                      <label className="flex items-center justify-between">
                        <span>{lang === 'ar' ? 'لمعة الأرضية المبللة' : 'Wet Ground Sheen'}</span>
                        <input
                          type="checkbox"
                          checked={props.environment.weather.wetGroundSheen}
                          onChange={(e) =>
                            props.onUpdateEnvironment({
                              weather: { ...props.environment.weather, wetGroundSheen: e.target.checked },
                            })
                          }
                        />
                      </label>
                    </div>
                  </div>

                  {/* HDRI & Base Exposure */}
                  <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-3" dir="ltr">
                    <select
                      value={props.environment.hdriId}
                      onChange={(e) => props.onUpdateEnvironment({ hdriId: e.target.value })}
                      className="w-full rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1.5 text-[11px]"
                    >
                      {HDRI_SLOTS.map((h) => (
                        <option key={h.id} value={h.id}>
                          {lang === 'ar' ? h.nameAr : h.nameEn}
                        </option>
                      ))}
                    </select>
                    <SliderRow
                      label={t(lang, 'exposureLabel')}
                      value={props.environment.exposure}
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      display={(v) => v.toFixed(2)}
                      onChange={(v) => props.onUpdateEnvironment({ exposure: v })}
                    />
                  </div>

                  {/* Feature 6: Adobe Color Grading Adjustment Layers & Before/After Split */}
                  <div className="space-y-2.5 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5">
                    <div className="flex items-center justify-between gap-1">
                      <span className="flex items-center gap-1 text-[11px] font-bold">
                        <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" />
                        <span>{lang === 'ar' ? 'تصحيح الألوان (Color Grading)' : 'Color Grading Layers'}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => props.onUpdateColorGrade({ enabled: !props.colorGrade.enabled })}
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          props.colorGrade.enabled
                            ? 'bg-[#4EB6F2] text-[#071A26]'
                            : 'border border-[var(--sadeem-border)] text-[var(--sadeem-muted)]'
                        }`}
                      >
                        {props.colorGrade.enabled
                          ? lang === 'ar'
                            ? 'مفعّل'
                            : 'Active'
                          : lang === 'ar'
                            ? 'معطّل'
                            : 'Off'}
                      </button>
                    </div>

                    {/* LUT / Grading Presets */}
                    <div className="flex flex-wrap gap-1">
                      {[...COLOR_GRADE_PRESETS, ...props.colorGrade.customPresets].map((preset) => {
                        const active = props.colorGrade.presetId === preset.id && props.colorGrade.enabled;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => props.onApplyColorGradePreset(preset)}
                            className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${
                              active
                                ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                                : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-[var(--sadeem-text)] hover:border-[#4EB6F2]'
                            }`}
                          >
                            {lang === 'ar' ? preset.nameAr : preset.nameEn}
                          </button>
                        );
                      })}
                    </div>

                    {/* Before/After Split & Save Custom Preset */}
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          props.onUpdateColorGrade({
                            enabled: true,
                            beforeAfterSplit: !props.colorGrade.beforeAfterSplit,
                          })
                        }
                        className={`flex flex-1 items-center justify-center gap-1 rounded-md border py-1 text-[10px] font-bold ${
                          props.colorGrade.beforeAfterSplit
                            ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] hover:border-[#4EB6F2]'
                        }`}
                      >
                        <Columns2 className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'مقارنة قبل / بعد' : 'Before / After'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={props.onSaveCustomColorGradePreset}
                        className="rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-1 text-[10px] font-semibold hover:border-[#4EB6F2]"
                        title={lang === 'ar' ? 'حفظ كإعداد مخصص' : 'Save Custom Preset'}
                      >
                        <BookmarkPlus className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onUpdateColorGrade({
                            ...DEFAULT_COLOR_GRADE,
                            customPresets: props.colorGrade.customPresets,
                            enabled: props.colorGrade.enabled,
                          })
                        }
                        className="rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2 py-1 text-[10px] font-semibold hover:border-[#4EB6F2]"
                        title={lang === 'ar' ? 'إعادة ضبط' : 'Reset'}
                      >
                        <RotateCcw className="h-3 w-3 text-[var(--sadeem-muted)]" />
                      </button>
                    </div>

                    {props.colorGrade.enabled && (
                      <div className="space-y-1.5 pt-1" dir="ltr">
                        <SliderRow
                          label="Exposure"
                          value={props.colorGrade.exposure}
                          min={-0.6}
                          max={0.6}
                          step={0.02}
                          display={(v) => (v >= 0 ? `+${v.toFixed(2)}` : v.toFixed(2))}
                          onChange={(v) => props.onUpdateColorGrade({ exposure: v, presetId: 'custom' })}
                        />
                        <SliderRow
                          label="Contrast"
                          value={props.colorGrade.contrast}
                          min={-40}
                          max={40}
                          step={2}
                          display={(v) => `${v > 0 ? '+' : ''}${v}`}
                          onChange={(v) => props.onUpdateColorGrade({ contrast: v, presetId: 'custom' })}
                        />
                        <SliderRow
                          label="Highlights"
                          value={props.colorGrade.highlights}
                          min={-40}
                          max={40}
                          step={2}
                          display={(v) => `${v > 0 ? '+' : ''}${v}`}
                          onChange={(v) => props.onUpdateColorGrade({ highlights: v, presetId: 'custom' })}
                        />
                        <SliderRow
                          label="Shadows"
                          value={props.colorGrade.shadows}
                          min={-40}
                          max={40}
                          step={2}
                          display={(v) => `${v > 0 ? '+' : ''}${v}`}
                          onChange={(v) => props.onUpdateColorGrade({ shadows: v, presetId: 'custom' })}
                        />
                        <SliderRow
                          label="Clarity"
                          value={props.colorGrade.clarity}
                          min={-30}
                          max={40}
                          step={2}
                          display={(v) => `${v > 0 ? '+' : ''}${v}`}
                          onChange={(v) => props.onUpdateColorGrade({ clarity: v, presetId: 'custom' })}
                        />
                        <SliderRow
                          label="White Balance"
                          value={props.colorGrade.whiteBalance}
                          min={-40}
                          max={40}
                          step={2}
                          display={(v) => `${v > 0 ? '+' : ''}${v}`}
                          onChange={(v) => props.onUpdateColorGrade({ whiteBalance: v, presetId: 'custom' })}
                        />
                        <SliderRow
                          label="Tint"
                          value={props.colorGrade.tint}
                          min={-30}
                          max={30}
                          step={2}
                          display={(v) => `${v > 0 ? '+' : ''}${v}`}
                          onChange={(v) => props.onUpdateColorGrade({ tint: v, presetId: 'custom' })}
                        />
                        <SliderRow
                          label="Saturation"
                          value={props.colorGrade.saturation}
                          min={-50}
                          max={50}
                          step={2}
                          display={(v) => `${v > 0 ? '+' : ''}${v}`}
                          onChange={(v) => props.onUpdateColorGrade({ saturation: v, presetId: 'custom' })}
                        />
                        <SliderRow
                          label="Vignette"
                          value={props.colorGrade.vignette}
                          min={0}
                          max={60}
                          step={2}
                          display={(v) => `${v}%`}
                          onChange={(v) => props.onUpdateColorGrade({ vignette: v, presetId: 'custom' })}
                        />
                      </div>
                    )}
                  </div>

                  {/* Design Variants */}
                  <div className="space-y-1.5 border-t border-[var(--sadeem-border)] pt-3">
                    <div className="text-[11px] font-bold text-[var(--sadeem-muted)]">{t(lang, 'designVariantsTitle')}</div>
                    {props.designVariants.map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => props.onSelectVariant(v.id)}
                        className={`w-full rounded-lg border px-2.5 py-1.5 text-start ${
                          props.activeVariantId === v.id
                            ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)] hover:bg-[var(--sadeem-elevated)]'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{lang === 'ar' ? v.nameAr : v.nameEn}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* Feature 7: Horizontal Draggable Splitter (Viewport <-> Bottom Dock) */}
      {!hideChrome && !hideDock && (
        <div
          role="separator"
          aria-orientation="horizontal"
          title={lang === 'ar' ? 'اسحب لتغيير ارتفاع الشريط · نقرتين للطي' : 'Drag to resize dock · Double-click to collapse'}
          onPointerDown={(e) => startSplitterDrag('dock', e)}
          onPointerMove={moveSplitterDrag}
          onPointerUp={endSplitterDrag}
          onDoubleClick={() => props.onUpdateWorkspaceLayout({ showDock: false })}
          className="sadeem-splitter-h"
        />
      )}

      {/* ===================================================================== */}
      {/* BOTTOM COLLAPSIBLE ASSET DOCK (z-40)                                   */}
      {/* ===================================================================== */}
      {!hideChrome && studioMode !== 'walk' && (
        <div className="relative z-40 shrink-0 border-t border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--sadeem-border)] px-3 py-1.5 text-xs">
            <div className="flex items-center gap-1" role="tablist">
              {(
                [
                  { id: 'materials', label: t(lang, 'dockMaterials') },
                  { id: 'furniture', label: t(lang, 'dockFurniture') },
                  { id: 'cameras', label: t(lang, 'dockCameras') },
                ] as Array<{ id: BottomDockTab; label: string }>
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={dockTab === tab.id && !zenMode}
                  onClick={() => {
                    setDockTab(tab.id);
                    if (zenMode) props.onToggleZenMode();
                  }}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                    dockTab === tab.id && !zenMode
                      ? 'bg-[#4EB6F2] text-[#071A26]'
                      : 'text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {!hideDock && dockTab === 'materials' && (
                <>
                  <div className="relative hidden sm:block w-44">
                    <Search className="pointer-events-none absolute start-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sadeem-muted)]" />
                    <input
                      type="text"
                      autoComplete="off"
                      spellCheck={false}
                      value={matSearch}
                      onChange={(e) => setMatSearch(e.target.value)}
                      placeholder={t(lang, 'searchMaterials')}
                      className="w-full rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] py-1 ps-7 pe-2 text-[11px]"
                    />
                  </div>
                  {/* Feature 30: AI Material Assistant (BYOK) + Offline Auto-Map */}
                  <button
                    type="button"
                    onClick={props.onOpenAutoMapModal}
                    className="hidden md:flex items-center gap-1 whitespace-nowrap rounded-md border border-[#35A0E0]/50 bg-[#4EB6F2]/12 px-2 py-1 text-[11px] font-semibold text-[var(--sadeem-accent-text)] hover:bg-[#4EB6F2]/20"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{lang === 'ar' ? 'مساعد الخامات الذكي' : 'AI Auto-Map'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onOpenPbrImportModal}
                    className="whitespace-nowrap rounded-md border border-[var(--sadeem-border)] px-2 py-1 text-[11px] font-semibold text-[var(--sadeem-accent-text)] hover:bg-[var(--sadeem-elevated)]"
                  >
                    {t(lang, 'importPbrFolder')}
                  </button>
                </>
              )}

              {/* Feature 19/23/24 + Phase 3 Feature 4: Furnish Sub-Tabs (Furniture | Scatter | Lights | Audio | Hotspots) */}
              {!hideDock && dockTab === 'furniture' && (
                <div className="flex flex-wrap items-center gap-1 rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-0.5 text-[11px]">
                  {(
                    [
                      { id: 'furniture', icon: Armchair, ar: 'الأثاث', en: 'Furniture' },
                      { id: 'scatter', icon: Leaf, ar: 'فرشاة النثر', en: 'Scatter Brush' },
                      { id: 'lights', icon: Lightbulb, ar: 'الإضاءة', en: 'Lights' },
                      { id: 'audio', icon: Volume2, ar: 'الصوت المكاني', en: 'Audio' },
                      { id: 'hotspots', icon: MapPin, ar: 'نقاط المعلومات', en: 'Hotspots' },
                    ] as Array<{
                      id: FurnishSubTab;
                      icon: React.ComponentType<{ className?: string }>;
                      ar: string;
                      en: string;
                    }>
                  ).map((st) => {
                    const Icon = st.icon;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          setFurnishSubTab(st.id);
                          if (st.id !== 'scatter' && props.scatterConfig.active) {
                            props.onUpdateScatterConfig({ active: false });
                          }
                        }}
                        className={`flex items-center gap-1 rounded px-2 py-0.5 font-semibold ${
                          furnishSubTab === st.id
                            ? 'bg-[#4EB6F2] text-[#071A26]'
                            : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                        }`}
                      >
                        <Icon className="h-3 w-3" />
                        <span>{lang === 'ar' ? st.ar : st.en}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  if (!props.workspaceLayout.showDock) {
                    props.onUpdateWorkspaceLayout({ showDock: true });
                  } else {
                    props.onToggleZenMode();
                  }
                }}
                aria-label={t(lang, 'viewToggleDock')}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]"
              >
                <PanelBottom className="h-3.5 w-3.5" />
                <span className="hidden sm:inline" translate="no">Tab</span>
              </button>
            </div>
          </div>

          {!hideDock && (
            <div style={{ height: Math.max(148, Math.min(280, props.workspaceLayout.dockH - 36)) }} className="overflow-hidden">
              {/* TAB 1: PBR MATERIALS */}
              {dockTab === 'materials' && (
                <div className="flex h-full">
                  <div className="w-40 shrink-0 overflow-y-auto border-e border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-1.5 space-y-0.5 text-[11px]">
                    {(
                      [
                        { id: 'all', label: `${t(lang, 'filterAll')} (${props.materials.length})` },
                        { id: 'favorites', label: `${t(lang, 'filterFavorites')} (${props.favoriteMaterialIds.length})` },
                        { id: 'recents', label: `${t(lang, 'filterRecents')} (${props.recentMaterialIds.length})` },
                      ] as const
                    ).map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setMatCategory(cat.id)}
                        className={`block w-full truncate rounded px-2 py-1 text-start font-medium ${
                          matCategory === cat.id
                            ? 'bg-[#4EB6F2] text-[#071A26] font-semibold'
                            : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                    <div className="my-1 border-t border-[var(--sadeem-border)]" />
                    {MATERIAL_CATEGORIES.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setMatCategory(c.id)}
                        className={`block w-full truncate rounded px-2 py-1 text-start font-medium ${
                          matCategory === c.id
                            ? 'bg-[#4EB6F2] text-[#071A26] font-semibold'
                            : 'text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
                        }`}
                      >
                        {lang === 'ar' ? c.nameAr : c.nameEn}
                      </button>
                    ))}
                  </div>

                  <div className="flex-1 overflow-x-auto overflow-y-hidden p-2.5">
                    <div className="flex h-full items-stretch gap-2.5">
                      {filteredMaterials.slice(0, dockVisibleLimit).map((m) => {
                        const isSelected = props.activeMaterialId === m.id;
                        const isFav = props.favoriteMaterialIds.includes(m.id);
                        return (
                          <div
                            key={m.id}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('application/x-sadeem-material', m.id);
                              props.onSelectActiveMaterial(m.id);
                            }}
                            className={`relative flex w-32 shrink-0 flex-col justify-between rounded-xl border p-2 ${
                              isSelected
                                ? 'border-[#4EB6F2] bg-[var(--sadeem-elevated)]'
                                : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)] hover:border-[var(--sadeem-muted)]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                props.onSelectActiveMaterial(m.id);
                                if (studioMode !== 'paint') props.onStudioModeChange('paint');
                              }}
                              className="flex flex-col items-center text-center"
                            >
                              <img
                                src={getMaterialSwatchUrl(m)}
                                alt={lang === 'ar' ? m.nameAr : m.nameEn}
                                width={68}
                                height={68}
                                className="h-[68px] w-[68px] rounded-lg"
                              />
                              <span className="mt-1.5 w-full truncate text-[11px] font-semibold text-[var(--sadeem-text)]">
                                {lang === 'ar' ? m.nameAr : m.nameEn}
                              </span>
                            </button>
                            <div className="mt-1 flex items-center justify-between text-[10px] text-[var(--sadeem-muted)]">
                              <span className="truncate font-mono-tabular" translate="no">
                                {m.resolution} · {m.source === 'Poly Haven' ? 'PH' : m.source === 'ambientCG' ? 'aCG' : 'User'}
                              </span>
                              <button
                                type="button"
                                onClick={() => props.onToggleFavoriteMaterial(m.id)}
                                className={isFav ? 'text-[#4EB6F2]' : 'hover:text-[var(--sadeem-text)]'}
                              >
                                <Star className="h-3 w-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {filteredMaterials.length > dockVisibleLimit && (
                        <button
                          type="button"
                          onClick={() => setDockVisibleLimit((n) => n + 40)}
                          className="shrink-0 rounded-xl border border-[var(--sadeem-border)] px-4 text-xs font-semibold hover:bg-[var(--sadeem-elevated)]"
                        >
                          +{filteredMaterials.length - dockVisibleLimit}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: FURNISH (Furniture / Lights / Audio / Hotspots) */}
              {dockTab === 'furniture' && furnishSubTab === 'furniture' && (
                <div className="flex h-full flex-col">
                  <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3 py-1 text-[11px] text-[var(--sadeem-muted)]">
                    <span>{t(lang, 'clickToPlaceFurniture')}</span>
                    <span className="hidden lg:inline truncate">{t(lang, 'sketchupGuidance')}</span>
                  </div>
                  <div className="flex flex-1 items-stretch gap-2.5 overflow-x-auto p-2.5">
                    {props.furnitureCatalog.map((item) => {
                      const tier = analyzePolycount(item.triangles);
                      const tierColor =
                        tier === 'optimal'
                          ? 'text-[var(--sadeem-success)]'
                          : tier === 'moderate'
                            ? 'text-[var(--sadeem-amber)]'
                            : 'text-[var(--sadeem-danger)]';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('application/x-sadeem-furniture', item.id)}
                          onClick={() => props.onPlaceFurniture(item.id)}
                          className="flex w-44 shrink-0 flex-col justify-between rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5 text-start hover:border-[#4EB6F2]"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <Box className="h-4 w-4 text-[var(--sadeem-accent-text)] shrink-0" />
                            <span dir="ltr" className={`font-mono-tabular text-[10px] font-bold ${tierColor}`}>
                              {compactNumber(item.triangles)} tris
                            </span>
                          </div>
                          <div>
                            <div className="truncate text-xs font-bold">{lang === 'ar' ? item.nameAr : item.nameEn}</div>
                            <div className="truncate text-[10px] text-[var(--sadeem-muted)]">
                              {lang === 'ar' ? item.categoryAr : item.categoryEn} · {item.dimensionsM.join('×')}m
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {dockTab === 'furniture' && furnishSubTab === 'lights' && (
                <div className="flex h-full items-stretch gap-3 overflow-x-auto p-3">
                  {(
                    [
                      { kind: 'spot', ar: 'سبوت لايت معماري', en: 'Architectural Spotlight', k: '3000K · Cone 38°' },
                      { kind: 'cove_led', ar: 'شريط إضاءة مخفية (Cove LED)', en: 'Warm Cove LED Strip', k: '2700K · Indirect' },
                      { kind: 'bollard', ar: 'عمود إضاءة حديقة (Bollard)', en: 'Garden Path Bollard', k: '3000K · Exterior' },
                      { kind: 'point', ar: 'مصباح نقطي ناعم (Point)', en: 'Soft Fill Point Light', k: '3500K · Omni' },
                    ] as Array<{ kind: CustomLightKind; ar: string; en: string; k: string }>
                  ).map((lt) => (
                    <button
                      key={lt.kind}
                      type="button"
                      onClick={() => props.onAddCustomLight(lt.kind)}
                      className="flex w-52 shrink-0 flex-col justify-between rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3 text-start hover:border-[#4EB6F2]"
                    >
                      <div className="flex items-center justify-between">
                        <Lightbulb className="h-5 w-5 text-amber-300" />
                        <Plus className="h-4 w-4 text-[#4EB6F2]" />
                      </div>
                      <div>
                        <div className="text-xs font-bold">{lang === 'ar' ? lt.ar : lt.en}</div>
                        <div dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">{lt.k}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {dockTab === 'furniture' && furnishSubTab === 'audio' && (
                <div className="flex h-full items-stretch gap-3 overflow-x-auto p-3">
                  {(
                    [
                      { preset: 'pool_water', ar: 'خرير ماء المسبح', en: 'Pool Water Ripple', hint: '14m · Loop' },
                      { preset: 'birds_breeze', ar: 'عصافير ونسيم الحديقة', en: 'Garden Birds & Breeze', hint: '22m · Outdoor' },
                      { preset: 'wind', ar: 'حفيف رياح هادئة', en: 'Soft Courtyard Wind', hint: '25m · Loop' },
                      { preset: 'distant_city', ar: 'همس مدينة بعيد', en: 'Distant City Ambience', hint: '35m · Low-Pass' },
                      { preset: 'custom_wav', ar: 'ملف صوتي مخصص (WAV/OGG)', en: 'Custom WAV / OGG Anchor', hint: 'Local File' },
                    ] as Array<{ preset: AudioEmitterPreset; ar: string; en: string; hint: string }>
                  ).map((au) => (
                    <button
                      key={au.preset}
                      type="button"
                      onClick={() => props.onAddAudioEmitter(au.preset)}
                      className="flex w-48 shrink-0 flex-col justify-between rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3 text-start hover:border-[#4EB6F2]"
                    >
                      <div className="flex items-center justify-between">
                        <Volume2 className="h-5 w-5 text-emerald-400" />
                        <Plus className="h-4 w-4 text-[#4EB6F2]" />
                      </div>
                      <div>
                        <div className="text-xs font-bold">{lang === 'ar' ? au.ar : au.en}</div>
                        <div dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">{au.hint}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* Feature 4: Foliage & Prop Scatter Brush (InstancedMesh / MultiMeshInstance3D) */}
              {dockTab === 'furniture' && furnishSubTab === 'scatter' && (
                <div className="flex h-full items-stretch gap-3 overflow-x-auto p-2.5">
                  <div className="flex w-60 shrink-0 flex-col justify-between rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5 text-[11px]">
                    <div className="flex items-center justify-between gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextActive = !props.scatterConfig.active;
                          props.onUpdateScatterConfig({ active: nextActive, eraseMode: false });
                          if (nextActive && studioMode !== 'furnish') props.onStudioModeChange('furnish');
                        }}
                        className={`flex flex-1 items-center justify-center gap-1 rounded-md py-1 font-bold ${
                          props.scatterConfig.active && !props.scatterConfig.eraseMode
                            ? 'bg-[#4EB6F2] text-[#071A26]'
                            : 'border border-[var(--sadeem-border)] text-[var(--sadeem-text)] hover:border-[#4EB6F2]'
                        }`}
                      >
                        <Leaf className="h-3.5 w-3.5" />
                        <span>{props.scatterConfig.active && !props.scatterConfig.eraseMode ? (lang === 'ar' ? 'الفرشاة نشطة' : 'Brush Active') : lang === 'ar' ? 'تفعيل الفرشاة' : 'Paint Scatter'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          props.onUpdateScatterConfig({
                            active: true,
                            eraseMode: !props.scatterConfig.eraseMode,
                          })
                        }
                        title={lang === 'ar' ? 'ممحاة النثر (أو Alt+سحب)' : 'Eraser (or Alt+Drag)'}
                        className={`flex h-7 w-8 items-center justify-center rounded-md border ${
                          props.scatterConfig.active && props.scatterConfig.eraseMode
                            ? 'border-rose-400 bg-rose-500/20 text-rose-300'
                            : 'border-[var(--sadeem-border)] text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                        }`}
                      >
                        <Eraser className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1" dir="ltr">
                      <label className="space-y-0.5">
                        <span className="flex justify-between text-[10px] text-[var(--sadeem-muted)]">
                          <span>Radius</span>
                          <span className="font-mono-tabular">{props.scatterConfig.radiusM.toFixed(1)}m</span>
                        </span>
                        <input
                          type="range"
                          min={0.3}
                          max={2.5}
                          step={0.1}
                          value={props.scatterConfig.radiusM}
                          onChange={(e) => props.onUpdateScatterConfig({ radiusM: parseFloat(e.target.value) })}
                          className="sadeem-range w-full"
                        />
                      </label>
                      <label className="space-y-0.5">
                        <span className="flex justify-between text-[10px] text-[var(--sadeem-muted)]">
                          <span>Density</span>
                          <span className="font-mono-tabular">{props.scatterConfig.density}</span>
                        </span>
                        <input
                          type="range"
                          min={1}
                          max={10}
                          step={1}
                          value={props.scatterConfig.density}
                          onChange={(e) => props.onUpdateScatterConfig({ density: parseInt(e.target.value, 10) })}
                          className="sadeem-range w-full"
                        />
                      </label>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[10px] text-[var(--sadeem-muted)]">
                      <span dir="ltr" className="font-mono-tabular">
                        {props.scatterInstances.length} inst · MultiMesh3D
                      </span>
                      {props.scatterInstances.length > 0 && (
                        <button
                          type="button"
                          onClick={props.onClearScatter}
                          className="font-semibold text-[var(--sadeem-danger)] hover:underline"
                        >
                          {lang === 'ar' ? 'مسح الكل' : 'Clear'}
                        </button>
                      )}
                    </div>
                  </div>

                  {SCATTER_ASSETS.map((asset) => {
                    const active = props.scatterConfig.assetId === asset.id;
                    return (
                      <button
                        key={asset.id}
                        type="button"
                        onClick={() => {
                          props.onUpdateScatterConfig({ assetId: asset.id, active: true, eraseMode: false });
                          if (studioMode !== 'furnish') props.onStudioModeChange('furnish');
                        }}
                        className={`flex w-40 shrink-0 flex-col justify-between rounded-xl border p-2.5 text-start ${
                          active
                            ? 'border-[#35A0E0] bg-[#4EB6F2]/15'
                            : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)] hover:border-[#4EB6F2]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className="h-5 w-5 rounded-full border border-white/25"
                            style={{ backgroundColor: asset.color }}
                          />
                          <span dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
                            {asset.trisPerInstance} tris
                          </span>
                        </div>
                        <div>
                          <div className="truncate text-xs font-bold">
                            {lang === 'ar' ? asset.nameAr : asset.nameEn}
                          </div>
                          <div className="text-[10px] text-[var(--sadeem-muted)]">
                            {lang === 'ar' ? 'اسحب على الأرض للنثر' : 'Drag on floor to scatter'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {dockTab === 'furniture' && furnishSubTab === 'hotspots' && (
                <div className="flex h-full items-stretch gap-3 overflow-x-auto p-3">
                  <button
                    type="button"
                    onClick={props.onAddHotspot}
                    className="flex w-52 shrink-0 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#4EB6F2] bg-[#4EB6F2]/10 p-3 text-center hover:bg-[#4EB6F2]/20"
                  >
                    <MapPin className="h-6 w-6 text-[#4EB6F2]" />
                    <span className="text-xs font-bold">
                      {lang === 'ar' ? 'إضافة نقطة معلومات معمارية جديدة' : 'Place Architectural Hotspot Pin'}
                    </span>
                  </button>
                  {props.hotspots.map((hs) => (
                    <button
                      key={hs.id}
                      type="button"
                      onClick={() => props.onSelectTarget({ kind: 'hotspot', hotspotId: hs.id })}
                      className="flex w-52 shrink-0 flex-col justify-between rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3 text-start hover:border-[#4EB6F2]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="rounded bg-[#4EB6F2] px-1.5 py-0.5 text-[10px] font-bold text-[#071A26]">
                          {hs.areaM2} m²
                        </span>
                        <MapPin className="h-3.5 w-3.5 text-[#4EB6F2]" />
                      </div>
                      <div>
                        <div className="truncate text-xs font-bold">{lang === 'ar' ? hs.titleAr : hs.titleEn}</div>
                        <div className="truncate text-[10px] text-[var(--sadeem-muted)]">
                          {lang === 'ar' ? hs.noteAr : hs.noteEn}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {/* TAB 3: SAVED CAMERAS & DRONE VIDEO QUEUE */}
              {dockTab === 'cameras' && (
                <div className="flex h-full items-stretch gap-2.5 overflow-x-auto p-2.5">
                  <button
                    type="button"
                    onClick={props.onAddCurrentCamera}
                    className="flex w-40 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#4EB6F2]/70 bg-[var(--sadeem-base)] p-3 hover:bg-[var(--sadeem-elevated)]"
                  >
                    <Plus className="h-5 w-5 text-[#4EB6F2]" />
                    <span className="text-xs font-bold">{t(lang, 'addCameraPreset')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={props.onOpenCaptureVideoModal}
                    className="flex w-44 shrink-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-[#35A0E0] bg-[#4EB6F2] p-3 text-[#071A26] hover:bg-[#64C2F6]"
                  >
                    <Video className="h-5 w-5" />
                    <span className="text-xs font-bold">
                      {lang === 'ar' ? 'طابور فيديو الدرون و2× PNG' : 'Drone Video & 2× PNG'}
                    </span>
                  </button>
                  {props.savedCameras.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => props.onJumpToCamera(cam)}
                      className="flex w-48 shrink-0 flex-col justify-between rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-3 text-start hover:border-[#4EB6F2]"
                    >
                      <div className="flex items-center justify-between">
                        <Camera className="h-4 w-4 text-[var(--sadeem-accent-text)]" />
                        <span dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]">
                          FOV {cam.fov}° · {cam.preset}
                        </span>
                      </div>
                      <div className="truncate text-xs font-bold">{lang === 'ar' ? cam.nameAr : cam.nameEn}</div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const MenuBtn: React.FC<{
  label: string;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  accent?: boolean;
  onClick: () => void;
}> = ({ label, shortcut, disabled, danger, accent, onClick }) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-start disabled:opacity-40 ${
      danger
        ? 'text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-danger)]/10'
        : accent
          ? 'font-semibold text-[var(--sadeem-accent-text)] hover:bg-[var(--sadeem-elevated)]'
          : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
    }`}
  >
    <span className="truncate">{label}</span>
    {shortcut && (
      <span dir="ltr" className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]" translate="no">
        {shortcut}
      </span>
    )}
  </button>
);

const SliderRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: (v: number) => string;
  onChange: (v: number) => void;
}> = ({ label, value, min, max, step, display, onChange }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-[11px]">
      <span className="text-[var(--sadeem-muted)]">{label}</span>
      <span className="font-mono-tabular font-semibold">{display(value)}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      aria-label={label}
      className="sadeem-range w-full"
    />
  </div>
);
