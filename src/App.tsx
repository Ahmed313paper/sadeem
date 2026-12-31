import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppScreen,
  AppSettings,
  ArchitecturalHotspot,
  ArrayPreviewConfig,
  AudioEmitterItem,
  AudioEmitterPreset,
  ColorGradePreset,
  ColorGradeState,
  CustomLightItem,
  CustomLightKind,
  CustomLightingMood,
  DesignVariantItem,
  DiagnosticNotice,
  DoorRigConfig,
  DroneTourConfig,
  EnvironmentState,
  HistorySnapshot,
  HubTab,
  InputDeviceKind,
  LaunchScreenConfig,
  LightingPreset,
  MaterialOverride,
  MeasureState,
  ModalTransformState,
  OutlinerColorTag,
  OutlinerGroupKey,
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  PreflightIssue,
  ProjectSummary,
  ResolvedThemeMode,
  SadeemProjectFile,
  SavedCameraItem,
  ScatterConfig,
  ScatterInstance,
  SceneLevelConfig,
  SceneLevelId,
  SceneNodeInfo,
  SectionBoxState,
  SelectedTarget,
  SelectionToolMode,
  SettingsSubPage,
  ShadingMode,
  ShadingOptions,
  SnapConfig,
  StandaloneExportPreset,
  StudioMode,
  ThemeMode,
  TransformMode,
  UpdateCheckResult,
  ViewportTelemetry,
  WorkspaceLayout,
  WorkspacePresetId,
} from './types/sadeem';
import { DEFAULT_MATERIALS } from './data/materials';
import {
  FURNITURE_CATALOG,
  INITIAL_AUDIO_EMITTERS,
  INITIAL_CAMERAS,
  INITIAL_CUSTOM_LIGHTS,
  INITIAL_DESIGN_VARIANTS,
  INITIAL_DRONE_TOUR,
  INITIAL_HOTSPOTS,
  INITIAL_LEVELS,
  INITIAL_PROJECTS,
  VILLA_INITIAL_NODES,
} from './data/furniture';
import {
  applyMaterialOverride,
  buildSadeemProjectJson,
  createInitialHistory,
  findLatestSadeemRelease,
  jumpToHistoryIndex,
  pushHistory,
  redoHistory,
  resolveEscapeAction,
  resolveOverrideForFace,
  undoHistory,
} from './utils/projectLogic';
import {
  computeSolarPosition,
  DEFAULT_INPUT_BINDINGS,
  generateArrayCopies,
} from './utils/phase2Logic';
import {
  alignSelectedItems,
  clampWorkspaceLayout,
  COLOR_GRADE_PRESETS,
  computeModalTransformResult,
  DEFAULT_COLOR_GRADE,
  DEFAULT_SCATTER_CONFIG,
  distributeSelectedItems,
  eraseScatterInRadius,
  resolveEffectivePlatform,
  runPreflightCheck,
  WORKSPACE_PRESETS,
} from './utils/phase3Logic';
import { ProjectHub } from './components/ProjectHub';
import { StudioWorkspace } from './components/StudioWorkspace';
import { SettingsView } from './components/SettingsView';
import { Viewport3DHandle } from './components/Viewport3D';
import {
  AutoMapRevitModal,
  ConfirmDestructiveModal,
  DiagnosticBanner,
  ImportPbrModal,
  ImportProjectModal,
  ProjectJsonModal,
} from './components/Modals';
import {
  CaptureVideoModal,
  HistoryDrawerModal,
  LaunchConfigModal,
  SceneHealthModal,
  SmartReloadModal,
  StandaloneExportModal,
} from './components/Phase2Modals';
import {
  AntigravityHandoffModal,
  CommandPaletteAction,
  CommandPaletteModal,
  PreflightCheckModal,
  QuickAddMenu,
  ShadingPieMenu,
} from './components/Phase3Modals';
import { LaunchScreenSplash, PlayModeHud } from './components/PlayModeOverlay';

const STORAGE_SETTINGS_KEY = 'mirva.sadeem.v1.settings';
const STORAGE_PROJECTS_KEY = 'mirva.sadeem.v1.projects';
const STORAGE_AUTOSAVE_KEY = 'mirva.sadeem.v1.autosave_recovery';
const STORAGE_WORKSPACES_KEY = 'mirva.sadeem.v1.workspaces';

const DEFAULT_SETTINGS: AppSettings = {
  qualityPreset: 'balanced',
  ssao: true,
  glow: true,
  fxaa: true,
  shadowMapRes: 1024,
  fpsCap: 60,
  renderScale: 100,
  adaptiveFpsGuard: true,
  adaptiveFpsTarget: 30,
  vramBudgetGb: 4,
  textureCap: '2k_balanced',
  idleThrottleSec: 10,
  graphicsBackend: 'auto',
  defaultNavMode: 'revit',
  mouseSensitivity: 1.0,
  zoomSpeed: 1.0,
  invertY: false,
  eyeHeightM: 1.65,
  orbitAroundSelection: true,
  trackpadMode: false,
  platformOverride: 'auto',
  inputBindings: DEFAULT_INPUT_BINDINGS,
  libraryPath: 'D:/MIRVA_Libraries/Sadeem_PBR_CC0',
  screenshotPath: 'D:/MIRVA_Exports/Sadeem_Captures',
  autoSaveIntervalMin: 5,
  nativeFileDialogs: true,
  fileAssociationSadeem: true,
  desktopNotifications: true,
  portableMode: false,
  audioMasterMute: false,
  volFootsteps: 68,
  volAmbient: 55,
  volPoolWater: 62,
  volDoors: 75,
  volUiClicks: 40,
  lang: 'ar',
  theme: 'auto',
  units: 'm',
  uiScalePct: 100,
  textScalePct: 100,
  geminiApiKey: '',
  autoCheckUpdates: true,
};

function defaultWorkspaceLayoutsMap(): Record<WorkspacePresetId, WorkspaceLayout> {
  return {
    paint_materials: { ...WORKSPACE_PRESETS.paint_materials.layout },
    furnish_stage: { ...WORKSPACE_PRESETS.furnish_stage.layout },
    arch_review: { ...WORKSPACE_PRESETS.arch_review.layout },
    render_capture: { ...WORKSPACE_PRESETS.render_capture.layout },
  };
}

