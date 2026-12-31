import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Armchair,
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Copy,
  DoorOpen,
  Eye,
  EyeOff,
  Focus,
  Footprints,
  Lock,
  Moon,
  MousePointer2,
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
  Square,
  Star,
  Sun,
  Sunset,
  Trash2,
  Undo2,
  Unlock,
  Wand2,
} from 'lucide-react';
import {
  AppSettings,
  BottomDockTab,
  DesignVariantItem,
  EnvironmentState,
  FurnitureCatalogItem,
  LangCode,
  LightingPreset,
  MaterialCategoryId,
  MaterialOverride,
  MeasureState,
  OutlinerGroupKey,
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  ProjectSummary,
  SavedCameraItem,
  SceneNodeInfo,
  SectionBoxState,
  SelectedTarget,
  StudioMode,
  TransformMode,
  UpdateCheckResult,
  ViewportTelemetry,
} from '../types/sadeem';
import { t } from '../i18n/translations';
import { HDRI_SLOTS, MATERIAL_CATEGORIES } from '../data/materials';
import { getMaterialSwatchUrl } from '../engine/proceduralTextures';
import { analyzePolycount, resolveOverrideForFace } from '../utils/projectLogic';
import { SadeemIconMark } from './BrandMark';
import { Viewport3D, Viewport3DHandle } from './Viewport3D';

interface StudioWorkspaceProps {
  viewportRef: React.RefObject<Viewport3DHandle | null>;
  lang: LangCode;
  settings: AppSettings;
  project: ProjectSummary;
  studioMode: StudioMode;
  onStudioModeChange: (m: StudioMode) => void;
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
  onUndo: () => void;
  onRedo: () => void;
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
  isolatedNodeId: string | null;
  onToggleIsolateNode: (nodeId: string) => void;
  placedFurniture: PlacedFurnitureItem[];
  furnitureCatalog: FurnitureCatalogItem[];
  onPlaceFurniture: (catalogId: string, pos?: [number, number, number]) => void;
  onUpdateFurniture: (id: string, patch: Partial<PlacedFurnitureItem>) => void;
  onDuplicateFurniture: (id: string) => void;
  onRequestDeleteFurniture: (id: string) => void;
  selectedTarget: SelectedTarget;
  onSelectTarget: (target: SelectedTarget) => void;
  environment: EnvironmentState;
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
  telemetry: ViewportTelemetry;
  onTelemetry: (tel: ViewportTelemetry) => void;
  updateStatus: UpdateCheckResult;
  onBackToHub: () => void;
  onOpenSettingsOverlay: () => void;
  onOpenJsonModal: () => void;
  onOpenImportModal: (mode: 'glb' | 'sadeem') => void;
  onOpenPbrImportModal: () => void;
  onOpenAutoMapModal: () => void;
  onRequestResetOverrides: () => void;
  onSaveProjectLocal: () => void;
  onCapturePng: () => void;
  onDiagnosticError: (code: string, title: string, message: string, nextStep: string) => void;
}

