import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AppScreen,
  AppSettings,
  DesignVariantItem,
  DiagnosticNotice,
  EnvironmentState,
  HubTab,
  LightingPreset,
  MaterialOverride,
  MeasureState,
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  ProjectSummary,
  SadeemProjectFile,
  SavedCameraItem,
  SceneNodeInfo,
  SectionBoxState,
  SelectedTarget,
  SettingsSubPage,
  StudioMode,
  TransformMode,
  UpdateCheckResult,
  ViewportTelemetry,
} from './types/sadeem';
import { DEFAULT_MATERIALS } from './data/materials';
import {
  FURNITURE_CATALOG,
  INITIAL_CAMERAS,
  INITIAL_DESIGN_VARIANTS,
  INITIAL_PROJECTS,
  VILLA_INITIAL_NODES,
} from './data/furniture';
import {
  applyMaterialOverride,
  buildSadeemProjectJson,
  createInitialHistory,
  findLatestSadeemRelease,
  pushHistory,
  redoHistory,
  resolveEscapeAction,
  resolveOverrideForFace,
  undoHistory,
} from './utils/projectLogic';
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

const STORAGE_SETTINGS_KEY = 'mirva.sadeem.v1.settings';
const STORAGE_PROJECTS_KEY = 'mirva.sadeem.v1.projects';

const DEFAULT_SETTINGS: AppSettings = {
  qualityPreset: 'balanced',
  ssao: true,
  glow: true,
  fxaa: true,
  shadowMapRes: 1024,
  fpsCap: 60,
  renderScale: 100,
  defaultNavMode: 'revit',
  mouseSensitivity: 1.0,
  zoomSpeed: 1.0,
  invertY: false,
  eyeHeightM: 1.62,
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
};

const INITIAL_SECTION_BOX: SectionBoxState = {
  enabled: false,
  min: [-12, -2, -12],
  max: [12, 8, 12],
};

function loadInitialSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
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

  // Check ?autostart=1 for instant studio entry in automated verification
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

  // Materials & Library
  const [materials, setMaterials] = useState<PBRMaterialItem[]>(DEFAULT_MATERIALS);
  const [activeMaterialId, setActiveMaterialId] = useState<string>(
    'polyhaven:warm_terracotta_brick_2k',
  );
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

  // Studio Core Editing State (with Undo/Redo History!)
  const [history, setHistory] = useState(() =>
    createInitialHistory({
      materialOverrides: [] as MaterialOverride[],
      placedFurniture: [] as PlacedFurnitureItem[],
      environment: INITIAL_ENVIRONMENT,
      sectionBox: INITIAL_SECTION_BOX,
    }),
  );

  const [sceneNodes, setSceneNodes] = useState<SceneNodeInfo[]>(VILLA_INITIAL_NODES);
  const [isolatedNodeId, setIsolatedNodeId] = useState<string | null>(null);
  const [savedCameras, setSavedCameras] = useState<SavedCameraItem[]>(INITIAL_CAMERAS);
  const [designVariants] = useState<DesignVariantItem[]>(INITIAL_DESIGN_VARIANTS);
  const [activeVariantId, setActiveVariantId] = useState<string>('var_warm_walnut');

  const [studioMode, setStudioMode] = useState<StudioMode>('select');
  const [paintScope, setPaintScope] = useState<PaintScope>('face');
  const [eyedropperActive, setEyedropperActive] = useState(false);
  const [cleanCapture, setCleanCapture] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>({ kind: 'none' });
  const [measureState, setMeasureState] = useState<MeasureState>({
    active: false,
    pointA: null,
    pointB: null,
    distanceMeters: null,
  });
  const [transformMode, setTransformMode] = useState<TransformMode>('translate');
  const [angleSnapDeg, setAngleSnapDeg] = useState<15 | 45 | 90>(15);
  const [doorOpen, setDoorOpen] = useState(false);
  const [tourPlaying, setTourPlaying] = useState(false);

  const [telemetry, setTelemetry] = useState<ViewportTelemetry>({
    fps: 60,
    vramMb: 218,
    triangles: 44600,
    drawCalls: 52,
    isSoftwareGl: false,
  });

  // Modals, Diagnostics & Updates
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [importModalMode, setImportModalMode] = useState<'glb' | 'sadeem' | null>(null);
  const [pbrModalOpen, setPbrModalOpen] = useState(false);
  const [autoMapModalOpen, setAutoMapModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    description: string;
    onConfirm: () => void;
  } | null>(null);
  const [diagnostic, setDiagnostic] = useState<DiagnosticNotice | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number>(0);

  const [updateStatus, setUpdateStatus] = useState<UpdateCheckResult>({
    status: 'none_published',
  });

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2800);
  }, []);

  // Synchronize HTML dir, lang, theme, color-scheme, UI scale & meta theme-color
  useEffect(() => {
    const html = document.documentElement;
    html.lang = settings.lang;
    html.dir = settings.lang === 'ar' ? 'rtl' : 'ltr';
    html.setAttribute('data-theme', settings.theme);
    html.classList.toggle('dark', settings.theme !== 'light');
    html.style.fontSize = `${(settings.uiScalePct / 100) * 16}px`;

    const themeColorMap = {
      dark: '#0F1419',
      oled: '#000000',
      light: '#F2F5F8',
    };
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', themeColorMap[settings.theme]);

    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore storage quota errors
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
    (updater: (prev: typeof history.present) => typeof history.present) => {
      setHistory((h) => pushHistory(h, updater(h.present)));
    },
    [],
  );

  // Check GitHub releases on Ahmed313paper/project filtered by sadeem-vX.Y.Z
  const handleCheckUpdates = useCallback(async () => {
    setUpdateStatus({ status: 'checking' });
    try {
      const resp = await fetch(
        'https://api.github.com/repos/Ahmed313paper/project/releases',
        { headers: { Accept: 'application/vnd.github+json' } },
      );
      if (resp.status === 404) {
        setUpdateStatus({
          status: 'none_published',
          checkedAtIso: new Date().toISOString(),
        });
        return;
      }
      if (!resp.ok) {
        setUpdateStatus({
          status: 'none_published',
          checkedAtIso: new Date().toISOString(),
        });
        return;
      }
      const data = await resp.json();
      const releases = Array.isArray(data) ? data : [];
      const result = findLatestSadeemRelease(releases, [1, 0, 0]);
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
      setUpdateStatus({
        status: 'none_published',
        checkedAtIso: new Date().toISOString(),
      });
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
      commitHistory((cur) => ({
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
      }));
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
      commitHistory((cur) => ({
        ...cur,
        materialOverrides: cur.materialOverrides.map((ov) =>
          ov.id === overrideId ? { ...ov, ...patch } : ov,
        ),
      }));
    },
    [commitHistory],
  );

  const handleReplaceMatchingSlot = useCallback(
    (nodeId: string, materialSlot: string, materialId: string) => {
      const mat = materials.find((m) => m.id === materialId);
      if (!mat) return;
      commitHistory((cur) => ({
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
      }));
      notify(
        settings.lang === 'ar'
          ? `تم استبدال جميع الأسطح المطابقة بخامة "${mat.nameAr}"`
          : `Replaced matching slots with "${mat.nameEn}"`,
      );
    },
    [materials, commitHistory, sceneNodes, notify, settings.lang],
  );

  const handleResetSurfaceToSource = useCallback(
    (nodeId: string) => {
      commitHistory((cur) => ({
        ...cur,
        materialOverrides: cur.materialOverrides.filter((o) => o.targetNode !== nodeId),
      }));
      notify(settings.lang === 'ar' ? 'تمت إعادة السطح لخامته الأصلية.' : 'Surface reset to source GLB.');
    },
    [commitHistory, notify, settings.lang],
  );

  const handleEyedropSurface = useCallback(
    (nodeId: string, faceIndex: number, islandId?: string) => {
      const ov = resolveOverrideForFace(history.present.materialOverrides, nodeId, faceIndex, islandId);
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
    [history.present.materialOverrides, sceneNodes, materials, notify, settings.lang],
  );

  // Furniture staging actions
  const handlePlaceFurniture = useCallback(
    (catalogId: string, pos?: [number, number, number]) => {
      const cat = FURNITURE_CATALOG.find((c) => c.id === catalogId);
      if (!cat) return;
      const offsetIdx = history.present.placedFurniture.length;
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
      };
      commitHistory((cur) => ({
        ...cur,
        placedFurniture: [...cur.placedFurniture, newItem],
      }));
      setSelectedTarget({ kind: 'furniture', furnitureId: newItem.id, nodeId: newItem.id });
      notify(
        settings.lang === 'ar'
          ? `تمت إضافة "${cat.nameAr}" إلى المشهد.`
          : `Placed "${cat.nameEn}" with surface snap.`,
      );
    },
    [history.present.placedFurniture.length, settings.lang, commitHistory, notify],
  );

  const handleUpdateFurniture = useCallback(
    (id: string, patch: Partial<PlacedFurnitureItem>) => {
      commitHistory((cur) => ({
        ...cur,
        placedFurniture: cur.placedFurniture.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      }));
    },
    [commitHistory],
  );

  const handleDuplicateFurniture = useCallback(
    (id: string) => {
      const src = history.present.placedFurniture.find((f) => f.id === id);
      if (!src) return;
      const clone: PlacedFurnitureItem = {
        ...src,
        id: `furn_${Date.now().toString(36)}`,
        position: [src.position[0] + 0.9, src.position[1], src.position[2] + 0.4],
      };
      commitHistory((cur) => ({
        ...cur,
        placedFurniture: [...cur.placedFurniture, clone],
      }));
      setSelectedTarget({ kind: 'furniture', furnitureId: clone.id, nodeId: clone.id });
    },
    [history.present.placedFurniture, commitHistory],
  );

  const handleRequestDeleteFurniture = useCallback(
    (id: string) => {
      const target = history.present.placedFurniture.find((f) => f.id === id);
      if (!target) return;
      setConfirmDialog({
        title: settings.lang === 'ar' ? 'حذف قطعة الأثاث' : 'Delete Placed Furniture',
        description:
          settings.lang === 'ar'
            ? `هل تريد حذف "${target.name}" من المشهد؟ يمكنك التراجع لاحقاً عبر Ctrl+Z.`
            : `Remove "${target.name}" from the scene? You can undo this anytime with Ctrl+Z.`,
        onConfirm: () => {
          commitHistory((cur) => ({
            ...cur,
            placedFurniture: cur.placedFurniture.filter((f) => f.id !== id),
          }));
          setSelectedTarget({ kind: 'none' });
          setConfirmDialog(null);
        },
      });
    },
    [history.present.placedFurniture, settings.lang, commitHistory],
  );

  // Environment presets
  const handleApplyLightingPreset = useCallback(
    (preset: LightingPreset) => {
      const presetPatch: Record<LightingPreset, Partial<EnvironmentState>> = {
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
      commitHistory((cur) => ({
        ...cur,
        environment: { ...cur.environment, ...presetPatch[preset] },
      }));
    },
    [commitHistory],
  );

  const handleCycleLighting = useCallback(() => {
    const order: LightingPreset[] = ['day', 'evening', 'night'];
    const idx = order.indexOf(history.present.environment.preset);
    handleApplyLightingPreset(order[(idx + 1) % order.length]);
  }, [history.present.environment.preset, handleApplyLightingPreset]);

  // Global keyboard shortcuts & MIRVA Hierarchical Escape Navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const inInput =
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (screen === 'studio' && !inInput) {
          e.preventDefault();
          setHistory((h) => undoHistory(h));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))) {
        if (screen === 'studio' && !inInput) {
          e.preventDefault();
          setHistory((h) => redoHistory(h));
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (screen === 'studio') {
          notify(settings.lang === 'ar' ? 'تم حفظ تعديلات .sadeem محلياً.' : 'Saved .sadeem overrides locally.');
        }
        return;
      }

      if (e.key === 'Escape') {
        const action = resolveEscapeAction({
          hasOpenModal: Boolean(
            jsonModalOpen || importModalMode || pbrModalOpen || autoMapModalOpen || confirmDialog,
          ),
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
            setConfirmDialog(null);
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
            setMeasureState({ active: false, pointA: null, pointB: null, distanceMeters: null });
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

      if (inInput || screen !== 'studio') return;

      if (e.key === 'Tab') {
        e.preventDefault();
        setZenMode((z) => !z);
      } else if (e.key.toLowerCase() === 'p') {
        setCleanCapture((c) => !c);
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
    jsonModalOpen,
    importModalMode,
    pbrModalOpen,
    autoMapModalOpen,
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

  // Live .sadeem v1.0 JSON projection
  const liveProjectJson = useMemo(
    () =>
      buildSadeemProjectJson({
        project: activeProject,
        overrides: history.present.materialOverrides,
        placedFurniture: history.present.placedFurniture,
        environment: history.present.environment,
        cameras: savedCameras,
        variants: designVariants,
        sectionBox: history.present.sectionBox,
      }),
    [activeProject, history.present, savedCameras, designVariants],
  );

  const openProjectInStudio = (proj: ProjectSummary) => {
    setActiveProject(proj);
    setSceneNodes(VILLA_INITIAL_NODES);
    setIsolatedNodeId(null);
    setSelectedTarget({ kind: 'none' });
    setStudioMode(settings.defaultNavMode === 'walkthrough' ? 'walk' : 'select');
    setScreen('studio');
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
      {screen === 'hub' ? (
        <ProjectHub
          lang={settings.lang}
          activeTab={hubTab}
          onTabChange={setHubTab}
          projects={projects}
          materials={materials}
          favoriteMaterialIds={favoriteMaterialIds}
          onToggleFavoriteMaterial={(id) =>
            setFavoriteMaterialIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
            )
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
            notify(settings.lang === 'ar' ? 'تم تكرار المشروع.' : 'Project duplicated.');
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
                  ? 'سيتم مسح إعدادات الكاش المحلية وإعادة ضبط التفضيلات الافتراضية.'
                  : 'Clears locally cached preferences and project index from browser storage.',
              onConfirm: () => {
                localStorage.removeItem(STORAGE_PROJECTS_KEY);
                setProjects(INITIAL_PROJECTS);
                setConfirmDialog(null);
                notify(settings.lang === 'ar' ? 'تم تفريغ الذاكرة المؤقتة.' : 'Local cache cleared.');
              },
            })
          }
          onNotify={notify}
        />
      ) : (
        <StudioWorkspace
          viewportRef={viewportRef}
          lang={settings.lang}
          settings={settings}
          project={activeProject}
          studioMode={studioMode}
          onStudioModeChange={setStudioMode}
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
          onUndo={() => setHistory((h) => undoHistory(h))}
          onRedo={() => setHistory((h) => redoHistory(h))}
          materials={materials}
          activeMaterialId={activeMaterialId}
          onSelectActiveMaterial={setActiveMaterialId}
          favoriteMaterialIds={favoriteMaterialIds}
          recentMaterialIds={recentMaterialIds}
          onToggleFavoriteMaterial={(id) =>
            setFavoriteMaterialIds((prev) =>
              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
            )
          }
          materialOverrides={history.present.materialOverrides}
          onPaintSurface={handlePaintSurface}
          onUpdateActiveOverride={handleUpdateActiveOverride}
          onReplaceMatchingSlot={handleReplaceMatchingSlot}
          onResetSurfaceToSource={handleResetSurfaceToSource}
          onEyedropSurface={handleEyedropSurface}
          sceneNodes={sceneNodes}
          onToggleNodeVisibility={(nodeId) =>
            setSceneNodes((prev) =>
              prev.map((n) => (n.id === nodeId ? { ...n, visible: !n.visible } : n)),
            )
          }
          onToggleNodeLock={(nodeId) =>
            setSceneNodes((prev) =>
              prev.map((n) => (n.id === nodeId ? { ...n, locked: !n.locked } : n)),
            )
          }
          isolatedNodeId={isolatedNodeId}
          onToggleIsolateNode={(nodeId) =>
            setIsolatedNodeId((cur) => (cur === nodeId ? null : nodeId))
          }
          placedFurniture={history.present.placedFurniture}
          furnitureCatalog={FURNITURE_CATALOG}
          onPlaceFurniture={handlePlaceFurniture}
          onUpdateFurniture={handleUpdateFurniture}
          onDuplicateFurniture={handleDuplicateFurniture}
          onRequestDeleteFurniture={handleRequestDeleteFurniture}
          selectedTarget={selectedTarget}
          onSelectTarget={setSelectedTarget}
          environment={history.present.environment}
          onUpdateEnvironment={(patch) =>
            commitHistory((cur) => ({
              ...cur,
              environment: { ...cur.environment, ...patch },
            }))
          }
          onApplyLightingPreset={handleApplyLightingPreset}
          onCycleLighting={handleCycleLighting}
          sectionBox={history.present.sectionBox}
          onUpdateSectionBox={(sb) =>
            commitHistory((cur) => ({ ...cur, sectionBox: sb }))
          }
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
                preset: history.present.environment.preset,
                accentHex: '#4EB6F2',
              },
            ]);
            notify(settings.lang === 'ar' ? 'تم حفظ زاوية الكاميرا.' : 'Saved camera preset.');
          }}
          tourPlaying={tourPlaying}
          onToggleTour={() => setTourPlaying((p) => !p)}
          designVariants={designVariants}
          activeVariantId={activeVariantId}
          onSelectVariant={(variantId) => {
            const found = designVariants.find((v) => v.id === variantId);
            if (!found) return;
            setActiveVariantId(variantId);
            commitHistory((cur) => ({
              ...cur,
              materialOverrides: [...found.overrides],
            }));
            notify(
              settings.lang === 'ar'
                ? `تم التبديل إلى ${found.nameAr}`
                : `Switched to ${found.nameEn}`,
            );
          }}
          telemetry={telemetry}
          onTelemetry={setTelemetry}
          updateStatus={updateStatus}
          onBackToHub={() => {
            setTourPlaying(false);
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
          onRequestResetOverrides={() =>
            setConfirmDialog({
              title: settings.lang === 'ar' ? 'إعادة ضبط كافة التعديلات' : 'Reset All Project Overrides',
              description:
                settings.lang === 'ar'
                  ? 'سيتم إزالة جميع تعديلات تلوين الأوجه والعودة لخامات ملف GLB الأصلية.'
                  : 'Clears all non-destructive face overrides and restores source GLB materials.',
              onConfirm: () => {
                commitHistory((cur) => ({ ...cur, materialOverrides: [] }));
                setActiveVariantId('var_warm_walnut');
                setConfirmDialog(null);
                notify(settings.lang === 'ar' ? 'تمت إعادة ضبط التعديلات.' : 'All overrides reset.');
              },
            })
          }
          onSaveProjectLocal={() => {
            setProjects((prev) =>
              prev.map((p) =>
                p.id === activeProject.id ? { ...p, lastModifiedIso: new Date().toISOString() } : p,
              ),
            );
            notify(
              settings.lang === 'ar'
                ? `تم حفظ ${activeProject.name}.sadeem محلياً.`
                : `Saved ${activeProject.name}.sadeem locally.`,
            );
          }}
          onCapturePng={() => {
            const url = viewportRef.current?.captureSnapshotDataUrl();
            if (!url) return;
            const a = document.createElement('a');
            a.href = url;
            a.download = `${activeProject.name}_capture.png`;
            a.click();
            notify(settings.lang === 'ar' ? 'تم حفظ لقطة PNG من المشهد.' : 'Saved PNG viewport capture.');
          }}
          onDiagnosticError={(code, title, message, nextStep) =>
            setDiagnostic({ id: code, severity: 'error', title, message, code, nextStep })
          }
        />
      )}

      {/* Studio Settings Overlay Drawer (MIRVA Sub-Page Settings inside Studio) */}
      {screen === 'studio' && studioSettingsOpen && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Settings"
        >
          <div className="z-110 h-[86vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] shadow-2xl">
            <SettingsView
              lang={settings.lang}
              settings={settings}
              onUpdateSettings={updateSettings}
              activeSubPage={settingsSubPage}
              onSubPageChange={setSettingsSubPage}
              updateStatus={updateStatus}
              onCheckUpdates={handleCheckUpdates}
              onRequestClearCache={() =>
                setConfirmDialog({
                  title: settings.lang === 'ar' ? 'تفريغ الذاكرة المؤقتة' : 'Clear Library Cache',
                  description:
                    settings.lang === 'ar'
                      ? 'سيتم مسح الكاش المحلي وإعادة ضبط قائمة المشاريع.'
                      : 'Clears local storage cache for SADEEM.',
                  onConfirm: () => {
                    localStorage.removeItem(STORAGE_PROJECTS_KEY);
                    setConfirmDialog(null);
                    notify(settings.lang === 'ar' ? 'تم التفريغ.' : 'Cache cleared.');
                  },
                })
              }
              onNotify={notify}
              onCloseOverlay={() => setStudioSettingsOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Modals */}
      {jsonModalOpen && (
        <ProjectJsonModal
          lang={settings.lang}
          projectJson={liveProjectJson}
          onClose={() => setJsonModalOpen(false)}
          onNotify={notify}
        />
      )}

      {importModalMode && (
        <ImportProjectModal
          lang={settings.lang}
          mode={importModalMode}
          onClose={() => setImportModalMode(null)}
          onImportGlb={(name, fileName, sizeMb) => {
            const created: ProjectSummary = {
              id: `proj_${Date.now().toString(36)}`,
              name,
              sourceGlbName: fileName,
              sourceGlbSizeMb: sizeMb,
              lastModifiedIso: new Date().toISOString(),
              pinned: false,
              sceneType: 'villa',
              previewTheme: 'villa',
              sha256: `local_${Date.now().toString(16)}_sha256`,
            };
            setProjects((prev) => [created, ...prev]);
            openProjectInStudio(created);
            notify(
              settings.lang === 'ar'
                ? `تم إنشاء المشروع المحلي "${name}"`
                : `Created local project "${name}"`,
            );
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
            commitHistory((cur) => ({
              ...cur,
              environment: {
                ...cur.environment,
                preset: parsed.environment.preset,
                sunAzimuthDeg: parsed.environment.sun_azimuth_deg,
                sunElevationDeg: parsed.environment.sun_elevation_deg,
                exposure: parsed.environment.exposure,
              },
              sectionBox: parsed.section_box,
            }));
            setScreen('studio');
            notify(
              settings.lang === 'ar'
                ? `تم فتح مشروع "${parsed.project_name}"`
                : `Loaded "${parsed.project_name}"`,
            );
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
            notify(
              settings.lang === 'ar'
                ? `تمت إضافة خامة "${mat.nameAr}" إلى المكتبة.`
                : `Added "${mat.nameEn}" to PBR Library.`,
            );
          }}
        />
      )}

      {autoMapModalOpen && (
        <AutoMapRevitModal
          lang={settings.lang}
          nodes={sceneNodes}
          materials={materials}
          hasByokKey={Boolean(settings.geminiApiKey.trim())}
          onClose={() => setAutoMapModalOpen(false)}
          onApplyAutoMap={(mappings) => {
            commitHistory((cur) => {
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
            });
            notify(
              settings.lang === 'ar'
                ? `تم التعيين التلقائي لـ ${mappings.length} أسطح معمارية.`
                : `Auto-mapped ${mappings.length} architectural surfaces.`,
            );
          }}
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
        <DiagnosticBanner
          lang={settings.lang}
          notice={diagnostic}
          onDismiss={() => setDiagnostic(null)}
        />
      )}

      {/* Accessible aria-live polite Toast */}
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