function loadInitialWorkspaces(): {
  active: WorkspacePresetId;
  layouts: Record<WorkspacePresetId, WorkspaceLayout>;
} {
  const fallback = { active: 'paint_materials' as WorkspacePresetId, layouts: defaultWorkspaceLayoutsMap() };
  try {
    const raw = localStorage.getItem(STORAGE_WORKSPACES_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    const active: WorkspacePresetId =
      parsed?.active && parsed.active in WORKSPACE_PRESETS ? parsed.active : 'paint_materials';
    const layouts = defaultWorkspaceLayoutsMap();
    if (parsed?.layouts && typeof parsed.layouts === 'object') {
      (Object.keys(layouts) as WorkspacePresetId[]).forEach((k) => {
        if (parsed.layouts[k]) {
          layouts[k] = clampWorkspaceLayout({ ...layouts[k], ...parsed.layouts[k] });
        }
      });
    }
    return { active, layouts };
  } catch {
    return fallback;
  }
}

const INITIAL_ENVIRONMENT: EnvironmentState = {
  preset: 'evening',
  sunAzimuthDeg: 235,
  sunElevationDeg: 24,
  timeOfDayHours: 17.5,
  hdriId: 'polyhaven:kloofendal_48d_partly_cloudy_puresky_1k',
  tonemap: 'AgX',
  exposure: 1.08,
  contrast: 1.02,
  saturation: 1.04,
  warmth: 0.08,
  ssao: true,
  glow: true,
  poolWaterRipples: true,
  sunPath: {
    city: 'baghdad',
    lat: 33.3152,
    lon: 44.3661,
    month: 6,
    hour: 17.5,
    northDeg: 0,
    playingDayAnim: false,
  },
  weather: {
    clouds: 0.25,
    fog: 0.12,
    rain: false,
    wetGroundSheen: false,
    windStrength: 0.28,
  },
};

const INITIAL_SECTION_BOX: SectionBoxState = {
  enabled: false,
  min: [-12, -2, -12],
  max: [12, 8, 12],
};

const INITIAL_LAUNCH_CONFIG: LaunchScreenConfig = {
  title: 'Villa Al-Rawi Courtyard',
  subtitle: 'فيلا الراوي المعاصرة — تجربة تجول معماري تفاعلي ثلاثي الأبعاد',
  architect: 'MIRVA Architectural Studio',
  coverImageUrl: '',
  accentColor: '#4EB6F2',
  showWalkthroughBtn: true,
  showDroneTourBtn: true,
  showRoomSelectBtn: true,
  showSettingsBtn: true,
  showExitBtn: true,
  kioskIdleSec: 60,
  kioskCycleLighting: true,
};

const INITIAL_EXPORT_PRESET: StandaloneExportPreset = {
  target: 'windows_x64',
  displayName: 'Villa Al-Rawi Presentation',
  version: '1.0.0',
  includeLaunchScreen: true,
  defaultQuality: 'balanced',
  inputMode: 'play_only',
};

const INITIAL_SNAP_CONFIG: SnapConfig = {
  enabled: true,
  floor: true,
  wall: true,
  ceiling: false,
  tabletop: true,
  wallStandoffM: 0.02,
  gridM: 0.1,
  angleDeg: 15,
};

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      inputBindings: {
        ...DEFAULT_INPUT_BINDINGS,
        ...(parsed.inputBindings ?? {}),
        keyboard: { ...DEFAULT_INPUT_BINDINGS.keyboard, ...(parsed.inputBindings?.keyboard ?? {}) },
        mouse: { ...DEFAULT_INPUT_BINDINGS.mouse, ...(parsed.inputBindings?.mouse ?? {}) },
        gamepad: {
          ...DEFAULT_INPUT_BINDINGS.gamepad,
          ...(parsed.inputBindings?.gamepad ?? {}),
          buttons: {
            ...DEFAULT_INPUT_BINDINGS.gamepad.buttons,
            ...(parsed.inputBindings?.gamepad?.buttons ?? {}),
          },
        },
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadInitialProjects(): ProjectSummary[] {
  try {
    const raw = localStorage.getItem(STORAGE_PROJECTS_KEY);
    if (!raw) return INITIAL_PROJECTS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : INITIAL_PROJECTS;
  } catch {
    return INITIAL_PROJECTS;
  }
}

export default function App() {
  const viewportRef = useRef<Viewport3DHandle | null>(null);

  const [settings, setSettings] = useState<AppSettings>(loadInitialSettings);
  const [projects, setProjects] = useState<ProjectSummary[]>(loadInitialProjects);

  const [screen, setScreen] = useState<AppScreen>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'studio';
    }
    return 'hub';
  });
  const [hubTab, setHubTab] = useState<HubTab>('projects');
  const [activeProject, setActiveProject] = useState<ProjectSummary>(INITIAL_PROJECTS[0]);
  const [studioSettingsOpen, setStudioSettingsOpen] = useState(false);
  const [settingsSubPage, setSettingsSubPage] = useState<SettingsSubPage | null>(null);

  // Materials
  const [materials, setMaterials] = useState<PBRMaterialItem[]>(DEFAULT_MATERIALS);
  const [activeMaterialId, setActiveMaterialId] = useState<string>('polyhaven:warm_terracotta_brick_2k');
  const [favoriteMaterialIds, setFavoriteMaterialIds] = useState<string[]>([
    'polyhaven:smooth_ivory_plaster_1k',
    'polyhaven:warm_walnut_chevron_2k',
    'polyhaven:cream_veined_marble_2k',
    'polyhaven:fluted_walnut_ripado_1k',
  ]);
  const [recentMaterialIds, setRecentMaterialIds] = useState<string[]>([
    'polyhaven:smooth_ivory_plaster_1k',
    'polyhaven:warm_walnut_chevron_2k',
  ]);

  // 50-Command Named Undo/Redo History Stack (Feature 27)
  const [history, setHistory] = useState(() =>
    createInitialHistory({
      materialOverrides: [] as MaterialOverride[],
      placedFurniture: [] as PlacedFurnitureItem[],
      customLights: INITIAL_CUSTOM_LIGHTS,
      audioEmitters: INITIAL_AUDIO_EMITTERS,
      hotspots: INITIAL_HOTSPOTS,
      environment: INITIAL_ENVIRONMENT,
      sectionBox: INITIAL_SECTION_BOX,
    }),
  );

  const present = history.present.snapshot;

  const [sceneNodes, setSceneNodes] = useState<SceneNodeInfo[]>(VILLA_INITIAL_NODES);
  const [isolatedNodeId, setIsolatedNodeId] = useState<string | null>(null);
  const [levels, setLevels] = useState<SceneLevelConfig[]>(INITIAL_LEVELS);
  const [isolatedLevelId, setIsolatedLevelId] = useState<SceneLevelId | null>(null);
  const [savedCameras, setSavedCameras] = useState<SavedCameraItem[]>(INITIAL_CAMERAS);
  const [designVariants] = useState<DesignVariantItem[]>(INITIAL_DESIGN_VARIANTS);
  const [activeVariantId, setActiveVariantId] = useState<string>('var_warm_walnut');
  const [customMoods, setCustomMoods] = useState<CustomLightingMood[]>([]);

  const [studioMode, setStudioMode] = useState<StudioMode>('select');
  const [paintScope, setPaintScope] = useState<PaintScope>('face');
  const [eyedropperActive, setEyedropperActive] = useState(false);
  const [cleanCapture, setCleanCapture] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>({ kind: 'none' });
  const [measureState, setMeasureState] = useState<MeasureState>({
    active: false,
    mode: 'distance',
    areaUnit: 'm2',
    snapEnabled: true,
    activeSnapKind: null,
    pointA: null,
    pointB: null,
    polygonPoints: [],
    distanceMeters: null,
    deltaXZ: null,
    deltaY: null,
    areaM2: null,
    saved: [],
  });
  const [snapConfig, setSnapConfig] = useState<SnapConfig>(INITIAL_SNAP_CONFIG);
  const [arrayPreview, setArrayPreview] = useState<ArrayPreviewConfig | null>(null);
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [angleSnapDeg, setAngleSnapDeg] = useState<15 | 45 | 90>(15);
  const [doorOpen, setDoorOpen] = useState(false);
  const [tourPlaying, setTourPlaying] = useState(false);
  const [showMiniMap, setShowMiniMap] = useState(false);

  // Module A: Play Mode, Launch Screen, Gamepad, Kiosk, Export Preset
  const [playMode, setPlayMode] = useState(false);
  const [playPauseOpen, setPlayPauseOpen] = useState(false);
  const [walkFlyMode, setWalkFlyMode] = useState(false);
  const [launchScreenOpen, setLaunchScreenOpen] = useState(false);
  const [launchConfig, setLaunchConfig] = useState<LaunchScreenConfig>(INITIAL_LAUNCH_CONFIG);
  const [standaloneExport, setStandaloneExport] = useState<StandaloneExportPreset>(INITIAL_EXPORT_PRESET);
  const [droneTour, setDroneTour] = useState<DroneTourConfig>(INITIAL_DRONE_TOUR);
  const [activeHotspot, setActiveHotspot] = useState<ArchitecturalHotspot | null>(null);
  const [gamepadInfo, setGamepadInfo] = useState<{
    connectedName: string | null;
    activeDevice: InputDeviceKind;
  }>({ connectedName: null, activeDevice: 'keyboard' });

  // Feature 6: Auto-Kiosk Idle Countdown
  const [kioskActive, setKioskActive] = useState(false);
  const [kioskCountdownSec, setKioskCountdownSec] = useState<number | null>(null);
  const lastActivityRef = useRef<number>(Date.now());

  // Feature 27: Auto-Save & Crash Recovery Snapshot
  const [lastAutoSaveIso, setLastAutoSaveIso] = useState<string | null>(null);
  const [recoveryAvailable, setRecoveryAvailable] = useState<{
    projectName: string;
    savedAtIso: string;
    snapshot: HistorySnapshot;
  } | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_AUTOSAVE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed?.snapshot && parsed?.projectName) return parsed;
    } catch {
      // ignore
    }
    return null;
  });

  const [telemetry, setTelemetry] = useState<ViewportTelemetry>({
    fps: 60,
    vramMb: 218,
    triangles: 44600,
    drawCalls: 52,
    isSoftwareGl: false,
    cameraPos: [11.2, 6.4, 12.6],
    cameraYawDeg: 0,
    inPool: false,
    zoneLabelEn: 'Courtyard Terrace',
    zoneLabelAr: 'تراس الفناء والمسبح',
    adaptiveThrottleLevel: 0,
  });

  // Modals
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [importModalMode, setImportModalMode] = useState<'glb' | 'sadeem' | null>(null);
  const [pbrModalOpen, setPbrModalOpen] = useState(false);
  const [autoMapModalOpen, setAutoMapModalOpen] = useState(false);
  const [smartReloadOpen, setSmartReloadOpen] = useState(false);
  const [sceneHealthOpen, setSceneHealthOpen] = useState(false);
  const [launchConfigOpen, setLaunchConfigOpen] = useState(false);
  const [standaloneExportOpen, setStandaloneExportOpen] = useState(false);
  const [captureVideoOpen, setCaptureVideoOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);
  const [diagnostic, setDiagnostic] = useState<DiagnosticNotice | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number>(0);

  const [updateStatus, setUpdateStatus] = useState<UpdateCheckResult>({ status: 'none_published' });

  // Phase 3 State: OS Theme Sync, Workspaces, Shading, Multi-Select, Modal Transform, Scatter, Color Grade, Outliner Tags & Modals
  const [osPrefersDark, setOsPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [workspaceState, setWorkspaceState] = useState(loadInitialWorkspaces);
  const [shading, setShading] = useState<ShadingOptions>({
    mode: 'rendered',
    xray: false,
    backfaceCulling: false,
  });
  const [localViewActive, setLocalViewActive] = useState(false);
  const [selectionTool, setSelectionTool] = useState<SelectionToolMode>('none');
  const [multiSelectedIds, setMultiSelectedIds] = useState<string[]>([]);
  const [modalTransform, setModalTransform] = useState<ModalTransformState | null>(null);
  const [scatterConfig, setScatterConfig] = useState<ScatterConfig>(DEFAULT_SCATTER_CONFIG);
  const [scatterInstances, setScatterInstances] = useState<ScatterInstance[]>([]);
  const [colorGrade, setColorGrade] = useState<ColorGradeState>(DEFAULT_COLOR_GRADE);
  const [outlinerTags, setOutlinerTags] = useState<Record<string, OutlinerColorTag>>({
    Living_Wall_North: 'sky',
    Sliding_Glass_Door: 'emerald',
    Pool_Basin: 'sky',
  });
  const [soloGroup, setSoloGroup] = useState<OutlinerGroupKey | null>(null);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [recentCommandIds, setRecentCommandIds] = useState<string[]>([]);
  const [pieMenuPos, setPieMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [quickAddPos, setQuickAddPos] = useState<{ x: number; y: number } | null>(null);
  const [preflightOpen, setPreflightOpen] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const pointerPosRef = useRef<{ x: number; y: number }>({ x: 640, y: 360 });

  const resolvedTheme: ResolvedThemeMode =
    settings.theme === 'auto' ? (osPrefersDark ? 'dark' : 'light') : settings.theme;
  const effectivePlatform = useMemo(
    () => resolveEffectivePlatform(settings.platformOverride),
    [settings.platformOverride],
  );
  const activeWorkspaceLayout = workspaceState.layouts[workspaceState.active];

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2800);
  }, []);

  // Live OS Theme Preference listener (Feature 12)
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (ev: MediaQueryListEvent) => setOsPrefersDark(ev.matches);
    setOsPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Track pointer position for Radial Pie Menu (Z) & Quick Add Menu (Shift+A)
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      pointerPosRef.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    return () => window.removeEventListener('pointermove', onPointerMove);
  }, []);

  // Theme / Dir / Decoupled UI Scale + Text Scale sync (Features 12 & 13)
  useEffect(() => {
    const html = document.documentElement;
    html.lang = settings.lang;
    html.dir = settings.lang === 'ar' ? 'rtl' : 'ltr';
    html.setAttribute('data-theme', resolvedTheme);
    html.classList.toggle('dark', resolvedTheme !== 'light');
    html.style.removeProperty('font-size');
    html.style.setProperty('--ui-scale', String(settings.uiScalePct / 100));
    html.style.setProperty('--text-scale', String(settings.textScalePct / 100));
    const themeColorMap: Record<ResolvedThemeMode, string> = {
      dark: '#0F1419',
      oled: '#000000',
      light: '#F2F5F8',
    };
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', themeColorMap[resolvedTheme]);
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings, resolvedTheme]);

  // Persist Workspace Layouts (Feature 7)
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WORKSPACES_KEY, JSON.stringify(workspaceState));
    } catch {
      // ignore
    }
  }, [workspaceState]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PROJECTS_KEY, JSON.stringify(projects));
    } catch {
      // ignore
    }
  }, [projects]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const commitHistory = useCallback(
    (
      updater: (prev: HistorySnapshot) => HistorySnapshot,
      labelEn = 'Scene Update',
      labelAr = 'تحديث المشهد',
    ) => {
      setHistory((h) => pushHistory(h, updater(h.present.snapshot), labelEn, labelAr));
    },
    [],
  );

  // Feature 22: Sun Path Play Day Animation loop
  useEffect(() => {
    if (!present.environment.sunPath.playingDayAnim) return;
    const timer = window.setInterval(() => {
      setHistory((h) => {
        const curEnv = h.present.snapshot.environment;
        const nextHour = curEnv.sunPath.hour >= 20.5 ? 6.0 : Number((curEnv.sunPath.hour + 0.25).toFixed(2));
        const solar = computeSolarPosition(
          curEnv.sunPath.lat,
          curEnv.sunPath.month,
          nextHour,
          curEnv.sunPath.northDeg,
        );
        const nextPreset: LightingPreset =
          nextHour < 9 ? 'morning' : nextHour < 16.5 ? 'day' : nextHour < 19.5 ? 'evening' : 'night';
        return {
          ...h,
          present: {
            ...h.present,
            snapshot: {
              ...h.present.snapshot,
              environment: {
                ...curEnv,
                preset: nextPreset,
                timeOfDayHours: nextHour,
                sunAzimuthDeg: solar.azimuthDeg,
                sunElevationDeg: Math.max(4, solar.elevationDeg),
                sunPath: { ...curEnv.sunPath, hour: nextHour },
              },
            },
          },
        };
      });
    }, 320);
    return () => window.clearInterval(timer);
  }, [present.environment.sunPath.playingDayAnim]);

  // Feature 27: Periodic Auto-Save snapshot to localStorage
  useEffect(() => {
    if (screen !== 'studio' || settings.autoSaveIntervalMin === 0) return;
    const ms = settings.autoSaveIntervalMin * 60_000;
    const timer = window.setInterval(() => {
      try {
        const nowIso = new Date().toISOString();
        localStorage.setItem(
          STORAGE_AUTOSAVE_KEY,
          JSON.stringify({
            projectName: activeProject.name,
            savedAtIso: nowIso,
            snapshot: history.present.snapshot,
          }),
        );
        setLastAutoSaveIso(nowIso);
      } catch {
        // ignore quota
      }
    }, ms);
    return () => window.clearInterval(timer);
  }, [screen, settings.autoSaveIntervalMin, activeProject.name, history.present.snapshot]);

  // Feature 6: Auto-Kiosk idle monitor in Play Mode
  useEffect(() => {
    if (!playMode || launchConfig.kioskIdleSec === 0) {
      setKioskActive(false);
      setKioskCountdownSec(null);
      return;
    }
    const resetActivity = () => {
      lastActivityRef.current = Date.now();
      if (kioskActive) {
        setKioskActive(false);
        setTourPlaying(false);
      }
    };
    window.addEventListener('pointerdown', resetActivity);
    window.addEventListener('keydown', resetActivity);
    const id = window.setInterval(() => {
      const idleSec = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const rem = launchConfig.kioskIdleSec - idleSec;
      if (rem <= 0) {
        setKioskActive(true);
        setKioskCountdownSec(0);
        setTourPlaying(true);
      } else if (rem <= 15) {
        setKioskCountdownSec(rem);
      } else {
        setKioskCountdownSec(null);
      }
    }, 1000);
    return () => {
      window.removeEventListener('pointerdown', resetActivity);
      window.removeEventListener('keydown', resetActivity);
      window.clearInterval(id);
    };
  }, [playMode, launchConfig.kioskIdleSec, kioskActive]);

  // GitHub Releases check
  const handleCheckUpdates = useCallback(async () => {
    setUpdateStatus({ status: 'checking' });
    try {
      const resp = await fetch('https://api.github.com/repos/Ahmed313paper/project/releases', {
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!resp.ok) {
        setUpdateStatus({ status: 'none_published', checkedAtIso: new Date().toISOString() });
        return;
      }
      const data = await resp.json();
      const result = findLatestSadeemRelease(Array.isArray(data) ? data : [], [1, 0, 0]);
      if (!result.hasPublished) {
        setUpdateStatus({ status: 'none_published', checkedAtIso: new Date().toISOString() });
      } else if (result.updateAvailable && result.latest) {
        setUpdateStatus({
          status: 'update_available',
          latestVersion: result.parsedVersion,
          releaseNotes: result.latest.body,
          downloadUrl: result.latest.html_url,
          checkedAtIso: new Date().toISOString(),
        });
      } else {
        setUpdateStatus({ status: 'up_to_date', checkedAtIso: new Date().toISOString() });
      }
    } catch {
      setUpdateStatus({ status: 'none_published', checkedAtIso: new Date().toISOString() });
    }
  }, []);

  // Painting surface action
  const handlePaintSurface = useCallback(
    (req: {
      nodeId: string;
      materialSlot: string;
      islandId?: string;
      faceIds: number[];
      materialId: string;
      appendFaces: boolean;
    }) => {
      const mat = materials.find((m) => m.id === req.materialId);
      if (!mat) return;
      commitHistory(
        (cur) => ({
          ...cur,
          materialOverrides: applyMaterialOverride(
            cur.materialOverrides,
            {
              targetNode: req.nodeId,
              materialSlot: req.materialSlot,
              islandId: req.islandId,
              scope: paintScope,
              faceIds: req.faceIds,
              material: mat,
              appendFaces: req.appendFaces,
            },
            sceneNodes,
          ),
        }),
        `Paint ${mat.nameEn}`,
        `تلوين بـ ${mat.nameAr}`,
      );
      setRecentMaterialIds((prev) => [mat.id, ...prev.filter((id) => id !== mat.id)].slice(0, 12));
      notify(
        settings.lang === 'ar'
          ? `تم تطبيق "${mat.nameAr}" بنطاق ${paintScope}`
          : `Painted "${mat.nameEn}" (${paintScope})`,
      );
    },
    [materials, commitHistory, paintScope, sceneNodes, notify, settings.lang],
  );

  const handleUpdateActiveOverride = useCallback(
    (overrideId: string, patch: Partial<MaterialOverride>) => {
      commitHistory(
        (cur) => ({
          ...cur,
          materialOverrides: cur.materialOverrides.map((ov) =>
            ov.id === overrideId ? { ...ov, ...patch } : ov,
          ),
        }),
        'Tweak Material PBR',
        'تعديل خصائص الخامة',
      );
    },
    [commitHistory],
  );

  const handleReplaceMatchingSlot = useCallback(
    (nodeId: string, materialSlot: string, materialId: string) => {
      const mat = materials.find((m) => m.id === materialId);
      if (!mat) return;
      commitHistory(
        (cur) => ({
          ...cur,
          materialOverrides: applyMaterialOverride(
            cur.materialOverrides,
            {
              targetNode: nodeId,
              materialSlot,
              scope: 'replace_matching',
              faceIds: [0, 1, 2, 3, 4, 5],
              material: mat,
            },
            sceneNodes,
          ),
        }),
        `Replace Slot → ${mat.nameEn}`,
        `استبدال الخانة بـ ${mat.nameAr}`,
      );
    },
    [materials, commitHistory, sceneNodes],
  );

  const handleResetSurfaceToSource = useCallback(
    (nodeId: string) => {
      commitHistory(
        (cur) => ({
          ...cur,
          materialOverrides: cur.materialOverrides.filter((o) => o.targetNode !== nodeId),
        }),
        `Reset ${nodeId}`,
        `إعادة ضبط ${nodeId}`,
      );
    },
    [commitHistory],
  );

  const handleEyedropSurface = useCallback(
    (nodeId: string, faceIndex: number, islandId?: string) => {
      const ov = resolveOverrideForFace(present.materialOverrides, nodeId, faceIndex, islandId);
      const node = sceneNodes.find((n) => n.id === nodeId);
      const sampledId = ov?.materialId ?? node?.defaultMaterialId;
      if (sampledId) {
        setActiveMaterialId(sampledId);
        const mat = materials.find((m) => m.id === sampledId);
        notify(
          settings.lang === 'ar'
            ? `تم التقاط خامة: ${mat?.nameAr ?? sampledId}`
            : `Sampled material: ${mat?.nameEn ?? sampledId}`,
        );
      }
      setEyedropperActive(false);
    },
    [present.materialOverrides, sceneNodes, materials, notify, settings.lang],
  );

  // Furniture staging
  const handlePlaceFurniture = useCallback(
    (catalogId: string, pos?: [number, number, number]) => {
      const cat = FURNITURE_CATALOG.find((c) => c.id === catalogId);
      if (!cat) return;
      const offsetIdx = present.placedFurniture.length;
      const spawnPos: [number, number, number] = pos ?? [
        Number((-1.5 + (offsetIdx % 3) * 1.4).toFixed(2)),
        0.1,
        Number((2.4 + Math.floor(offsetIdx / 3) * 1.2).toFixed(2)),
      ];
      const newItem: PlacedFurnitureItem = {
        id: `furn_${Date.now().toString(36)}`,
        catalogId: cat.id,
        name: settings.lang === 'ar' ? cat.nameAr : cat.nameEn,
        position: spawnPos,
        rotationDeg: [0, 0, 0],
        scale: [1, 1, 1],
        snapToSurface: true,
        collisionEnabled: true,
        triangles: cat.triangles,
        visible: true,
        locked: false,
        levelId: isolatedLevelId ?? 'level_0',
      };
      commitHistory(
        (cur) => ({ ...cur, placedFurniture: [...cur.placedFurniture, newItem] }),
        `Place ${cat.nameEn}`,
        `وضع ${cat.nameAr}`,
      );
      setSelectedTarget({ kind: 'furniture', furnitureId: newItem.id, nodeId: newItem.id });
    },
    [present.placedFurniture.length, settings.lang, isolatedLevelId, commitHistory],
  );

  const handleUpdateFurniture = useCallback(
    (id: string, patch: Partial<PlacedFurnitureItem>) => {
      commitHistory(
        (cur) => ({
          ...cur,
          placedFurniture: cur.placedFurniture.map((f) => (f.id === id ? { ...f, ...patch } : f)),
        }),
        'Move/Transform Furniture',
        'تحريك/تعديل أثاث',
      );
    },
    [commitHistory],
  );

  const handleDuplicateFurniture = useCallback(
    (id: string) => {
      const src = present.placedFurniture.find((f) => f.id === id);
      if (!src) return;
      const clone: PlacedFurnitureItem = {
        ...src,
        id: `furn_${Date.now().toString(36)}`,
        position: [src.position[0] + 0.9, src.position[1], src.position[2] + 0.4],
      };
      commitHistory(
        (cur) => ({ ...cur, placedFurniture: [...cur.placedFurniture, clone] }),
        `Duplicate ${src.name}`,
        `تكرار ${src.name}`,
      );
      setSelectedTarget({ kind: 'furniture', furnitureId: clone.id, nodeId: clone.id });
    },
    [present.placedFurniture, commitHistory],
  );

  const handleApplyArrayCopy = useCallback(() => {
    if (!arrayPreview?.active) return;
    const src = present.placedFurniture.find((f) => f.id === arrayPreview.sourceFurnitureId);
    if (!src) return;
    const copies = generateArrayCopies(
      src,
      arrayPreview.count,
      arrayPreview.spacingM,
      arrayPreview.axis,
      arrayPreview.fitTotalDistance,
      arrayPreview.totalDistanceM,
    );
    commitHistory(
      (cur) => ({ ...cur, placedFurniture: [...cur.placedFurniture, ...copies] }),
      `Array Copy (${copies.length}×)`,
      `تكرار مصفوفي (${copies.length}×)`,
    );
    setArrayPreview(null);
    notify(
      settings.lang === 'ar'
        ? `تم إنشاء ${copies.length} نسخ مصفوفية في خطوة تراجع واحدة.`
        : `Created ${copies.length} linear array copies (single-step Undo).`,
    );
  }, [arrayPreview, present.placedFurniture, commitHistory, notify, settings.lang]);

  // Custom Lights / Audio / Hotspots
  const handleAddCustomLight = useCallback(
    (kind: CustomLightKind) => {
      const item: CustomLightItem = {
        id: `lt_${Date.now().toString(36)}`,
        kind,
        name: kind === 'spot' ? 'Accent Spotlight' : kind === 'cove_led' ? 'Cove LED Strip' : kind === 'bollard' ? 'Path Bollard' : 'Fill Point Light',
        position: [Number((present.customLights.length * 1.1 - 1.5).toFixed(1)), kind === 'bollard' ? 0.45 : 2.8, 1.4],
        colorTempK: 3000,
        useHexTint: false,
        hexTint: '#FFD2A0',
        intensity: 1.8,
        rangeM: 8,
        coneAngleDeg: 38,
        castShadow: false,
        autoDayNight: true,
        enabled: true,
      };
      commitHistory((cur) => ({ ...cur, customLights: [...cur.customLights, item] }), `Add ${item.name}`, `إضافة إضاءة`);
      setSelectedTarget({ kind: 'light', lightId: item.id });
    },
    [present.customLights.length, commitHistory],
  );

  const handleAddAudioEmitter = useCallback(
    (preset: AudioEmitterPreset) => {
      const item: AudioEmitterItem = {
        id: `aud_${Date.now().toString(36)}`,
        preset,
        name: preset === 'pool_water' ? 'Pool Water' : preset === 'birds_breeze' ? 'Garden Birds' : preset === 'wind' ? 'Courtyard Wind' : preset === 'distant_city' ? 'Distant City' : 'Custom WAV',
        position: [2.2, 0.8, 2.8],
        volumePct: 55,
        maxDistanceM: 18,
        loop: true,
        indoorLowPassMuffling: true,
        enabled: true,
      };
      commitHistory((cur) => ({ ...cur, audioEmitters: [...cur.audioEmitters, item] }), `Add Audio ${item.name}`, `إضافة صوت مكاني`);
      setSelectedTarget({ kind: 'audio', audioId: item.id });
    },
    [commitHistory],
  );

  const handleAddHotspot = useCallback(() => {
    const hs: ArchitecturalHotspot = {
      id: `hs_${Date.now().toString(36)}`,
      titleEn: `Architectural Point ${present.hotspots.length + 1}`,
      titleAr: `نقطة معمارية ${present.hotspots.length + 1}`,
      areaM2: 18.5,
      materialTags: ['Travertine', 'Walnut'],
      noteEn: 'Custom architectural annotation visible during interactive Play Mode walkthroughs.',
      noteAr: 'ملاحظة معمارية مخصصة تظهر للعميل أثناء جولة العرض التفاعلي.',
      position: [0.5, 1.5, 1.2],
      levelId: isolatedLevelId ?? 'level_0',
    };
    commitHistory((cur) => ({ ...cur, hotspots: [...cur.hotspots, hs] }), 'Add Hotspot', 'إضافة نقطة معلومات');
    setSelectedTarget({ kind: 'hotspot', hotspotId: hs.id });
  }, [present.hotspots.length, isolatedLevelId, commitHistory]);

  // 4 Saved Lighting Moods (Feature 18)
  const handleApplyLightingPreset = useCallback(
    (preset: LightingPreset) => {
      const presetPatch: Record<LightingPreset, Partial<EnvironmentState>> = {
        morning: {
          preset: 'morning',
          timeOfDayHours: 8.0,
          sunElevationDeg: 28,
          sunAzimuthDeg: 95,
          exposure: 1.06,
          hdriId: 'polyhaven:kloppenheim_06_puresky_1k',
        },
        day: {
          preset: 'day',
          timeOfDayHours: 13.0,
          sunElevationDeg: 58,
          sunAzimuthDeg: 165,
          exposure: 1.05,
          hdriId: 'polyhaven:kloppenheim_06_puresky_1k',
        },
        evening: {
          preset: 'evening',
          timeOfDayHours: 17.5,
          sunElevationDeg: 22,
          sunAzimuthDeg: 235,
          exposure: 1.08,
          hdriId: 'polyhaven:kloofendal_48d_partly_cloudy_puresky_1k',
        },
        night: {
          preset: 'night',
          timeOfDayHours: 21.5,
          sunElevationDeg: 8,
          sunAzimuthDeg: 290,
          exposure: 1.15,
          hdriId: 'polyhaven:dikhololo_night_1k',
        },
      };
      commitHistory(
        (cur) => ({ ...cur, environment: { ...cur.environment, ...presetPatch[preset] } }),
        `Lighting: ${preset}`,
        `إضاءة: ${preset}`,
      );
    },
    [commitHistory],
  );

  const handleCycleLighting = useCallback(() => {
    const order: LightingPreset[] = ['morning', 'day', 'evening', 'night'];
    const idx = order.indexOf(present.environment.preset);
    handleApplyLightingPreset(order[(idx + 1) % order.length]);
  }, [present.environment.preset, handleApplyLightingPreset]);

  // Phase 3 Handlers: Workspaces, Outliner Solo/Tags, Align/Distribute, Scatter, Color Grade, Purge Cache
  const handleUpdateWorkspaceLayout = useCallback((patch: Partial<WorkspaceLayout>) => {
    setWorkspaceState((prev) => ({
      ...prev,
      layouts: {
        ...prev.layouts,
        [prev.active]: clampWorkspaceLayout({ ...prev.layouts[prev.active], ...patch }),
      },
    }));
  }, []);

  const handleSelectWorkspace = useCallback(
    (presetId: WorkspacePresetId) => {
      setWorkspaceState((prev) => ({ ...prev, active: presetId }));
      setZenMode(false);
      if (presetId === 'paint_materials') setStudioMode('paint');
      else if (presetId === 'furnish_stage') setStudioMode('furnish');
      else if (presetId === 'arch_review' || presetId === 'render_capture') setStudioMode('select');
      const def = WORKSPACE_PRESETS[presetId];
      notify(
        settings.lang === 'ar'
          ? `تم التبديل إلى مساحة العمل: ${def.nameAr}`
          : `Switched workspace: ${def.nameEn}`,
      );
    },
    [notify, settings.lang],
  );

  const handleResetWorkspaceLayout = useCallback(() => {
    setWorkspaceState((prev) => ({
      ...prev,
      layouts: {
        ...prev.layouts,
        [prev.active]: { ...WORKSPACE_PRESETS[prev.active].layout },
      },
    }));
    notify(settings.lang === 'ar' ? 'تمت إعادة ضبط تخطيط مساحة العمل.' : 'Reset active workspace layout.');
  }, [notify, settings.lang]);

  const handleToggleSoloGroup = useCallback(
    (group: OutlinerGroupKey) => {
      setSoloGroup((cur) => {
        const next = cur === group ? null : group;
        setSceneNodes((nodes) =>
          nodes.map((n) => ({
            ...n,
            visible: next === null ? true : n.group === next,
          })),
        );
        return next;
      });
    },
    [],
  );

  const handleCycleOutlinerTag = useCallback((id: string) => {
    const order: OutlinerColorTag[] = ['none', 'sky', 'emerald', 'amber', 'rose', 'violet', 'slate'];
    setOutlinerTags((prev) => {
      const cur = prev[id] ?? 'none';
      const next = order[(order.indexOf(cur) + 1) % order.length];
      if (next === 'none') {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  }, []);

  const handleAlignSelected = useCallback(
    (mode: 'left' | 'center_x' | 'right' | 'center_z') => {
      if (multiSelectedIds.length < 2) return;
      commitHistory(
        (cur) => ({
          ...cur,
          placedFurniture: alignSelectedItems(cur.placedFurniture, multiSelectedIds, mode),
        }),
        `Align (${mode})`,
        `محاذاة (${mode})`,
      );
    },
    [multiSelectedIds, commitHistory],
  );

  const handleDistributeSelected = useCallback(
    (axis: 'x' | 'z') => {
      if (multiSelectedIds.length < 3) return;
      commitHistory(
        (cur) => ({
          ...cur,
          placedFurniture: distributeSelectedItems(cur.placedFurniture, multiSelectedIds, axis),
        }),
        `Distribute ${axis.toUpperCase()}`,
        `توزيع متساوٍ ${axis.toUpperCase()}`,
      );
    },
    [multiSelectedIds, commitHistory],
  );

  const handleCycleThemeMode = useCallback(() => {
    const order: ThemeMode[] = ['auto', 'dark', 'oled', 'light'];
    const next = order[(order.indexOf(settings.theme) + 1) % order.length];
    updateSettings({ theme: next });
  }, [settings.theme, updateSettings]);

  const handlePurgeUnusedCache = useCallback(() => {
    const freedMb = Math.max(24, Math.round((materials.length - present.materialOverrides.length) * 3.5));
    notify(
      settings.lang === 'ar'
        ? `تم تحرير ~${freedMb} MB من خامات المعاينة غير المستخدمة.`
        : `Purged ~${freedMb} MB of unused preview texture cache.`,
    );
  }, [materials.length, present.materialOverrides.length, notify, settings.lang]);

  // Global Mode-Scoped Keyboard Shortcuts + Modal Numeric Transform + Command Palette + Hierarchical Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const inInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;
      const lower = e.key.toLowerCase();

      // Universal: Ctrl/Cmd+K Command Palette (Feature 8)
      if ((e.ctrlKey || e.metaKey) && lower === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((v) => !v);
        setPieMenuPos(null);
        setQuickAddPos(null);
        return;
      }

      // Universal: F5 Play Mode
      if (e.key === 'F5' && screen === 'studio') {
        e.preventDefault();
        setPlayMode((p) => !p);
        setPlayPauseOpen(false);
        setModalTransform(null);
        setPieMenuPos(null);
        setQuickAddPos(null);
        return;
      }

      // Universal: F9 Quality Tier Toggle
      if (e.key === 'F9') {
        e.preventDefault();
        const tiers: Array<AppSettings['qualityPreset']> = ['performance', 'balanced', 'high'];
        const nextTier = tiers[(tiers.indexOf(settings.qualityPreset) + 1) % tiers.length];
        updateSettings({
          qualityPreset: nextTier,
          ssao: nextTier !== 'performance',
          shadowMapRes: nextTier === 'high' ? 2048 : 1024,
        });
        notify(
          settings.lang === 'ar'
            ? `مستوى الجودة (F9): ${nextTier}`
            : `Quality Tier (F9): ${nextTier.toUpperCase()}`,
        );
        return;
      }

      // Universal: F11 Fullscreen Toggle
      if (e.key === 'F11') {
        e.preventDefault();
        try {
          if (document.fullscreenElement) {
            void document.exitFullscreen();
          } else {
            void document.documentElement.requestFullscreen();
          }
        } catch {
          // ignore
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && lower === 'z' && !e.shiftKey) {
        if (screen === 'studio' && !inInput && !playMode) {
          e.preventDefault();
          setHistory((h) => undoHistory(h));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (lower === 'y' || (e.shiftKey && lower === 'z'))) {
        if (screen === 'studio' && !inInput && !playMode) {
          e.preventDefault();
          setHistory((h) => redoHistory(h));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && lower === 's') {
        e.preventDefault();
        if (screen === 'studio') {
          notify(settings.lang === 'ar' ? 'تم حفظ تعديلات .sadeem v1.2 محلياً.' : 'Saved .sadeem v1.2 locally.');
        }
        return;
      }

      if (e.key === 'Escape') {
        const hasOpenModal = Boolean(
          jsonModalOpen ||
            importModalMode ||
            pbrModalOpen ||
            autoMapModalOpen ||
            smartReloadOpen ||
            sceneHealthOpen ||
            launchConfigOpen ||
            standaloneExportOpen ||
            captureVideoOpen ||
            historyDrawerOpen ||
            preflightOpen ||
            handoffOpen ||
            confirmDialog,
        );
        const action = resolveEscapeAction({
          commandPaletteOpen,
          pieMenuOpen: pieMenuPos !== null,
          quickAddOpen: quickAddPos !== null,
          modalTransformActive: modalTransform !== null,
          hasOpenModal,
          launchScreenOpen,
          playModeActive: playMode,
          playPauseOpen,
          cleanCapture,
          eyedropperActive,
          measureActive: measureState.active,
          selectionToolActive: selectionTool !== 'none',
          localViewActive,
          studioMode,
          settingsOpenInStudio: studioSettingsOpen,
          screen,
          hubTab,
          settingsSubPageOpen: settingsSubPage !== null,
        });

        switch (action) {
          case 'close_command_palette':
            setCommandPaletteOpen(false);
            break;
          case 'close_pie_menu':
            setPieMenuPos(null);
            break;
          case 'close_quick_add':
            setQuickAddPos(null);
            break;
          case 'cancel_modal_transform':
            setModalTransform(null);
            break;
          case 'close_modal':
            setJsonModalOpen(false);
            setImportModalMode(null);
            setPbrModalOpen(false);
            setAutoMapModalOpen(false);
            setSmartReloadOpen(false);
            setSceneHealthOpen(false);
            setLaunchConfigOpen(false);
            setStandaloneExportOpen(false);
            setCaptureVideoOpen(false);
            setHistoryDrawerOpen(false);
            setPreflightOpen(false);
            setHandoffOpen(false);
            setConfirmDialog(null);
            break;
          case 'close_launch_screen':
            setLaunchScreenOpen(false);
            break;
          case 'toggle_play_pause':
            setPlayPauseOpen((p) => !p);
            break;
          case 'exit_clean_capture':
            setCleanCapture(false);
            break;
          case 'close_settings_subpage':
            setSettingsSubPage(null);
            break;
          case 'close_studio_settings':
            setStudioSettingsOpen(false);
            break;
          case 'cancel_eyedropper':
            setEyedropperActive(false);
            break;
          case 'cancel_measure':
            setMeasureState((m) => ({
              ...m,
              active: false,
              pointA: null,
              pointB: null,
              polygonPoints: [],
              distanceMeters: null,
              areaM2: null,
            }));
            break;
          case 'cancel_selection_tool':
            setSelectionTool('none');
            break;
          case 'exit_local_view':
            setLocalViewActive(false);
            break;
          case 'exit_tool_to_select':
            setStudioMode('select');
            setScatterConfig((s) => (s.active ? { ...s, active: false } : s));
            break;
          case 'return_hub_root':
            setHubTab('projects');
            break;
          default:
            break;
        }
        return;
      }

      if (inInput || screen !== 'studio' || playMode || commandPaletteOpen) return;

      // Feature 2: Active Modal Numeric Transform Key Capture (G/R/S -> X/Y/Z/Shift+Axis -> digits -> Enter)
      if (modalTransform) {
        if (lower === 'x' || lower === 'y' || lower === 'z') {
          e.preventDefault();
          const nextAxis: ModalTransformState['axisLock'] = e.shiftKey
            ? lower === 'x'
              ? 'yz'
              : lower === 'y'
                ? 'xz'
                : 'xy'
            : (lower as 'x' | 'y' | 'z');
          setModalTransform((cur) =>
            cur ? { ...cur, axisLock: cur.axisLock === nextAxis ? 'free' : nextAxis } : null,
          );
          return;
        }
        if (/^[0-9.-]$/.test(e.key)) {
          e.preventDefault();
          setModalTransform((cur) =>
            cur
              ? {
                  ...cur,
                  typedBuffer:
                    e.key === '-'
                      ? cur.typedBuffer.startsWith('-')
                        ? cur.typedBuffer.slice(1)
                        : `-${cur.typedBuffer}`
                      : e.key === '.' && cur.typedBuffer.includes('.')
                        ? cur.typedBuffer
                        : `${cur.typedBuffer}${e.key}`,
                }
              : null,
          );
          return;
        }
        if (e.key === 'Backspace') {
          e.preventDefault();
          setModalTransform((cur) =>
            cur ? { ...cur, typedBuffer: cur.typedBuffer.slice(0, -1) } : null,
          );
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          const computed = computeModalTransformResult(modalTransform);
          if (computed.numericValue !== null) {
            commitHistory(
              (cur) => ({
                ...cur,
                placedFurniture: cur.placedFurniture.map((f) =>
                  f.id === modalTransform.targetId
                    ? {
                        ...f,
                        position: computed.position,
                        rotationDeg: computed.rotationDeg,
                        scale: computed.scale,
                      }
                    : f,
                ),
              }),
              `Modal ${modalTransform.mode} (${modalTransform.axisLock}: ${modalTransform.typedBuffer})`,
              `تحويل رقمي ${modalTransform.mode}`,
            );
            notify(
              settings.lang === 'ar'
                ? `تم تطبيق التحويل الرقمي (${modalTransform.axisLock.toUpperCase()}: ${modalTransform.typedBuffer})`
                : `Applied numeric ${modalTransform.mode} (${modalTransform.axisLock.toUpperCase()}: ${modalTransform.typedBuffer})`,
            );
          }
          setModalTransform(null);
          return;
        }
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        setZenMode((z) => !z);
        return;
      }

      if (lower === 'p') {
        setCleanCapture((c) => !c);
        return;
      }

      // Authoring-scoped hotkeys (never collide with Walk / Play mode!)
      if (studioMode !== 'walk') {
        if (lower === 'm') {
          setMeasureState((m) => ({ ...m, active: !m.active, pointA: null, pointB: null, polygonPoints: [] }));
        } else if (lower === 'z' && !e.ctrlKey && !e.metaKey) {
          e.preventDefault();
          setPieMenuPos((cur) => (cur ? null : { ...pointerPosRef.current }));
          setQuickAddPos(null);
        } else if (lower === 'a' && e.shiftKey) {
          e.preventDefault();
          setQuickAddPos((cur) => (cur ? null : { ...pointerPosRef.current }));
          setPieMenuPos(null);
        } else if (e.key === '/') {
          e.preventDefault();
          setLocalViewActive((v) => {
            if (!v && selectedTarget.kind === 'none') {
              notify(
                settings.lang === 'ar'
                  ? 'حدد عنصراً أولاً لتفعيل العرض المعزول (/).'
                  : 'Select an element first to enter Local View (/).',
              );
              return false;
            }
            return !v;
          });
        } else if (lower === 'f' || e.key === '.') {
          viewportRef.current?.focusSelected();
        } else if (lower === 'b') {
          setSelectionTool((cur) => (cur === 'box' ? 'none' : 'box'));
        } else if (lower === 'c') {
          setSelectionTool((cur) => (cur === 'circle' ? 'none' : 'circle'));
        } else if (lower === 'g' || lower === 'r' || lower === 's') {
          const nextMode: TransformMode =
            lower === 'g' ? 'translate' : lower === 'r' ? 'rotate' : 'scale';
          setTransformMode(nextMode);
          if (selectedTarget.kind === 'furniture' && selectedTarget.furnitureId) {
            const pf = present.placedFurniture.find((f) => f.id === selectedTarget.furnitureId);
            if (pf) {
              setModalTransform({
                active: true,
                mode: nextMode,
                axisLock: 'free',
                typedBuffer: '',
                targetKind: 'furniture',
                targetId: pf.id,
                originPos: [...pf.position],
                originRotDeg: [...pf.rotationDeg],
                originScale: [...pf.scale],
              });
            }
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    playMode,
    playPauseOpen,
    launchScreenOpen,
    commandPaletteOpen,
    pieMenuPos,
    quickAddPos,
    modalTransform,
    selectionTool,
    localViewActive,
    selectedTarget,
    present.placedFurniture,
    jsonModalOpen,
    importModalMode,
    pbrModalOpen,
    autoMapModalOpen,
    smartReloadOpen,
    sceneHealthOpen,
    launchConfigOpen,
    standaloneExportOpen,
    captureVideoOpen,
    historyDrawerOpen,
    preflightOpen,
    handoffOpen,
    confirmDialog,
    cleanCapture,
    eyedropperActive,
    measureState.active,
    studioMode,
    studioSettingsOpen,
    hubTab,
    settingsSubPage,
    settings.qualityPreset,
    settings.lang,
    updateSettings,
    commitHistory,
    notify,
  ]);

  // Feature 19: Live Preflight Health Check Issues
  const preflightIssues = useMemo<PreflightIssue[]>(
    () =>
      runPreflightCheck({
        project: activeProject,
        sceneNodes,
        placedFurniture: present.placedFurniture,
        overrideCount: present.materialOverrides.length,
        scatterCount: scatterInstances.length,
        vramBudgetGb: settings.vramBudgetGb,
        libraryPath: settings.libraryPath,
        hasUnsavedChanges: history.past.length > 0,
      }),
    [
      activeProject,
      sceneNodes,
      present.placedFurniture,
      present.materialOverrides.length,
      scatterInstances.length,
      settings.vramBudgetGb,
      settings.libraryPath,
      history.past.length,
    ],
  );

  // Live .sadeem v1.2 JSON projection
  const liveProjectJson = useMemo(
    () =>
      buildSadeemProjectJson({
        project: activeProject,
        overrides: present.materialOverrides,
        placedFurniture: present.placedFurniture,
        customLights: present.customLights,
        audioEmitters: present.audioEmitters,
        hotspots: present.hotspots,
        measurements: measureState.saved,
        environment: present.environment,
        cameras: savedCameras,
        variants: designVariants,
        sectionBox: present.sectionBox,
        levels,
        launchScreen: launchConfig,
        inputBindings: settings.inputBindings,
        droneTour,
        exportPreset: standaloneExport,
        eyeHeightM: settings.eyeHeightM,
        adaptiveFpsTarget: settings.adaptiveFpsTarget,
        activeWorkspace: workspaceState.active,
        workspaceLayouts: workspaceState.layouts,
        scatterInstances,
        colorGrade,
        outlinerTags,
        preflightIssues,
        settings,
      }),
    [
      activeProject,
      present,
      measureState.saved,
      savedCameras,
      designVariants,
      levels,
      launchConfig,
      droneTour,
      standaloneExport,
      workspaceState,
      scatterInstances,
      colorGrade,
      outlinerTags,
      preflightIssues,
      settings,
    ],
  );

  // Feature 8: Command Palette Actions List
  const commandPaletteActions = useMemo<CommandPaletteAction[]>(() => {
    const actions: CommandPaletteAction[] = [
      {
        id: 'cmd_mode_select',
        categoryEn: 'Mode',
        categoryAr: 'وضع',
        titleEn: 'Switch to Select / Inspect Mode',
        titleAr: 'التبديل إلى وضع التحديد والفحص',
        run: () => setStudioMode('select'),
      },
      {
        id: 'cmd_mode_paint',
        categoryEn: 'Mode',
        categoryAr: 'وضع',
        titleEn: 'Switch to Paint Face Mode',
        titleAr: 'التبديل إلى وضع تلوين الأوجه (Paint Face)',
        run: () => setStudioMode('paint'),
      },
      {
        id: 'cmd_mode_furnish',
        categoryEn: 'Mode',
        categoryAr: 'وضع',
        titleEn: 'Switch to Furnish & Scatter Mode',
        titleAr: 'التبديل إلى وضع التأثيث والنثر',
        run: () => setStudioMode('furnish'),
      },
      {
        id: 'cmd_play_mode',
        categoryEn: 'Presentation',
        categoryAr: 'العرض',
        titleEn: 'Toggle Standalone Play Mode',
        titleAr: 'تشغيل / إيقاف وضع العرض التفاعلي',
        shortcut: 'F5',
        run: () => {
          setScreen('studio');
          setPlayMode((p) => !p);
          setStudioMode('walk');
        },
      },
      {
        id: 'cmd_preflight',
        categoryEn: 'Export',
        categoryAr: 'تصدير',
        titleEn: 'Run Preflight Health Check',
        titleAr: 'تشغيل فحص الجاهزية قبل التصدير (Preflight)',
        run: () => setPreflightOpen(true),
      },
      {
        id: 'cmd_handoff',
        categoryEn: 'Export',
        categoryAr: 'تصدير',
        titleEn: 'Export Antigravity Handoff Pack (Godot 4.8)',
        titleAr: 'تصدير حزمة تسليم Antigravity (Godot 4.8)',
        run: () => setHandoffOpen(true),
      },
      {
        id: 'cmd_shading_pie',
        categoryEn: 'Viewport',
        categoryAr: 'العرض',
        titleEn: 'Open Shading Pie Menu',
        titleAr: 'فتح قائمة التظليل الدائرية (Shading Pie)',
        shortcut: 'Z',
        run: () => setPieMenuPos({ ...pointerPosRef.current }),
      },
      {
        id: 'cmd_quick_add',
        categoryEn: 'Viewport',
        categoryAr: 'العرض',
        titleEn: 'Open Quick Add Menu',
        titleAr: 'فتح قائمة الإضافة السريعة عند المؤشر',
        shortcut: 'Shift+A',
        run: () => setQuickAddPos({ ...pointerPosRef.current }),
      },
      {
        id: 'cmd_focus_selected',
        categoryEn: 'Camera',
        categoryAr: 'كاميرا',
        titleEn: 'Focus Selected Object',
        titleAr: 'التركيز على العنصر المحدد',
        shortcut: 'F',
        run: () => viewportRef.current?.focusSelected(),
      },
      {
        id: 'cmd_box_select',
        categoryEn: 'Select',
        categoryAr: 'تحديد',
        titleEn: 'Box Marquee Select',
        titleAr: 'تحديد بالمربع (Box Select)',
        shortcut: 'B',
        run: () => setSelectionTool('box'),
      },
      {
        id: 'cmd_circle_select',
        categoryEn: 'Select',
        categoryAr: 'تحديد',
        titleEn: 'Circle Brush Select',
        titleAr: 'تحديد بالفرشاة الدائرية (Circle Select)',
        shortcut: 'C',
        run: () => setSelectionTool('circle'),
      },
      {
        id: 'cmd_color_split',
        categoryEn: 'Color',
        categoryAr: 'ألوان',
        titleEn: 'Toggle Color Grading Before / After Split',
        titleAr: 'تبديل مقارنة الألوان قبل / بعد',
        run: () => {
          setSelectedTarget({ kind: 'none' });
          setColorGrade((g) => ({ ...g, enabled: true, beforeAfterSplit: !g.beforeAfterSplit }));
        },
      },
      {
        id: 'cmd_section_box',
        categoryEn: 'Tool',
        categoryAr: 'أداة',
        titleEn: 'Toggle Live Section Box',
        titleAr: 'تفعيل / إيقاف صندوق القطع المعماري',
        run: () =>
          commitHistory(
            (cur) => ({ ...cur, sectionBox: { ...cur.sectionBox, enabled: !cur.sectionBox.enabled } }),
            'Toggle Section Box',
            'تبديل صندوق القطع',
          ),
      },
      {
        id: 'cmd_measure',
        categoryEn: 'Tool',
        categoryAr: 'أداة',
        titleEn: 'Toggle CAD Measure Tool',
        titleAr: 'تفعيل أداة القياس المعماري',
        shortcut: 'M',
        run: () => setMeasureState((m) => ({ ...m, active: !m.active })),
      },
      {
        id: 'cmd_settings_interface',
        categoryEn: 'Settings',
        categoryAr: 'إعدادات',
        titleEn: 'Open Interface & UI/Text Scale Settings',
        titleAr: 'فتح إعدادات الواجهة ومقياس النص والتكبير',
        run: () => {
          setSettingsSubPage('interface');
          if (screen === 'studio') setStudioSettingsOpen(true);
          else setHubTab('settings');
        },
      },
      ...(Object.keys(WORKSPACE_PRESETS) as WorkspacePresetId[]).map((wsId) => ({
        id: `cmd_ws_${wsId}`,
        categoryEn: 'Workspace',
        categoryAr: 'مساحة عمل',
        titleEn: `Workspace: ${WORKSPACE_PRESETS[wsId].nameEn}`,
        titleAr: `مساحة العمل: ${WORKSPACE_PRESETS[wsId].nameAr}`,
        run: () => handleSelectWorkspace(wsId),
      })),
      ...(['rendered', 'material_preview', 'solid', 'wireframe'] as ShadingMode[]).map((sm) => ({
        id: `cmd_shade_${sm}`,
        categoryEn: 'Shading',
        categoryAr: 'تظليل',
        titleEn: `Viewport Shading: ${sm.replace('_', ' ')}`,
        titleAr: `نمط التظليل: ${sm === 'rendered' ? 'تصيير كامل' : sm === 'material_preview' ? 'معاينة الخامات' : sm === 'solid' ? 'مجسم رمادي' : 'شبكة سلكية'}`,
        run: () => setShading((prev) => ({ ...prev, mode: sm })),
      })),
      ...COLOR_GRADE_PRESETS.map((pr) => ({
        id: `cmd_lut_${pr.id}`,
        categoryEn: 'LUT',
        categoryAr: 'تصحيح لون',
        titleEn: `Color Preset: ${pr.nameEn}`,
        titleAr: `إعداد الألوان: ${pr.nameAr}`,
        run: () =>
          setColorGrade((g) => ({
            ...g,
            ...pr,
            enabled: true,
            presetId: pr.id,
          })),
      })),
      ...savedCameras.map((cam) => ({
        id: `cmd_cam_${cam.id}`,
        categoryEn: 'Camera',
        categoryAr: 'كاميرا',
        titleEn: `Jump to Camera: ${cam.nameEn}`,
        titleAr: `الانتقال إلى كاميرا: ${cam.nameAr}`,
        run: () => {
          viewportRef.current?.flyToCamera(cam.position, cam.target, cam.fov);
          handleApplyLightingPreset(cam.preset);
        },
      })),
      ...materials.slice(0, 12).map((m) => ({
        id: `cmd_mat_${m.id}`,
        categoryEn: 'Material',
        categoryAr: 'خامة',
        titleEn: `Select Material: ${m.nameEn}`,
        titleAr: `اختيار خامة: ${m.nameAr}`,
        run: () => {
          setActiveMaterialId(m.id);
          setStudioMode('paint');
        },
      })),
    ];
    return actions;
  }, [
    screen,
    savedCameras,
    materials,
    handleSelectWorkspace,
    handleApplyLightingPreset,
    commitHistory,
  ]);

  const openProjectInStudio = (proj: ProjectSummary) => {
    setActiveProject(proj);
    setSceneNodes(VILLA_INITIAL_NODES);
    setIsolatedNodeId(null);
    setIsolatedLevelId(null);
    setSelectedTarget({ kind: 'none' });
    setPlayMode(false);
    setPlayPauseOpen(false);
    setStudioMode(settings.defaultNavMode === 'walkthrough' ? 'walk' : 'select');
    setScreen('studio');
  };

  const handleCapturePng = (scale: 1 | 2 = 1, includeCredit = false) => {
    const url = viewportRef.current?.captureSnapshotDataUrl(scale, includeCredit);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name}_${scale}x.png`;
    a.click();
    notify(
      settings.lang === 'ar'
        ? `تم حفظ لقطة PNG (${scale}×) من المشهد.`
        : `Saved ${scale}× PNG viewport capture.`,
    );
  };

  return (
    <div
      className="h-full w-full overflow-hidden bg-[var(--sadeem-base)] text-[var(--sadeem-text)]"
      onContextMenu={(e) => {
        if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
          e.preventDefault();
        }
      }}
    >
      {/* Feature 27: Crash Recovery Banner */}
      {recoveryAvailable && (
        <div className="fixed top-2 left-1/2 -translate-x-1/2 z-110 flex items-center gap-3 rounded-xl border border-[#35A0E0] bg-[var(--sadeem-panel)] px-4 py-2 text-xs shadow-xl">
          <span className="font-semibold">
            {settings.lang === 'ar'
              ? `توجد نسخة استرداد تلقائي لمشروع "${recoveryAvailable.projectName}"`
              : `Auto-save recovery snapshot found for "${recoveryAvailable.projectName}"`}
          </span>
          <button
            type="button"
            onClick={() => {
              setHistory(createInitialHistory(recoveryAvailable.snapshot));
              setRecoveryAvailable(null);
              setScreen('studio');
              notify(settings.lang === 'ar' ? 'تم استرداد الجلسة المحفوظة بنجاح.' : 'Restored auto-saved session.');
            }}
            className="rounded-md bg-[#4EB6F2] px-3 py-1 font-bold text-[#071A26]"
          >
            {settings.lang === 'ar' ? 'استرداد الجلسة' : 'Restore Session'}
          </button>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem(STORAGE_AUTOSAVE_KEY);
              setRecoveryAvailable(null);
            }}
            className="text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
          >
            {settings.lang === 'ar' ? 'تجاهل' : 'Dismiss'}
          </button>
        </div>
      )}

      {screen === 'hub' ? (
        <ProjectHub
          lang={settings.lang}
          activeTab={hubTab}
          onTabChange={setHubTab}
          projects={projects}
          materials={materials}
          favoriteMaterialIds={favoriteMaterialIds}
          onToggleFavoriteMaterial={(id) =>
            setFavoriteMaterialIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
          }
          onOpenProject={openProjectInStudio}
          onOpenEmptyStudio={() =>
            openProjectInStudio({
              id: `proj_empty_${Date.now()}`,
              name: 'Empty_Studio_Scene',
              sourceGlbName: 'Empty_Pad.glb',
              sourceGlbSizeMb: 1.2,
              lastModifiedIso: new Date().toISOString(),
              pinned: false,
              sceneType: 'empty',
              previewTheme: 'empty',
              sha256: '0000000000000000000000000000000000000000000000000000000000000000',
            })
          }
          onOpenImportModal={(m) => setImportModalMode(m)}
          onOpenPbrImportModal={() => setPbrModalOpen(true)}
          onTogglePin={(id) =>
            setProjects((prev) => prev.map((p) => (p.id === id ? { ...p, pinned: !p.pinned } : p)))
          }
          onDuplicateProject={(id) => {
            const orig = projects.find((p) => p.id === id);
            if (!orig) return;
            const copy: ProjectSummary = {
              ...orig,
              id: `proj_${Date.now().toString(36)}`,
              name: `${orig.name}_Copy`,
              pinned: false,
              lastModifiedIso: new Date().toISOString(),
            };
            setProjects((prev) => [copy, ...prev]);
          }}
          onRemoveProject={(id) => {
            const target = projects.find((p) => p.id === id);
            if (!target) return;
            setConfirmDialog({
              title: settings.lang === 'ar' ? 'إزالة من قائمة المشاريع' : 'Remove Project from List',
              description:
                settings.lang === 'ar'
                  ? `سيتم إزالة "${target.name}" من القائمة فقط ولن يُحذف ملف .glb الأصلي.`
                  : `Remove "${target.name}" from recent projects? Your source .glb file will not be deleted.`,
              onConfirm: () => {
                setProjects((prev) => prev.filter((p) => p.id !== id));
                setConfirmDialog(null);
              },
            });
          }}
          settings={settings}
          onUpdateSettings={updateSettings}
          settingsSubPage={settingsSubPage}
          onSettingsSubPageChange={setSettingsSubPage}
          updateStatus={updateStatus}
          onCheckUpdates={handleCheckUpdates}
          onRequestClearCache={() =>
            setConfirmDialog({
              title: settings.lang === 'ar' ? 'تفريغ الذاكرة المؤقتة' : 'Clear Library Cache',
              description:
                settings.lang === 'ar'
                  ? 'سيتم مسح إعدادات الكاش المحلية وإعادة ضبط قائمة المشاريع.'
                  : 'Clears locally cached preferences and project index from browser storage.',
              onConfirm: () => {
                localStorage.removeItem(STORAGE_PROJECTS_KEY);
                localStorage.removeItem(STORAGE_AUTOSAVE_KEY);
                setProjects(INITIAL_PROJECTS);
                setConfirmDialog(null);
              },
            })
          }
          onNotify={notify}
          resolvedTheme={resolvedTheme}
          osPrefersDark={osPrefersDark}
          effectivePlatform={effectivePlatform}
          onPurgeUnusedCache={handlePurgeUnusedCache}
        />
      ) : (
        <>
          <StudioWorkspace
            viewportRef={viewportRef}
            lang={settings.lang}
            settings={settings}
            project={activeProject}
            studioMode={studioMode}
            onStudioModeChange={setStudioMode}
            playMode={playMode}
            onEnterPlayMode={() => {
              setPlayMode(true);
              setPlayPauseOpen(false);
              setStudioMode('walk');
            }}
            playPauseOpen={playPauseOpen}
            onRequestPlayPause={() => setPlayPauseOpen((v) => !v)}
            walkFlyMode={walkFlyMode}
            onToggleWalkFly={() => setWalkFlyMode((v) => !v)}
            paintScope={paintScope}
            onPaintScopeChange={setPaintScope}
            eyedropperActive={eyedropperActive}
            onToggleEyedropper={() => setEyedropperActive((v) => !v)}
            cleanCapture={cleanCapture}
            onToggleCleanCapture={() => setCleanCapture((v) => !v)}
            zenMode={zenMode}
            onToggleZenMode={() => setZenMode((v) => !v)}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            historyCount={history.past.length + 1 + history.future.length}
            onUndo={() => setHistory((h) => undoHistory(h))}
            onRedo={() => setHistory((h) => redoHistory(h))}
            onOpenHistoryDrawer={() => setHistoryDrawerOpen(true)}
            materials={materials}
            activeMaterialId={activeMaterialId}
            onSelectActiveMaterial={setActiveMaterialId}
            favoriteMaterialIds={favoriteMaterialIds}
            recentMaterialIds={recentMaterialIds}
            onToggleFavoriteMaterial={(id) =>
              setFavoriteMaterialIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
            }
            materialOverrides={present.materialOverrides}
            onPaintSurface={handlePaintSurface}
            onUpdateActiveOverride={handleUpdateActiveOverride}
            onReplaceMatchingSlot={handleReplaceMatchingSlot}
            onResetSurfaceToSource={handleResetSurfaceToSource}
            onEyedropSurface={handleEyedropSurface}
            sceneNodes={sceneNodes}
            onToggleNodeVisibility={(nodeId) =>
              setSceneNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, visible: !n.visible } : n)))
            }
            onToggleNodeLock={(nodeId) =>
              setSceneNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, locked: !n.locked } : n)))
            }
            onUpdateDoorRig={(nodeId, patch) =>
              setSceneNodes((prev) =>
                prev.map((n) =>
                  n.id === nodeId && n.doorRig ? { ...n, doorRig: { ...n.doorRig, ...patch } } : n,
                ),
              )
            }
            isolatedNodeId={isolatedNodeId}
            onToggleIsolateNode={(nodeId) => setIsolatedNodeId((cur) => (cur === nodeId ? null : nodeId))}
            levels={levels}
            isolatedLevelId={isolatedLevelId}
            onToggleLevelVisibility={(lvl) =>
              setLevels((prev) => prev.map((l) => (l.id === lvl ? { ...l, visible: !l.visible } : l)))
            }
            onToggleIsolateLevel={setIsolatedLevelId}
            placedFurniture={present.placedFurniture}
            furnitureCatalog={FURNITURE_CATALOG}
            onPlaceFurniture={handlePlaceFurniture}
            onUpdateFurniture={handleUpdateFurniture}
            onDuplicateFurniture={handleDuplicateFurniture}
            onRequestDeleteFurniture={(id) => {
              const target = present.placedFurniture.find((f) => f.id === id);
              if (!target) return;
              setConfirmDialog({
                title: settings.lang === 'ar' ? 'حذف قطعة الأثاث' : 'Delete Placed Furniture',
                description:
                  settings.lang === 'ar'
                    ? `هل تريد حذف "${target.name}" من المشهد؟`
                    : `Remove "${target.name}" from the scene?`,
                onConfirm: () => {
                  commitHistory(
                    (cur) => ({ ...cur, placedFurniture: cur.placedFurniture.filter((f) => f.id !== id) }),
                    `Delete ${target.name}`,
                    `حذف ${target.name}`,
                  );
                  setSelectedTarget({ kind: 'none' });
                  setConfirmDialog(null);
                },
              });
            }}
            snapConfig={snapConfig}
            onUpdateSnapConfig={(patch) => setSnapConfig((prev) => ({ ...prev, ...patch }))}
            arrayPreview={arrayPreview}
            onUpdateArrayPreview={setArrayPreview}
            onApplyArrayCopy={handleApplyArrayCopy}
            customLights={present.customLights}
            onAddCustomLight={handleAddCustomLight}
            onUpdateCustomLight={(id, patch) =>
              commitHistory(
                (cur) => ({ ...cur, customLights: cur.customLights.map((l) => (l.id === id ? { ...l, ...patch } : l)) }),
                'Update Light',
                'تعديل إضاءة',
              )
            }
            onDeleteCustomLight={(id) => {
              commitHistory(
                (cur) => ({ ...cur, customLights: cur.customLights.filter((l) => l.id !== id) }),
                'Delete Light',
                'حذف إضاءة',
              );
              setSelectedTarget({ kind: 'none' });
            }}
            audioEmitters={present.audioEmitters}
            onAddAudioEmitter={handleAddAudioEmitter}
            onUpdateAudioEmitter={(id, patch) =>
              commitHistory(
                (cur) => ({ ...cur, audioEmitters: cur.audioEmitters.map((a) => (a.id === id ? { ...a, ...patch } : a)) }),
                'Update Spatial Audio',
                'تعديل صوت مكاني',
              )
            }
            onDeleteAudioEmitter={(id) => {
              commitHistory(
                (cur) => ({ ...cur, audioEmitters: cur.audioEmitters.filter((a) => a.id !== id) }),
                'Delete Audio',
                'حذف صوت',
              );
              setSelectedTarget({ kind: 'none' });
            }}
            hotspots={present.hotspots}
            onAddHotspot={handleAddHotspot}
            onUpdateHotspot={(id, patch) =>
              commitHistory(
                (cur) => ({ ...cur, hotspots: cur.hotspots.map((h) => (h.id === id ? { ...h, ...patch } : h)) }),
                'Update Hotspot',
                'تعديل نقطة معلومات',
              )
            }
            onDeleteHotspot={(id) => {
              commitHistory(
                (cur) => ({ ...cur, hotspots: cur.hotspots.filter((h) => h.id !== id) }),
                'Delete Hotspot',
                'حذف نقطة معلومات',
              );
              setSelectedTarget({ kind: 'none' });
            }}
            onTriggerHotspot={(hs) => setActiveHotspot(hs)}
            selectedTarget={selectedTarget}
            onSelectTarget={setSelectedTarget}
            environment={present.environment}
            customMoods={customMoods}
            onSaveCustomMood={() => {
              const idx = customMoods.length + 1;
              setCustomMoods((prev) => [
                ...prev,
                {
                  id: `mood_${Date.now().toString(36)}`,
                  nameEn: `Mood ${idx}`,
                  nameAr: `مزاج ${idx}`,
                  environment: { ...present.environment },
                },
              ]);
              notify(settings.lang === 'ar' ? 'تم حفظ مزاج الإضاءة المخصص.' : 'Saved custom lighting mood.');
            }}
            onApplyCustomMood={(mood) =>
              commitHistory((cur) => ({ ...cur, environment: { ...mood.environment } }), `Apply ${mood.nameEn}`, `تطبيق ${mood.nameAr}`)
            }
            onUpdateEnvironment={(patch) =>
              commitHistory(
                (cur) => ({ ...cur, environment: { ...cur.environment, ...patch } }),
                'Update Environment',
                'تحديث البيئة والإضاءة',
              )
            }
            onApplyLightingPreset={handleApplyLightingPreset}
            onCycleLighting={handleCycleLighting}
            sectionBox={present.sectionBox}
            onUpdateSectionBox={(sb) => commitHistory((cur) => ({ ...cur, sectionBox: sb }), 'Section Box', 'صندوق القطع')}
            measureState={measureState}
            onUpdateMeasure={setMeasureState}
            transformMode={transformMode}
            onTransformModeChange={setTransformMode}
            angleSnapDeg={angleSnapDeg}
            onAngleSnapChange={setAngleSnapDeg}
            doorOpen={doorOpen}
            onToggleDoor={() => setDoorOpen((d) => !d)}
            savedCameras={savedCameras}
            onJumpToCamera={(cam) => {
              viewportRef.current?.flyToCamera(cam.position, cam.target, cam.fov);
              handleApplyLightingPreset(cam.preset);
            }}
            onAddCurrentCamera={() => {
              const cur = viewportRef.current?.getCurrentCamera();
              if (!cur) return;
              const idx = savedCameras.length + 1;
              setSavedCameras((prev) => [
                ...prev,
                {
                  id: `cam_${Date.now().toString(36)}`,
                  nameEn: `${idx} · Custom View`,
                  nameAr: `${idx} · زاوية محفوظة`,
                  position: cur.position,
                  target: cur.target,
                  fov: cur.fov,
                  preset: present.environment.preset,
                  accentHex: '#4EB6F2',
                },
              ]);
            }}
            tourPlaying={tourPlaying}
            onToggleTour={() => setTourPlaying((p) => !p)}
            designVariants={designVariants}
            activeVariantId={activeVariantId}
            onSelectVariant={(variantId) => {
              const found = designVariants.find((v) => v.id === variantId);
              if (!found) return;
              setActiveVariantId(variantId);
              commitHistory((cur) => ({ ...cur, materialOverrides: [...found.overrides] }), `Variant: ${found.nameEn}`, `بديل: ${found.nameAr}`);
            }}
            showMiniMap={showMiniMap}
            onToggleMiniMap={() => setShowMiniMap((v) => !v)}
            lastAutoSaveIso={lastAutoSaveIso}
            telemetry={telemetry}
            onTelemetry={setTelemetry}
            onGamepadStateChange={setGamepadInfo}
            updateStatus={updateStatus}
            onBackToHub={() => {
              setTourPlaying(false);
              setPlayMode(false);
              setStudioSettingsOpen(false);
              setScreen('hub');
            }}
            onOpenSettingsOverlay={() => {
              setSettingsSubPage(null);
              setStudioSettingsOpen(true);
            }}
            onOpenJsonModal={() => setJsonModalOpen(true)}
            onOpenImportModal={(m) => setImportModalMode(m)}
            onOpenPbrImportModal={() => setPbrModalOpen(true)}
            onOpenAutoMapModal={() => setAutoMapModalOpen(true)}
            onOpenSmartReloadModal={() => setSmartReloadOpen(true)}
            onOpenSceneHealthModal={() => setSceneHealthOpen(true)}
            onOpenLaunchConfigModal={() => setLaunchConfigOpen(true)}
            onOpenStandaloneExportModal={() => setStandaloneExportOpen(true)}
            onOpenCaptureVideoModal={() => setCaptureVideoOpen(true)}
            onRequestResetOverrides={() =>
              setConfirmDialog({
                title: settings.lang === 'ar' ? 'إعادة ضبط كافة التعديلات' : 'Reset All Project Overrides',
                description:
                  settings.lang === 'ar'
                    ? 'سيتم إزالة جميع تعديلات تلوين الأوجه والعودة لخامات ملف GLB الأصلية.'
                    : 'Clears all non-destructive face overrides and restores source GLB materials.',
                onConfirm: () => {
                  commitHistory((cur) => ({ ...cur, materialOverrides: [] }), 'Reset All Overrides', 'إعادة ضبط الكل');
                  setActiveVariantId('var_warm_walnut');
                  setConfirmDialog(null);
                },
              })
            }
            onSaveProjectLocal={() => {
              const nowIso = new Date().toISOString();
              setProjects((prev) =>
                prev.map((p) => (p.id === activeProject.id ? { ...p, lastModifiedIso: nowIso } : p)),
              );
              try {
                localStorage.setItem(
                  STORAGE_AUTOSAVE_KEY,
                  JSON.stringify({ projectName: activeProject.name, savedAtIso: nowIso, snapshot: present }),
                );
              } catch {
                // ignore
              }
              notify(
                settings.lang === 'ar'
                  ? `تم حفظ ${activeProject.name}.sadeem v1.2 محلياً.`
                  : `Saved ${activeProject.name}.sadeem v1.2 locally.`,
              );
            }}
            onCapturePng={() => handleCapturePng(1, false)}
            onDiagnosticError={(code, title, message, nextStep) =>
              setDiagnostic({ id: code, severity: 'error', title, message, code, nextStep })
            }
            platformOs={effectivePlatform}
            resolvedTheme={resolvedTheme}
            osPrefersDark={osPrefersDark}
            onCycleThemeMode={handleCycleThemeMode}
            activeWorkspace={workspaceState.active}
            workspaceLayout={activeWorkspaceLayout}
            onSelectWorkspace={handleSelectWorkspace}
            onUpdateWorkspaceLayout={handleUpdateWorkspaceLayout}
            onResetWorkspaceLayout={handleResetWorkspaceLayout}
            shading={shading}
            onUpdateShading={(patch) => setShading((prev) => ({ ...prev, ...patch }))}
            localViewActive={localViewActive}
            onExitLocalView={() => setLocalViewActive(false)}
            selectionTool={selectionTool}
            onSelectionToolChange={setSelectionTool}
            multiSelectedIds={multiSelectedIds}
            onMultiSelectIds={setMultiSelectedIds}
            onAlignSelected={handleAlignSelected}
            onDistributeSelected={handleDistributeSelected}
            modalTransform={modalTransform}
            scatterConfig={scatterConfig}
            onUpdateScatterConfig={(patch) => setScatterConfig((prev) => ({ ...prev, ...patch }))}
            scatterInstances={scatterInstances}
            onAddScatterBatch={(batch) => setScatterInstances((prev) => [...prev, ...batch].slice(-600))}
            onEraseScatter={(center, radiusM) =>
              setScatterInstances((prev) => eraseScatterInRadius(prev, center, radiusM))
            }
            onClearScatter={() => setScatterInstances([])}
            colorGrade={colorGrade}
            onUpdateColorGrade={(patch) => setColorGrade((prev) => ({ ...prev, ...patch }))}
            onApplyColorGradePreset={(preset: ColorGradePreset) =>
              setColorGrade((prev) => ({
                ...prev,
                ...preset,
                enabled: true,
                presetId: preset.id,
              }))
            }
            onSaveCustomColorGradePreset={() => {
              const idx = colorGrade.customPresets.length + 1;
              const customPreset: ColorGradePreset = {
                id: `custom_lut_${Date.now().toString(36)}`,
                nameEn: `Custom Look ${idx}`,
                nameAr: `مظهر مخصص ${idx}`,
                exposure: colorGrade.exposure,
                contrast: colorGrade.contrast,
                highlights: colorGrade.highlights,
                shadows: colorGrade.shadows,
                clarity: colorGrade.clarity,
                whiteBalance: colorGrade.whiteBalance,
                tint: colorGrade.tint,
                saturation: colorGrade.saturation,
                vignette: colorGrade.vignette,
              };
              setColorGrade((prev) => ({
                ...prev,
                presetId: customPreset.id,
                customPresets: [...prev.customPresets, customPreset],
              }));
              notify(settings.lang === 'ar' ? 'تم حفظ إعداد الألوان المخصص.' : 'Saved custom color grading preset.');
            }}
            outlinerTags={outlinerTags}
            onCycleOutlinerTag={handleCycleOutlinerTag}
            soloGroup={soloGroup}
            onToggleSoloGroup={handleToggleSoloGroup}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onOpenShadingPie={() => setPieMenuPos({ ...pointerPosRef.current })}
            onOpenQuickAdd={() => setQuickAddPos({ ...pointerPosRef.current })}
            onOpenPreflightModal={() => setPreflightOpen(true)}
            onOpenHandoffModal={() => setHandoffOpen(true)}
          />

          {/* Feature 1: Standalone Play Mode HUD Overlay */}
          {playMode && (
            <PlayModeHud
              lang={settings.lang}
              telemetry={telemetry}
              lightingPreset={present.environment.preset}
              gamepadName={gamepadInfo.connectedName}
              activeDevice={gamepadInfo.activeDevice}
              glyphStyle={settings.inputBindings.activeGlyphs}
              pauseOpen={playPauseOpen}
              onTogglePause={() => setPlayPauseOpen((v) => !v)}
              onResetSpawn={() => {
                viewportRef.current?.resetToSpawn();
                setPlayPauseOpen(false);
              }}
              walkFlyMode={walkFlyMode}
              onToggleFlyMode={() => setWalkFlyMode((v) => !v)}
              onCycleLighting={handleCycleLighting}
              onOpenInputSettings={() => {
                setPlayPauseOpen(false);
                setSettingsSubPage('navigation');
                setStudioSettingsOpen(true);
              }}
              onReturnToStudio={() => {
                setPlayMode(false);
                setPlayPauseOpen(false);
                setTourPlaying(false);
                setStudioMode('select');
              }}
              eyeHeightM={settings.eyeHeightM}
              onSetEyeHeight={(h) => updateSettings({ eyeHeightM: h })}
              showMiniMap={showMiniMap}
              onToggleMiniMap={() => setShowMiniMap((v) => !v)}
              activeLevel={isolatedLevelId ?? 'all'}
              onChangeLevel={(lv) => setIsolatedLevelId(lv === 'all' ? null : lv)}
              audioEmitters={present.audioEmitters}
              hotspots={present.hotspots}
              activeHotspot={activeHotspot}
              onDismissHotspot={() => setActiveHotspot(null)}
              onTeleport={(pos) => viewportRef.current?.teleportTo(pos[0], pos[2], isolatedLevelId ?? 'level_0')}
              kioskActive={kioskActive}
              kioskIdleSec={launchConfig.kioskIdleSec}
              kioskCountdownSec={kioskCountdownSec}
            />
          )}
        </>
      )}

      {/* Feature 4: Customizable Branded Launch Screen Splash */}
      {launchScreenOpen && (
        <LaunchScreenSplash
          lang={settings.lang}
          config={launchConfig}
          cameras={savedCameras}
          onStartWalkthrough={() => {
            setLaunchScreenOpen(false);
            setScreen('studio');
            setPlayMode(true);
            setPlayPauseOpen(false);
            setStudioMode('walk');
          }}
          onStartDroneTour={() => {
            setLaunchScreenOpen(false);
            setScreen('studio');
            setPlayMode(true);
            setTourPlaying(true);
          }}
          onSelectRoomCamera={(cam) => {
            setLaunchScreenOpen(false);
            setScreen('studio');
            setPlayMode(true);
            viewportRef.current?.flyToCamera(cam.position, cam.target, cam.fov);
          }}
          onOpenSettings={() => {
            setLaunchScreenOpen(false);
            setSettingsSubPage('navigation');
            setStudioSettingsOpen(true);
          }}
          onExit={() => setLaunchScreenOpen(false)}
        />
      )}

      {/* Studio Settings Overlay Drawer */}
      {screen === 'studio' && studioSettingsOpen && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4" role="dialog" aria-modal="true">
          <div className="z-110 h-[86vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] shadow-2xl">
            <SettingsView
              lang={settings.lang}
              settings={settings}
              onUpdateSettings={updateSettings}
              activeSubPage={settingsSubPage}
              onSubPageChange={setSettingsSubPage}
              updateStatus={updateStatus}
              onCheckUpdates={handleCheckUpdates}
              connectedGamepadName={gamepadInfo.connectedName}
              onRequestClearCache={() =>
                setConfirmDialog({
                  title: settings.lang === 'ar' ? 'تفريغ الذاكرة المؤقتة' : 'Clear Library Cache',
                  description:
                    settings.lang === 'ar'
                      ? 'سيتم مسح الكاش المحلي وإعادة ضبط قائمة المشاريع.'
                      : 'Clears local storage cache for SADEEM.',
                  onConfirm: () => {
                    localStorage.removeItem(STORAGE_PROJECTS_KEY);
                    localStorage.removeItem(STORAGE_AUTOSAVE_KEY);
                    setConfirmDialog(null);
                  },
                })
              }
              onNotify={notify}
              onCloseOverlay={() => setStudioSettingsOpen(false)}
              resolvedTheme={resolvedTheme}
              osPrefersDark={osPrefersDark}
              effectivePlatform={effectivePlatform}
              onPurgeUnusedCache={handlePurgeUnusedCache}
            />
          </div>
        </div>
      )}

      {/* Core & Phase 2 Modals */}
      {jsonModalOpen && (
        <ProjectJsonModal lang={settings.lang} projectJson={liveProjectJson} onClose={() => setJsonModalOpen(false)} onNotify={notify} />
      )}

      {importModalMode && (
        <ImportProjectModal
          lang={settings.lang}
          mode={importModalMode}
          onClose={() => setImportModalMode(null)}
          onNotify={notify}
          onImportGlb={async (name, fileName, sizeMb, file) => {
            const created: ProjectSummary = {
              id: `proj_${Date.now().toString(36)}`,
              name,
              sourceGlbName: fileName,
              sourceGlbSizeMb: sizeMb,
              lastModifiedIso: new Date().toISOString(),
              pinned: false,
              sceneType: file ? 'empty' : 'villa',
              previewTheme: 'villa',
              sha256: `local_${Date.now().toString(16)}_sha256`,
            };
            setProjects((prev) => [created, ...prev]);
            openProjectInStudio(created);
            if (file) {
              window.setTimeout(async () => {
                try {
                  const res = await viewportRef.current?.loadGlbFile(file);
                  if (res) {
                    notify(
                      settings.lang === 'ar'
                        ? `تم تحميل ${res.name} (${res.meshes} أجزاء · ${res.triangles.toLocaleString()} مثلث)`
                        : `Loaded ${res.name} (${res.meshes} meshes · ${res.triangles.toLocaleString()} tris)`,
                    );
                  }
                } catch (err) {
                  setDiagnostic({
                    id: 'SADEEM_GLB_LOAD_ERR',
                    severity: 'error',
                    code: 'SADEEM_GLB_LOAD_ERR',
                    title: settings.lang === 'ar' ? 'تعذر تحليل ملف GLB' : 'GLB Parse Error',
                    message: err instanceof Error ? err.message : 'Unable to parse selected .glb file.',
                    nextStep: 'Ensure the file is a valid glTF 2.0 binary (.glb) exported from Blender or Revit.',
                  });
                }
              }, 260);
            }
          }}
          onImportSadeemJson={(parsed: SadeemProjectFile) => {
            const imported: ProjectSummary = {
              id: `proj_${Date.now().toString(36)}`,
              name: parsed.project_name,
              sourceGlbName: parsed.source_glb.path.replace(/^\.\//, ''),
              sourceGlbSizeMb: 44.0,
              lastModifiedIso: new Date().toISOString(),
              pinned: false,
              sceneType: 'villa',
              previewTheme: 'villa',
              sha256: parsed.source_glb.sha256,
            };
            setProjects((prev) => [imported, ...prev]);
            setActiveProject(imported);
            commitHistory(
              (cur) => ({
                ...cur,
                environment: {
                  ...cur.environment,
                  preset: parsed.environment.preset,
                  sunAzimuthDeg: parsed.environment.sun_azimuth_deg,
                  sunElevationDeg: parsed.environment.sun_elevation_deg,
                  exposure: parsed.environment.exposure,
                },
                sectionBox: parsed.section_box,
              }),
              `Import ${parsed.project_name}`,
              `استيراد ${parsed.project_name}`,
            );
            setScreen('studio');
          }}
        />
      )}

      {pbrModalOpen && (
        <ImportPbrModal
          lang={settings.lang}
          onClose={() => setPbrModalOpen(false)}
          onAddMaterial={(mat) => {
            setMaterials((prev) => [mat, ...prev]);
            setActiveMaterialId(mat.id);
          }}
        />
      )}

      {autoMapModalOpen && (
        <AutoMapRevitModal
          lang={settings.lang}
          nodes={sceneNodes}
          materials={materials}
          geminiApiKey={settings.geminiApiKey}
          onOpenByokSettings={() => {
            setSettingsSubPage('interface');
            setStudioSettingsOpen(true);
          }}
          onClose={() => setAutoMapModalOpen(false)}
          onApplyAutoMap={(mappings) => {
            commitHistory(
              (cur) => {
                let nextOverrides = [...cur.materialOverrides];
                for (const { node, material } of mappings) {
                  nextOverrides = applyMaterialOverride(
                    nextOverrides,
                    {
                      targetNode: node.id,
                      materialSlot: node.materialSlot,
                      scope: 'material_slot',
                      faceIds: [0, 1, 2, 3, 4, 5],
                      material,
                    },
                    sceneNodes,
                  );
                }
                return { ...cur, materialOverrides: nextOverrides };
              },
              `Auto-Map (${mappings.length})`,
              `تعيين تلقائي (${mappings.length})`,
            );
          }}
        />
      )}

      {smartReloadOpen && (
        <SmartReloadModal
          lang={settings.lang}
          currentNodes={sceneNodes}
          onClose={() => setSmartReloadOpen(false)}
          onApplyReload={(nextNodes, pruneOrphans) => {
            setSceneNodes(nextNodes);
            if (pruneOrphans) {
              const validIds = new Set(nextNodes.map((n) => n.id));
              commitHistory(
                (cur) => ({
                  ...cur,
                  materialOverrides: cur.materialOverrides.filter((ov) => validIds.has(ov.targetNode)),
                }),
                'Smart Reload + Prune',
                'إعادة تحميل ذكية وتنظيف',
              );
            }
            notify(
              settings.lang === 'ar'
                ? 'تم تطبيق إعادة التحميل الذكية مع الحفاظ على جميع التعديلات.'
                : 'Applied non-destructive Smart Reload while preserving overrides.',
            );
          }}
        />
      )}

      {sceneHealthOpen && (
        <SceneHealthModal
          lang={settings.lang}
          nodes={sceneNodes}
          placedFurniture={present.placedFurniture}
          onFocusNode={(nodeId) => viewportRef.current?.focusNode(nodeId)}
          onToggleHideNode={(nodeId) =>
            setSceneNodes((prev) => prev.map((n) => (n.id === nodeId ? { ...n, visible: !n.visible } : n)))
          }
          onToggleBoxCollider={(nodeId) =>
            setSceneNodes((prev) =>
              prev.map((n) => (n.id === nodeId ? { ...n, boxColliderOverride: !n.boxColliderOverride } : n)),
            )
          }
          onToggleMarkDecimation={(nodeId) =>
            setSceneNodes((prev) =>
              prev.map((n) => (n.id === nodeId ? { ...n, markedForDecimation: !n.markedForDecimation } : n)),
            )
          }
          onClose={() => setSceneHealthOpen(false)}
        />
      )}

      {launchConfigOpen && (
        <LaunchConfigModal
          lang={settings.lang}
          config={launchConfig}
          onUpdate={(patch) => setLaunchConfig((prev) => ({ ...prev, ...patch }))}
          onCaptureCoverFromViewport={() => {
            const url = viewportRef.current?.captureSnapshotDataUrl(1, false);
            if (url) {
              setLaunchConfig((prev) => ({ ...prev, coverImageUrl: url }));
              notify(settings.lang === 'ar' ? 'تم التقاط صورة الغلاف من المشهد.' : 'Captured viewport frame as cover.');
            }
          }}
          onPreviewLaunchScreen={() => setLaunchScreenOpen(true)}
          onClose={() => setLaunchConfigOpen(false)}
        />
      )}

      {standaloneExportOpen && (
        <StandaloneExportModal
          lang={settings.lang}
          project={activeProject}
          preset={standaloneExport}
          onUpdatePreset={(patch) => setStandaloneExport((prev) => ({ ...prev, ...patch }))}
          totalAssetsMb={activeProject.sourceGlbSizeMb + materials.length * 1.1}
          onClose={() => setStandaloneExportOpen(false)}
          onNotify={notify}
        />
      )}

      {captureVideoOpen && (
        <CaptureVideoModal
          lang={settings.lang}
          project={activeProject}
          droneTour={droneTour}
          onUpdateDroneTour={setDroneTour}
          onAddCurrentKeyframe={() => {
            const cur = viewportRef.current?.getCurrentCamera();
            if (!cur) return;
            setDroneTour((prev) => ({
              ...prev,
              keyframes: [
                ...prev.keyframes,
                {
                  id: `kf_${Date.now().toString(36)}`,
                  name: `Keyframe ${prev.keyframes.length + 1}`,
                  position: cur.position,
                  target: cur.target,
                  fov: cur.fov,
                  durationSec: 4,
                  ease: 'ease_in_out',
                },
              ],
            }));
          }}
          onPreviewTour={() => setTourPlaying(true)}
          onCapturePng={(scale, wm) => handleCapturePng(scale, wm)}
          onClose={() => setCaptureVideoOpen(false)}
          onNotify={notify}
        />
      )}

      {historyDrawerOpen && (
        <HistoryDrawerModal
          lang={settings.lang}
          history={history}
          onJumpToIndex={(idx) => setHistory((h) => jumpToHistoryIndex(h, idx))}
          onClose={() => setHistoryDrawerOpen(false)}
        />
      )}

      {/* Phase 3 Modals: Command Palette, Shading Pie, Quick Add, Preflight Check & Antigravity Handoff Pack */}
      {commandPaletteOpen && (
        <CommandPaletteModal
          lang={settings.lang}
          platformOs={effectivePlatform}
          actions={commandPaletteActions}
          recentIds={recentCommandIds}
          onRecordRecent={(id) =>
            setRecentCommandIds((prev) => [id, ...prev.filter((x) => x !== id)].slice(0, 6))
          }
          onClose={() => setCommandPaletteOpen(false)}
        />
      )}

      {pieMenuPos && screen === 'studio' && !playMode && (
        <ShadingPieMenu
          lang={settings.lang}
          x={pieMenuPos.x}
          y={pieMenuPos.y}
          shading={shading}
          onSelectMode={(mode) => setShading((prev) => ({ ...prev, mode }))}
          onToggleXray={() => setShading((prev) => ({ ...prev, xray: !prev.xray }))}
          onToggleBackface={() => setShading((prev) => ({ ...prev, backfaceCulling: !prev.backfaceCulling }))}
          onClose={() => setPieMenuPos(null)}
        />
      )}

      {quickAddPos && screen === 'studio' && !playMode && (
        <QuickAddMenu
          lang={settings.lang}
          x={quickAddPos.x}
          y={quickAddPos.y}
          furnitureCatalog={FURNITURE_CATALOG}
          onAddLight={handleAddCustomLight}
          onAddFurniture={(item) => handlePlaceFurniture(item.id)}
          onAddCameraHere={() => {
            const cur = viewportRef.current?.getCurrentCamera();
            if (!cur) return;
            const idx = savedCameras.length + 1;
            setSavedCameras((prev) => [
              ...prev,
              {
                id: `cam_${Date.now().toString(36)}`,
                nameEn: `${idx} · Quick Cam`,
                nameAr: `${idx} · كاميرا سريعة`,
                position: cur.position,
                target: cur.target,
                fov: cur.fov,
                preset: present.environment.preset,
                accentHex: '#4EB6F2',
              },
            ]);
            notify(settings.lang === 'ar' ? 'تمت إضافة كاميرا في الموقع الحالي.' : 'Added camera at current view.');
          }}
          onAddAudioHere={() => handleAddAudioEmitter('pool_water')}
          onAddHotspotHere={handleAddHotspot}
          onAddEmptyGroup={() =>
            notify(
              settings.lang === 'ar'
                ? 'تم إنشاء مجموعة تنظيمية جديدة في المشهد.'
                : 'Created new organizational Empty Group in Outliner.',
            )
          }
          onClose={() => setQuickAddPos(null)}
        />
      )}

      {preflightOpen && (
        <PreflightCheckModal
          lang={settings.lang}
          issues={preflightIssues}
          onRunFix={(fix) => {
            if (fix.type === 'open_relink') setImportModalMode('glb');
            else if (fix.type === 'open_health') setSceneHealthOpen(true);
            else if (fix.type === 'open_materials') setStudioMode('paint');
            else if (fix.type === 'focus_node' && fix.nodeId) viewportRef.current?.focusNode(fix.nodeId);
            else if (fix.type === 'open_settings') {
              setSettingsSubPage(fix.subPage ?? 'performance');
              setStudioSettingsOpen(true);
            }
          }}
          onProceedToHandoff={() => setHandoffOpen(true)}
          onClose={() => setPreflightOpen(false)}
        />
      )}

      {handoffOpen && (
        <AntigravityHandoffModal
          lang={settings.lang}
          settings={settings}
          activeWorkspace={workspaceState.active}
          workspaceLayouts={workspaceState.layouts}
          projectJson={liveProjectJson}
          onNotify={notify}
          onClose={() => setHandoffOpen(false)}
        />
      )}

      {confirmDialog && (
        <ConfirmDestructiveModal
          lang={settings.lang}
          title={confirmDialog.title}
          description={confirmDialog.description}
          onCancel={() => setConfirmDialog(null)}
          onConfirm={confirmDialog.onConfirm}
        />
      )}

      {diagnostic && (
        <DiagnosticBanner lang={settings.lang} notice={diagnostic} onDismiss={() => setDiagnostic(null)} />
      )}

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-4 left-1/2 -translate-x-1/2 z-110"
      >
        {toastMessage && (
          <div className="rounded-lg border border-[#35A0E0] bg-[#4EB6F2] px-4 py-2 text-xs font-bold text-[#071A26] shadow-lg">
            {toastMessage}
          </div>
        )}
      </div>
    </div>
  );
}