export const StudioWorkspace: React.FC<StudioWorkspaceProps> = (props) => {
  const { lang, settings, studioMode, cleanCapture, zenMode } = props;

  const [showOutliner, setShowOutliner] = useState(true);
  const [showInspector, setShowInspector] = useState(true);
  const [openMenu, setOpenMenu] = useState<'file' | 'edit' | 'view' | 'render' | null>(null);

  // Outliner filter & collapsed groups
  const [outlinerQuery, setOutlinerQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Bottom dock state
  const [dockTab, setDockTab] = useState<BottomDockTab>('materials');
  const [matSearch, setMatSearch] = useState('');
  const [matCategory, setMatCategory] = useState<MaterialCategoryId | 'all' | 'favorites' | 'recents'>('all');
  const [dockVisibleLimit, setDockVisibleLimit] = useState(40);

  const hideChrome = cleanCapture;
  const hideDock = cleanCapture || zenMode || studioMode === 'walk';

  const activeMaterial =
    props.materials.find((m) => m.id === props.activeMaterialId) ?? props.materials[0];

  // Resolve currently selected surface override (or base material) for the Inspector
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

  // Helper to update or lazily create a surface override when user adjusts PBR sliders in Inspector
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

  const hasUpdateDot = props.updateStatus.status === 'update_available';

  return (
    <div
      className="flex h-full w-full flex-col overflow-hidden bg-[var(--sadeem-base)] text-[var(--sadeem-text)] mirva-ui-chrome"
      onClick={() => openMenu && setOpenMenu(null)}
    >
      {/* ===================================================================== */}
      {/* TOP COMMAND BAR (compact single-line, hidden in Clean Capture)         */}
      {/* ===================================================================== */}
      {!hideChrome && (
        <header className="relative z-50 flex h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] px-2.5">
          {/* Start Zone: Brand mark + File/Edit/View/Render menus */}
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              onClick={props.onBackToHub}
              aria-label={t(lang, 'fileBackToHub')}
              title={t(lang, 'fileBackToHub')}
              className="flex items-center gap-1.5 rounded-md pe-2 ps-1 py-1 hover:bg-[var(--sadeem-elevated)] shrink-0"
            >
              <SadeemIconMark size={24} />
              <span className="hidden xl:inline text-xs font-bold tracking-tight" translate="no">
                {lang === 'ar' ? 'سديم' : 'SADEEM'}
              </span>
            </button>

            <div className="mx-0.5 h-4 w-px bg-[var(--sadeem-border)]" aria-hidden="true" />

            {/* Dropdown Menus */}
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
                  <div className="absolute start-0 top-9 z-110 w-60 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] p-1 shadow-xl text-xs">
                    {menu.id === 'file' && (
                      <>
                        <MenuBtn
                          label={t(lang, 'fileBackToHub')}
                          onClick={() => {
                            setOpenMenu(null);
                            props.onBackToHub();
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'fileNewProject')}
                          shortcut="Ctrl+N"
                          onClick={() => {
                            setOpenMenu(null);
                            props.onOpenImportModal('glb');
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'fileOpenProject')}
                          shortcut="Ctrl+O"
                          onClick={() => {
                            setOpenMenu(null);
                            props.onOpenImportModal('sadeem');
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'fileSave')}
                          shortcut="Ctrl+S"
                          onClick={() => {
                            setOpenMenu(null);
                            props.onSaveProjectLocal();
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'fileRelinkGlb')}
                          onClick={() => {
                            setOpenMenu(null);
                            props.onOpenImportModal('glb');
                          }}
                        />
                        <div className="my-1 border-t border-[var(--sadeem-border)]" />
                        <MenuBtn
                          label={t(lang, 'fileInspectJson')}
                          shortcut="JSON"
                          accent
                          onClick={() => {
                            setOpenMenu(null);
                            props.onOpenJsonModal();
                          }}
                        />
                      </>
                    )}
                    {menu.id === 'edit' && (
                      <>
                        <MenuBtn
                          label={t(lang, 'editUndo')}
                          shortcut="Ctrl+Z"
                          disabled={!props.canUndo}
                          onClick={() => {
                            setOpenMenu(null);
                            props.onUndo();
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'editRedo')}
                          shortcut="Ctrl+Y"
                          disabled={!props.canRedo}
                          onClick={() => {
                            setOpenMenu(null);
                            props.onRedo();
                          }}
                        />
                        <div className="my-1 border-t border-[var(--sadeem-border)]" />
                        <MenuBtn
                          label={t(lang, 'editAutoMap')}
                          onClick={() => {
                            setOpenMenu(null);
                            props.onOpenAutoMapModal();
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'editResetOverrides')}
                          danger
                          onClick={() => {
                            setOpenMenu(null);
                            props.onRequestResetOverrides();
                          }}
                        />
                      </>
                    )}
                    {menu.id === 'view' && (
                      <>
                        <MenuBtn
                          label={t(lang, 'viewToggleOutliner')}
                          onClick={() => {
                            setOpenMenu(null);
                            setShowOutliner((v) => !v);
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'viewToggleInspector')}
                          onClick={() => {
                            setOpenMenu(null);
                            setShowInspector((v) => !v);
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'viewToggleDock')}
                          shortcut="Tab"
                          onClick={() => {
                            setOpenMenu(null);
                            props.onToggleZenMode();
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'viewCleanCapture')}
                          shortcut="P"
                          onClick={() => {
                            setOpenMenu(null);
                            props.onToggleCleanCapture();
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'viewResetCamera')}
                          onClick={() => {
                            setOpenMenu(null);
                            props.viewportRef.current?.resetCameraHome();
                          }}
                        />
                      </>
                    )}
                    {menu.id === 'render' && (
                      <>
                        <MenuBtn
                          label={t(lang, 'renderScreenshot')}
                          shortcut="PNG"
                          onClick={() => {
                            setOpenMenu(null);
                            props.onCapturePng();
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'renderPlayTour')}
                          onClick={() => {
                            setOpenMenu(null);
                            props.onToggleTour();
                          }}
                        />
                        <MenuBtn
                          label={t(lang, 'fileInspectJson')}
                          onClick={() => {
                            setOpenMenu(null);
                            props.onOpenJsonModal();
                          }}
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Quick Undo / Redo Buttons */}
            <div className="hidden md:flex items-center gap-0.5 ms-1">
              <button
                type="button"
                disabled={!props.canUndo}
                onClick={props.onUndo}
                aria-label={t(lang, 'editUndo')}
                title={`${t(lang, 'editUndo')} (Ctrl+Z)`}
                className="flex h-7 w-7 items-center justify-center rounded text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)] disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!props.canRedo}
                onClick={props.onRedo}
                aria-label={t(lang, 'editRedo')}
                title={`${t(lang, 'editRedo')} (Ctrl+Y)`}
                className="flex h-7 w-7 items-center justify-center rounded text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)] disabled:opacity-35"
              >
                <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Center Zone: Primary Mode Switcher (Select | Paint Face | Furnish | Walk) */}
          <div
            role="tablist"
            aria-label="Studio Mode"
            className="flex items-center gap-0.5 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-0.5 shrink-0"
          >
            {(
              [
                { id: 'select', label: t(lang, 'modeSelect'), icon: MousePointer2 },
                { id: 'paint', label: t(lang, 'modePaint'), icon: Paintbrush },
                { id: 'furnish', label: t(lang, 'modeFurnish'), icon: Armchair },
                { id: 'walk', label: t(lang, 'modeWalk'), icon: Footprints },
              ] as Array<{
                id: StudioMode;
                label: string;
                icon: React.ComponentType<{ className?: string }>;
              }>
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
                  className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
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

          {/* End Zone: Lighting Switch, Section Box, Measure, Clean Capture, FPS/VRAM/Poly, Settings */}
          <div className="flex items-center gap-1 shrink-0">
            {/* Lighting Presets */}
            <div className="hidden lg:flex items-center rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-0.5">
              {(
                [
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
                    className={`flex h-6 items-center gap-1 rounded px-1.5 text-[11px] font-medium ${
                      active
                        ? 'bg-[#4EB6F2] text-[#071A26] font-semibold'
                        : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden 2xl:inline">{lt.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                props.onUpdateSectionBox({ ...props.sectionBox, enabled: !props.sectionBox.enabled })
              }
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
                  active: !props.measureState.active,
                  pointA: null,
                  pointB: null,
                  distanceMeters: null,
                })
              }
              aria-label={t(lang, 'measureTool')}
              title={t(lang, 'measureTool')}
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
              onClick={props.onToggleCleanCapture}
              aria-label={t(lang, 'cleanCapture')}
              title={`${t(lang, 'cleanCapture')} (P)`}
              className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            {/* Live FPS / VRAM / Polycount readout (physically LTR, tabular-nums, clean unboxed separators) */}
            <div
              dir="ltr"
              translate="no"
              className="hidden xl:flex items-center gap-1.5 rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 font-mono-tabular text-[11px] text-[var(--sadeem-muted)]"
            >
              <span className="text-[var(--sadeem-text)]">{props.telemetry.fps} FPS</span>
              <span aria-hidden="true">·</span>
              <span>{props.telemetry.vramMb} MB VRAM</span>
              <span aria-hidden="true">·</span>
              <span>{compactNumber(props.telemetry.triangles)} tris</span>
            </div>

            {/* Panel toggles */}
            <button
              type="button"
              onClick={() => setShowOutliner((v) => !v)}
              aria-label={t(lang, 'viewToggleOutliner')}
              title={t(lang, 'viewToggleOutliner')}
              className={`flex h-7 w-7 items-center justify-center rounded-md ${
                showOutliner ? 'text-[var(--sadeem-accent-text)]' : 'text-[var(--sadeem-muted)]'
              } hover:bg-[var(--sadeem-elevated)]`}
            >
              <PanelLeft className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setShowInspector((v) => !v)}
              aria-label={t(lang, 'viewToggleInspector')}
              title={t(lang, 'viewToggleInspector')}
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
              title={t(lang, 'navSettings')}
              className="relative flex h-7 w-7 items-center justify-center rounded-md text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              {hasUpdateDot && (
                <span
                  className="absolute top-1 end-1 h-2 w-2 rounded-full bg-red-500"
                  aria-label={t(lang, 'updatesAvailable')}
                />
              )}
            </button>
          </div>
        </header>
      )}

      {/* ===================================================================== */}
      {/* MIDDLE WORKSPACE ROW: Outliner + 3D Viewport (>=70%) + Inspector       */}
      {/* ===================================================================== */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* LEFT COLLAPSIBLE PANEL — OUTLINER */}
        {!hideChrome && showOutliner && studioMode !== 'walk' && (
          <aside className="flex w-56 shrink-0 flex-col border-e border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-xs">
            <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-3 py-2">
              <span className="font-bold text-[var(--sadeem-text)]">{t(lang, 'outlinerTitle')}</span>
              {props.isolatedNodeId && (
                <button
                  type="button"
                  onClick={() => props.onToggleIsolateNode(props.isolatedNodeId!)}
                  className="text-[11px] font-semibold text-[var(--sadeem-accent-text)] hover:underline"
                >
                  {t(lang, 'unisolate')}
                </button>
              )}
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
                return (
                  <div key={key}>
                    <button
                      type="button"
                      onClick={() => toggleGroup(key)}
                      className="flex w-full items-center justify-between rounded px-1.5 py-1 text-[11px] font-bold text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                    >
                      <span className="truncate">{title}</span>
                      <span className="flex items-center gap-1 font-mono-tabular">
                        <span>{items.length}</span>
                        {collapsed ? (
                          <ChevronDown className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <ChevronUp className="h-3 w-3" aria-hidden="true" />
                        )}
                      </span>
                    </button>

                    {!collapsed && (
                      <div className="mt-0.5 space-y-0.5">
                        {items.map((node) => {
                          const selected =
                            props.selectedTarget.kind === 'surface' &&
                            props.selectedTarget.nodeId === node.id;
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
                                    <AlertTriangle
                                      className="h-3 w-3 shrink-0 text-[var(--sadeem-amber)]"
                                      aria-label={t(lang, 'highPolyWarning')}
                                    />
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
                                  {compactNumber(node.vertices)} verts
                                </div>
                              </button>

                              {node.interactiveDoor && (
                                <button
                                  type="button"
                                  onClick={props.onToggleDoor}
                                  aria-label={t(lang, 'toggleDoor')}
                                  title={t(lang, 'toggleDoor')}
                                  className={`flex h-5 w-5 items-center justify-center rounded ${
                                    props.doorOpen
                                      ? 'text-[var(--sadeem-accent-text)]'
                                      : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                                  }`}
                                >
                                  <DoorOpen className="h-3 w-3" aria-hidden="true" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => props.onToggleIsolateNode(node.id)}
                                aria-label={`${t(lang, 'isolate')} ${node.labelEn}`}
                                title={t(lang, 'isolate')}
                                className={`flex h-5 w-5 items-center justify-center rounded ${
                                  props.isolatedNodeId === node.id
                                    ? 'text-[var(--sadeem-accent-text)]'
                                    : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                                }`}
                              >
                                <Focus className="h-3 w-3" aria-hidden="true" />
                              </button>

                              <button
                                type="button"
                                onClick={() => props.onToggleNodeLock(node.id)}
                                aria-label={`Lock ${node.labelEn}`}
                                className="flex h-5 w-5 items-center justify-center rounded text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                              >
                                {node.locked ? (
                                  <Lock className="h-3 w-3 text-[var(--sadeem-amber)]" aria-hidden="true" />
                                ) : (
                                  <Unlock className="h-3 w-3 opacity-50" aria-hidden="true" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => props.onToggleNodeVisibility(node.id)}
                                aria-label={`Toggle visibility ${node.labelEn}`}
                                className="flex h-5 w-5 items-center justify-center rounded text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                              >
                                {node.visible ? (
                                  <Eye className="h-3 w-3" aria-hidden="true" />
                                ) : (
                                  <EyeOff className="h-3 w-3 opacity-45" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          );
                        })}

                        {/* Also show dynamically placed user furniture inside Furniture group */}
                        {key === 'furniture' &&
                          props.placedFurniture.map((pf) => (
                            <div
                              key={pf.id}
                              className={`flex items-center gap-1 rounded-md px-1.5 py-1 ${
                                props.selectedTarget.furnitureId === pf.id
                                  ? 'bg-[#4EB6F2]/18 text-[var(--sadeem-accent-text)]'
                                  : 'hover:bg-[var(--sadeem-elevated)]'
                              }`}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  props.onSelectTarget({
                                    kind: 'furniture',
                                    furnitureId: pf.id,
                                    nodeId: pf.id,
                                  })
                                }
                                className="min-w-0 flex-1 text-start"
                              >
                                <div className="truncate text-[11px] font-medium">{pf.name}</div>
                                <div
                                  dir="ltr"
                                  className="font-mono-tabular text-[10px] text-[var(--sadeem-muted)]"
                                >
                                  {compactNumber(pf.triangles)} tris
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  props.onUpdateFurniture(pf.id, { visible: !pf.visible })
                                }
                                aria-label={`Toggle visibility ${pf.name}`}
                                className="flex h-5 w-5 items-center justify-center rounded text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
                              >
                                {pf.visible ? (
                                  <Eye className="h-3 w-3" aria-hidden="true" />
                                ) : (
                                  <EyeOff className="h-3 w-3 opacity-45" aria-hidden="true" />
                                )}
                              </button>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Saved Cameras Group in Outliner */}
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
                        <Camera className="h-3 w-3 shrink-0 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                        <span className="truncate">{lang === 'ar' ? c.nameAr : c.nameEn}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Design Variants Group in Outliner */}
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

        {/* CENTER INTERACTIVE 3D VIEWPORT */}
        <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden">
          <Viewport3D
            ref={props.viewportRef}
            lang={lang}
            units={settings.units}
            sceneType={props.project.sceneType}
            studioMode={studioMode}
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
            isolatedNodeId={props.isolatedNodeId}
            placedFurniture={props.placedFurniture}
            furnitureCatalog={props.furnitureCatalog}
            selectedTarget={props.selectedTarget}
            onSelectTarget={props.onSelectTarget}
            onPaintSurface={props.onPaintSurface}
            onEyedropSurface={props.onEyedropSurface}
            onDropFurnitureAt={(catId, pos) => props.onPlaceFurniture(catId, pos)}
            onUpdateFurniture={props.onUpdateFurniture}
            onDuplicateFurniture={props.onDuplicateFurniture}
            onDeleteFurniture={props.onRequestDeleteFurniture}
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
            onTelemetry={props.onTelemetry}
            onDiagnosticError={props.onDiagnosticError}
          />
        </main>

        {/* RIGHT COLLAPSIBLE PANEL — CONTEXT-AWARE INSPECTOR */}
        {!hideChrome && showInspector && studioMode !== 'walk' && (
          <aside className="flex w-[272px] shrink-0 flex-col border-s border-[var(--sadeem-border)] bg-[var(--sadeem-panel)] text-xs">
            <div className="flex items-center justify-between border-b border-[var(--sadeem-border)] px-3 py-2">
              <span className="font-bold text-[var(--sadeem-text)]">
                {selectedFurniture
                  ? t(lang, 'inspectorFurniture')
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
              {/* CASE 1: PLACED FURNITURE INSPECTOR */}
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

                  {/* Position X/Y/Z */}
                  <div className="space-y-1.5" dir="ltr">
                    <div className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                      {t(lang, 'positionLabel')}
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['X', 'Y', 'Z'] as const).map((axis, idx) => (
                        <label key={axis} className="space-y-0.5">
                          <span className="text-[10px] font-mono-tabular text-[var(--sadeem-muted)]">
                            {axis}
                          </span>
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

                  {/* Rotation Y & Scale */}
                  <div className="space-y-1.5" dir="ltr">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--sadeem-muted)]">{t(lang, 'rotationLabel')} (Y)</span>
                      <span className="font-mono-tabular">{Math.round(selectedFurniture.rotationDeg[1])}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={props.angleSnapDeg}
                      value={selectedFurniture.rotationDeg[1]}
                      onChange={(e) =>
                        props.onUpdateFurniture(selectedFurniture.id, {
                          rotationDeg: [0, parseFloat(e.target.value), 0],
                        })
                      }
                      className="sadeem-range w-full"
                    />
                  </div>

                  <div className="space-y-1.5" dir="ltr">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-[var(--sadeem-muted)]">{t(lang, 'scaleLabel')}</span>
                      <span className="font-mono-tabular">{selectedFurniture.scale[0].toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      value={selectedFurniture.scale[0]}
                      onChange={(e) => {
                        const s = parseFloat(e.target.value);
                        props.onUpdateFurniture(selectedFurniture.id, { scale: [s, s, s] });
                      }}
                      className="sadeem-range w-full"
                    />
                  </div>

                  <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-3">
                    <label className="flex items-center justify-between">
                      <span>{t(lang, 'snapToSurfaceLabel')}</span>
                      <input
                        type="checkbox"
                        checked={selectedFurniture.snapToSurface}
                        onChange={(e) =>
                          props.onUpdateFurniture(selectedFurniture.id, {
                            snapToSurface: e.target.checked,
                          })
                        }
                      />
                    </label>
                    <label className="flex items-center justify-between">
                      <span>{t(lang, 'collisionLabel')}</span>
                      <input
                        type="checkbox"
                        checked={selectedFurniture.collisionEnabled}
                        onChange={(e) =>
                          props.onUpdateFurniture(selectedFurniture.id, {
                            collisionEnabled: e.target.checked,
                          })
                        }
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => props.onDuplicateFurniture(selectedFurniture.id)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] py-1.5 font-semibold hover:bg-[var(--sadeem-elevated)]"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t(lang, 'gizmoDuplicate')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => props.onRequestDeleteFurniture(selectedFurniture.id)}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-danger)]/50 py-1.5 font-semibold text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-danger)]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t(lang, 'gizmoDelete')}</span>
                    </button>
                  </div>
                </div>
              ) : props.selectedTarget.kind === 'surface' || studioMode === 'paint' ? (
                /* CASE 2: SURFACE / PAINT FACE PBR INSPECTOR */
                <div className="space-y-3.5">
                  {/* Revit Material Slot + Target Node */}
                  <div className="rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5 space-y-1">
                    <div className="text-[10px] text-[var(--sadeem-muted)]">
                      {t(lang, 'revitSlotLabel')}
                    </div>
                    <div dir="ltr" className="truncate font-mono-tabular text-xs font-bold text-[var(--sadeem-accent-text)]">
                      {props.selectedTarget.materialSlot ?? 'Revit_Plaster_Ivory'}
                    </div>
                    {selectedSurfaceNode && (
                      <div className="truncate text-[11px] text-[var(--sadeem-muted)]">
                        {lang === 'ar' ? selectedSurfaceNode.labelAr : selectedSurfaceNode.labelEn}
                        {props.selectedTarget.faceIds && (
                          <span dir="ltr" className="ms-1 font-mono-tabular">
                            · Face #{props.selectedTarget.faceIds.join(',')}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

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

                  {/* Albedo Tint & PBR Sliders (Physically LTR) */}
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

                    {/* Emission */}
                    <div className="space-y-1.5 border-t border-[var(--sadeem-border)] pt-2">
                      <label className="flex items-center justify-between text-[11px]">
                        <span className="text-[var(--sadeem-muted)]">{t(lang, 'emissionLabel')}</span>
                        <input
                          type="checkbox"
                          checked={selectedSurfaceOverride?.emissionEnabled ?? false}
                          onChange={(e) =>
                            mutateInspectedSurface({
                              emissionEnabled: e.target.checked,
                              emissionEnergy: e.target.checked ? 1.8 : 0,
                            })
                          }
                        />
                      </label>
                      {selectedSurfaceOverride?.emissionEnabled && (
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-[var(--sadeem-muted)]">Color</span>
                            <input
                              type="color"
                              value={selectedSurfaceOverride.emissionColor}
                              onChange={(e) =>
                                mutateInspectedSurface({ emissionColor: e.target.value })
                              }
                              className="h-5 w-7 cursor-pointer rounded border border-[var(--sadeem-border)] bg-transparent"
                            />
                          </div>
                          <SliderRow
                            label={t(lang, 'emissionEnergyLabel')}
                            value={selectedSurfaceOverride.emissionEnergy}
                            min={0.1}
                            max={5.0}
                            step={0.1}
                            display={(v) => v.toFixed(1)}
                            onChange={(v) => mutateInspectedSurface({ emissionEnergy: v })}
                          />
                        </div>
                      )}
                    </div>

                    {/* World Triplanar UV + Scale / Rotation / Offset */}
                    <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-2">
                      <label className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--sadeem-text)]">
                          {t(lang, 'triplanarLabel')}
                        </span>
                        <input
                          type="checkbox"
                          checked={selectedSurfaceOverride?.triplanar ?? Boolean(inspectedMaterial.triplanarDefault)}
                          onChange={(e) => mutateInspectedSurface({ triplanar: e.target.checked })}
                        />
                      </label>

                      <div className="grid grid-cols-2 gap-2">
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-[var(--sadeem-muted)]">UV Scale X</span>
                          <input
                            type="number"
                            step={0.2}
                            min={0.2}
                            max={12}
                            inputMode="decimal"
                            autoComplete="off"
                            value={selectedSurfaceOverride?.uvScale[0] ?? inspectedMaterial.defaultUvScale[0]}
                            onChange={(e) => {
                              const vx = Math.max(0.2, parseFloat(e.target.value) || 1);
                              const vy = selectedSurfaceOverride?.uvScale[1] ?? inspectedMaterial.defaultUvScale[1];
                              mutateInspectedSurface({ uvScale: [vx, vy] });
                            }}
                            className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 font-mono-tabular text-[11px]"
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className="text-[10px] text-[var(--sadeem-muted)]">UV Scale Y</span>
                          <input
                            type="number"
                            step={0.2}
                            min={0.2}
                            max={12}
                            inputMode="decimal"
                            autoComplete="off"
                            value={selectedSurfaceOverride?.uvScale[1] ?? inspectedMaterial.defaultUvScale[1]}
                            onChange={(e) => {
                              const vx = selectedSurfaceOverride?.uvScale[0] ?? inspectedMaterial.defaultUvScale[0];
                              const vy = Math.max(0.2, parseFloat(e.target.value) || 1);
                              mutateInspectedSurface({ uvScale: [vx, vy] });
                            }}
                            className="w-full rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-2 py-1 font-mono-tabular text-[11px]"
                          />
                        </label>
                      </div>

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

                  {/* Surface Actions: Eyedropper, Replace Matching, Reset to Source */}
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
                      <Pipette className="h-3.5 w-3.5" aria-hidden="true" />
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
                        if (props.selectedTarget.nodeId) {
                          props.onResetSurfaceToSource(props.selectedTarget.nodeId);
                        }
                      }}
                      className="flex items-center justify-center gap-1.5 rounded-lg border border-[var(--sadeem-border)] py-1.5 text-xs font-medium text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t(lang, 'btnResetSource')}</span>
                    </button>
                  </div>
                </div>
              ) : (
                /* CASE 3: ENVIRONMENT / SUN STUDY / COLOR GRADING / VARIANTS / TOUR */
                <div className="space-y-4">
                  {/* Lighting Preset */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-bold text-[var(--sadeem-muted)]">
                      {t(lang, 'sunStudyTitle')}
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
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
                  </div>

                  {/* Sun Time & Azimuth */}
                  <div className="space-y-2.5" dir="ltr">
                    <SliderRow
                      label={t(lang, 'timeOfDayLabel')}
                      value={props.environment.timeOfDayHours}
                      min={6}
                      max={22}
                      step={0.25}
                      display={(v) => {
                        const hh = Math.floor(v);
                        const mm = Math.round((v - hh) * 60);
                        return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
                      }}
                      onChange={(v) => {
                        const elev = Math.max(6, Math.sin(((v - 6) / 14) * Math.PI) * 68);
                        props.onUpdateEnvironment({ timeOfDayHours: v, sunElevationDeg: elev });
                      }}
                    />

                    <SliderRow
                      label={t(lang, 'sunAzimuthLabel')}
                      value={props.environment.sunAzimuthDeg}
                      min={0}
                      max={360}
                      step={5}
                      display={(v) => `${Math.round(v)}°`}
                      onChange={(v) => props.onUpdateEnvironment({ sunAzimuthDeg: v })}
                    />
                  </div>

                  {/* HDRI Sky Slot */}
                  <div className="space-y-1">
                    <label htmlFor="insp-hdri" className="text-[11px] font-semibold text-[var(--sadeem-muted)]">
                      {t(lang, 'hdriSlotLabel')}
                    </label>
                    <select
                      id="insp-hdri"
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
                  </div>

                  {/* Color Grading */}
                  <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-3" dir="ltr">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[var(--sadeem-muted)]">
                        {t(lang, 'colorGradingTitle')}
                      </span>
                      <div className="flex gap-1">
                        {(['AgX', 'ACES'] as const).map((tm) => (
                          <button
                            key={tm}
                            type="button"
                            onClick={() => props.onUpdateEnvironment({ tonemap: tm })}
                            className={`rounded px-2 py-0.5 font-mono-tabular text-[10px] font-bold ${
                              props.environment.tonemap === tm
                                ? 'bg-[#4EB6F2] text-[#071A26]'
                                : 'bg-[var(--sadeem-base)] text-[var(--sadeem-muted)]'
                            }`}
                          >
                            {tm}
                          </button>
                        ))}
                      </div>
                    </div>

                    <SliderRow
                      label={t(lang, 'exposureLabel')}
                      value={props.environment.exposure}
                      min={0.5}
                      max={1.8}
                      step={0.05}
                      display={(v) => v.toFixed(2)}
                      onChange={(v) => props.onUpdateEnvironment({ exposure: v })}
                    />
                    <SliderRow
                      label={t(lang, 'contrastLabel')}
                      value={props.environment.contrast}
                      min={0.7}
                      max={1.4}
                      step={0.05}
                      display={(v) => v.toFixed(2)}
                      onChange={(v) => props.onUpdateEnvironment({ contrast: v })}
                    />
                    <SliderRow
                      label={t(lang, 'saturationLabel')}
                      value={props.environment.saturation}
                      min={0.6}
                      max={1.4}
                      step={0.05}
                      display={(v) => v.toFixed(2)}
                      onChange={(v) => props.onUpdateEnvironment({ saturation: v })}
                    />
                  </div>

                  {/* Viewport Effects Toggles */}
                  <div className="space-y-1.5 border-t border-[var(--sadeem-border)] pt-3 text-[11px]">
                    <div className="font-bold text-[var(--sadeem-muted)]">
                      {t(lang, 'renderEffectsTitle')}
                    </div>
                    <label className="flex items-center justify-between">
                      <span>SSAO</span>
                      <input
                        type="checkbox"
                        checked={props.environment.ssao}
                        onChange={(e) => props.onUpdateEnvironment({ ssao: e.target.checked })}
                      />
                    </label>
                    <label className="flex items-center justify-between">
                      <span>Glow</span>
                      <input
                        type="checkbox"
                        checked={props.environment.glow}
                        onChange={(e) => props.onUpdateEnvironment({ glow: e.target.checked })}
                      />
                    </label>
                    <label className="flex items-center justify-between">
                      <span>{t(lang, 'poolRipplesLabel')}</span>
                      <input
                        type="checkbox"
                        checked={props.environment.poolWaterRipples}
                        onChange={(e) =>
                          props.onUpdateEnvironment({ poolWaterRipples: e.target.checked })
                        }
                      />
                    </label>
                  </div>

                  {/* Design Variants */}
                  <div className="space-y-1.5 border-t border-[var(--sadeem-border)] pt-3">
                    <div className="text-[11px] font-bold text-[var(--sadeem-muted)]">
                      {t(lang, 'designVariantsTitle')}
                    </div>
                    <div className="space-y-1">
                      {props.designVariants.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => props.onSelectVariant(v.id)}
                          className={`w-full rounded-lg border px-2.5 py-2 text-start ${
                            props.activeVariantId === v.id
                              ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                              : 'border-[var(--sadeem-border)] bg-[var(--sadeem-base)] hover:bg-[var(--sadeem-elevated)]'
                          }`}
                        >
                          <div className="text-[11px] font-bold">
                            {lang === 'ar' ? v.nameAr : v.nameEn}
                          </div>
                          <div
                            className={`text-[10px] ${
                              props.activeVariantId === v.id
                                ? 'text-[#071A26]/80'
                                : 'text-[var(--sadeem-muted)]'
                            }`}
                          >
                            {lang === 'ar' ? v.descriptionAr : v.descriptionEn}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Path3D Drone Tour */}
                  <div className="space-y-2 border-t border-[var(--sadeem-border)] pt-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[var(--sadeem-muted)]">
                        {t(lang, 'droneTourTitle')}
                      </span>
                      <button
                        type="button"
                        onClick={props.onToggleTour}
                        className="flex items-center gap-1 rounded-md bg-[#4EB6F2] px-2.5 py-1 text-[11px] font-bold text-[#071A26] hover:bg-[#64C2F6]"
                      >
                        {props.tourPlaying ? (
                          <Square className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Play className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>{props.tourPlaying ? t(lang, 'stopTour') : t(lang, 'playTour')}</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
      </div>

      {/* ===================================================================== */}
      {/* BOTTOM COLLAPSIBLE ASSET DOCK (z-40, Tab toggles Zen mode)            */}
      {/* ===================================================================== */}
      {!cleanCapture && studioMode !== 'walk' && (
        <div className="relative z-40 shrink-0 border-t border-[var(--sadeem-border)] bg-[var(--sadeem-panel)]">
          {/* Dock Tab Strip + Zen Collapse Toggle */}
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
                  <div className="relative hidden sm:block w-48">
                    <Search
                      className="pointer-events-none absolute start-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--sadeem-muted)]"
                      aria-hidden="true"
                    />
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
                  <button
                    type="button"
                    onClick={props.onOpenAutoMapModal}
                    className="hidden md:flex items-center gap-1 whitespace-nowrap rounded-md border border-[var(--sadeem-border)] px-2 py-1 text-[11px] font-medium hover:bg-[var(--sadeem-elevated)]"
                  >
                    <Wand2 className="h-3 w-3 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                    <span>{t(lang, 'autoMapRevit')}</span>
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

              <button
                type="button"
                onClick={props.onToggleZenMode}
                aria-label={t(lang, 'viewToggleDock')}
                title={t(lang, 'viewToggleDock')}
                className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
              >
                <PanelBottom className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline" translate="no">
                  Tab
                </span>
              </button>
            </div>
          </div>

          {/* Dock Body (height 160px when expanded) */}
          {!hideDock && (
            <div className="h-[164px] overflow-hidden">
              {/* TAB 1: PBR MATERIALS BROWSER */}
              {dockTab === 'materials' && (
                <div className="flex h-full">
                  {/* Category Rail */}
                  <div className="w-40 shrink-0 overflow-y-auto border-e border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-1.5 space-y-0.5 text-[11px]">
                    {(
                      [
                        { id: 'all', label: `${t(lang, 'filterAll')} (${props.materials.length})` },
                        {
                          id: 'favorites',
                          label: `${t(lang, 'filterFavorites')} (${props.favoriteMaterialIds.length})`,
                        },
                        {
                          id: 'recents',
                          label: `${t(lang, 'filterRecents')} (${props.recentMaterialIds.length})`,
                        },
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

                  {/* Material Swatches Grid */}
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
                                aria-label={`Favorite ${m.nameEn}`}
                                className={isFav ? 'text-[#4EB6F2]' : 'hover:text-[var(--sadeem-text)]'}
                              >
                                <Star className="h-3 w-3" aria-hidden="true" />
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

              {/* TAB 2: FURNITURE & DETAILS (.glb library + Polycount Analyzer) */}
              {dockTab === 'furniture' && (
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
                      const tierLabel =
                        tier === 'optimal'
                          ? t(lang, 'polyOptimal')
                          : tier === 'moderate'
                            ? t(lang, 'polyModerate')
                            : t(lang, 'polyHeavy');

                      return (
                        <button
                          key={item.id}
                          type="button"
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData('application/x-sadeem-furniture', item.id);
                          }}
                          onClick={() => props.onPlaceFurniture(item.id)}
                          className="flex w-44 shrink-0 flex-col justify-between rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5 text-start hover:border-[#4EB6F2]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-black/15"
                              style={{ backgroundColor: item.accentColor }}
                            >
                              <Box className="h-4 w-4 text-[#071A26]" aria-hidden="true" />
                            </div>
                            <span className={`text-[10px] font-bold ${tierColor}`}>
                              {tierLabel}
                            </span>
                          </div>

                          <div className="mt-2 min-w-0">
                            <div className="truncate text-xs font-bold text-[var(--sadeem-text)]">
                              {lang === 'ar' ? item.nameAr : item.nameEn}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between font-mono-tabular text-[10px] text-[var(--sadeem-muted)]" dir="ltr">
                              <span>{compactNumber(item.triangles)} tris</span>
                              <span>{item.source}</span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* TAB 3: CAMERAS & PATH3D TOUR */}
              {dockTab === 'cameras' && (
                <div className="flex h-full items-stretch gap-3 overflow-x-auto p-3">
                  {props.savedCameras.map((cam) => (
                    <button
                      key={cam.id}
                      type="button"
                      onClick={() => props.onJumpToCamera(cam)}
                      className="flex w-48 shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-2.5 text-start hover:border-[#4EB6F2]"
                    >
                      <div
                        className="flex h-16 w-full items-end justify-between rounded-lg p-2"
                        style={{
                          background: `linear-gradient(135deg, #151C24 0%, ${cam.accentHex}55 100%)`,
                        }}
                      >
                        <Camera className="h-4 w-4 text-white/85" aria-hidden="true" />
                        <span className="font-mono-tabular text-[10px] font-semibold text-white/90" translate="no">
                          FOV {cam.fov}°
                        </span>
                      </div>
                      <div className="mt-2 truncate text-xs font-bold">
                        {lang === 'ar' ? cam.nameAr : cam.nameEn}
                      </div>
                    </button>
                  ))}

                  <div className="flex shrink-0 flex-col justify-center gap-2">
                    <button
                      type="button"
                      onClick={props.onAddCurrentCamera}
                      className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] px-3.5 py-2 text-xs font-semibold hover:border-[#4EB6F2]"
                    >
                      <Plus className="h-3.5 w-3.5 text-[var(--sadeem-accent-text)]" aria-hidden="true" />
                      <span>{t(lang, 'addCameraPreset')}</span>
                    </button>
                    <button
                      type="button"
                      onClick={props.onToggleTour}
                      className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#4EB6F2] px-3.5 py-2 text-xs font-bold text-[#071A26] hover:bg-[#64C2F6]"
                    >
                      {props.tourPlaying ? (
                        <Square className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{props.tourPlaying ? t(lang, 'stopTour') : t(lang, 'playTour')}</span>
                    </button>
                  </div>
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
    className={`flex w-full items-center justify-between gap-3 rounded-md px-2.5 py-1.5 text-start disabled:opacity-40 ${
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
  <label className="block space-y-1">
    <div className="flex items-center justify-between text-[11px]">
      <span className="text-[var(--sadeem-muted)]">{label}</span>
      <span className="font-mono-tabular text-[var(--sadeem-text)]">{display(value)}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="sadeem-range w-full"
    />
  </label>
);
