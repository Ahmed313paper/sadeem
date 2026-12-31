import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppScreen,
  AppSettings,
  ArchitecturalHotspot,
  ArrayPreviewConfig,
  AudioEmitterItem,
  AudioEmitterPreset,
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
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  ProjectSummary,
  SadeemProjectFile,
  SavedCameraItem,
  SceneLevelConfig,
  SceneLevelId,
  SceneNodeInfo,
  SectionBoxState,
  SelectedTarget,
  SettingsSubPage,
  SnapConfig,
  StandaloneExportPreset,
  StudioMode,
  TransformMode,
  UpdateCheckResult,
  ViewportTelemetry,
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
import { LaunchScreenSplash, PlayModeHud } from './components/PlayModeOverlay';

const STORAGE_SETTINGS_KEY = 'mirva.sadeem.v1.settings';
const STORAGE_PROJECTS_KEY = 'mirva.sadeem.v1.projects';
const STORAGE_AUTOSAVE_KEY = 'mirva.sadeem.v1.autosave_recovery';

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
  defaultNavMode: 'revit',
  mouseSensitivity: 1.0,
  zoomSpeed: 1.0,
  invertY: false,
  eyeHeightM: 1.65,
  inputBindings: DEFAULT_INPUT_BINDINGS,
  libraryPath: 'D:/MIRVA_Libraries/Sadeem_PBR_CC0',
  screenshotPath: 'D:/MIRVA_Exports/Sadeem_Captures',
  autoSaveIntervalMin: 5,
  audioMasterMute: false,
  volFootsteps: 68,
  volAmbient: 55,
  volPoolWater: 62,
  volDoors: 75,
  volUiClicks: 40,
  lang: 'ar',
  theme: 'dark',
  units: 'm',
  uiScalePct: 100,
  geminiApiKey: '',
  autoCheckUpdates: true,
};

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

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2800);
  }, []);

  // Theme / Dir / Scale sync
  useEffect(() => {
    const html = document.documentElement;
    html.lang = settings.lang;
    html.dir = settings.lang === 'ar' ? 'rtl' : 'ltr';
    html.setAttribute('data-theme', settings.theme);
    html.classList.toggle('dark', settings.theme !== 'light');
    html.style.fontSize = `${(settings.uiScalePct / 100) * 16}px`;
    const themeColorMap = { dark: '#0F1419', oled: '#000000', light: '#F2F5F8' };
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', themeColorMap[settings.theme]);
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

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

  // Global Keyboard Shortcuts + F5 Play Mode + M CAD Ruler + Hierarchical Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const inInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;

      if (e.key === 'F5' && screen === 'studio') {
        e.preventDefault();
        setPlayMode((p) => !p);
        setPlayPauseOpen(false);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (screen === 'studio' && !inInput && !playMode) {
          e.preventDefault();
          setHistory((h) => undoHistory(h));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        if (screen === 'studio' && !inInput && !playMode) {
          e.preventDefault();
          setHistory((h) => redoHistory(h));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (screen === 'studio') {
          notify(settings.lang === 'ar' ? 'تم حفظ تعديلات .sadeem v1.1 محلياً.' : 'Saved .sadeem v1.1 locally.');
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
            confirmDialog,
        );
        const action = resolveEscapeAction({
          hasOpenModal,
          launchScreenOpen,
          playModeActive: playMode,
          playPauseOpen,
          cleanCapture,
          eyedropperActive,
          measureActive: measureState.active,
          studioMode,
          settingsOpenInStudio: studioSettingsOpen,
          screen,
          hubTab,
          settingsSubPageOpen: settingsSubPage !== null,
        });

        switch (action) {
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
          case 'exit_tool_to_select':
            setStudioMode('select');
            break;
          case 'return_hub_root':
            setHubTab('projects');
            break;
          default:
            break;
        }
        return;
      }

      if (inInput || screen !== 'studio' || playMode) return;

      if (e.key === 'Tab') {
        e.preventDefault();
        setZenMode((z) => !z);
      } else if (e.key.toLowerCase() === 'p') {
        setCleanCapture((c) => !c);
      } else if (e.key.toLowerCase() === 'm' && studioMode !== 'walk') {
        setMeasureState((m) => ({ ...m, active: !m.active, pointA: null, pointB: null, polygonPoints: [] }));
      } else if (studioMode !== 'walk') {
        if (e.key.toLowerCase() === 'g') setTransformMode('translate');
        if (e.key.toLowerCase() === 'r') setTransformMode('rotate');
        if (e.key.toLowerCase() === 's') setTransformMode('scale');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    playMode,
    playPauseOpen,
    launchScreenOpen,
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
    confirmDialog,
    cleanCapture,
    eyedropperActive,
    measureState.active,
    studioMode,
    studioSettingsOpen,
    hubTab,
    settingsSubPage,
    notify,
    settings.lang,
  ]);

  // Live .sadeem v1.1 JSON projection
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
      }),
    [
      activeProject,
      present,
      measureState.saved,
      savedCameras,
      designVariants,
      levels,
      sceneNodes,
      launchConfig,
      settings.inputBindings,
      droneTour,
      standaloneExport,
      settings.eyeHeightM,
      settings.adaptiveFpsTarget,
    ],
  );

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
                  ? `تم حفظ ${activeProject.name}.sadeem v1.1 محلياً.`
                  : `Saved ${activeProject.name}.sadeem v1.1 locally.`,
              );
            }}
            onCapturePng={() => handleCapturePng(1, false)}
            onDiagnosticError={(code, title, message, nextStep) =>
              setDiagnostic({ id: code, severity: 'error', title, message, code, nextStep })
            }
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
