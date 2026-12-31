import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  AlignHorizontalJustifyStart,
  BoxSelect,
  Camera,
  CircleDashed,
  Copy,
  Eye,
  Focus,
  Grid3X3,
  Hand,
  Home,
  Layers,
  Magnet,
  Move,
  Pipette,
  Plus,
  RotateCw,
  Ruler,
  Scale,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  ArchitecturalHotspot,
  ArrayPreviewConfig,
  AudioEmitterItem,
  ColorGradeState,
  CustomLightItem,
  EnvironmentState,
  FurnitureCatalogItem,
  IdleThrottleSec,
  InputBindingsConfig,
  InputDeviceKind,
  LangCode,
  MaterialOverride,
  MeasureMode,
  MeasureSnapKind,
  MeasureState,
  ModalTransformState,
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  PlatformOs,
  ProjectionMode,
  SavedCameraItem,
  ScatterAssetId,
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
  UnitSystem,
  ViewportTelemetry,
} from '../types/sadeem';
import { t } from '../i18n/translations';
import {
  buildPlacedFurnitureGroup,
  buildVillaScene,
  PaintableMeshMeta,
  VillaSceneRefs,
} from '../engine/villaScene';
import { buildThreeMaterial } from '../engine/proceduralTextures';
import { formatUnitDistance, resolveOverrideForFace } from '../utils/projectLogic';
import {
  applyClearanceOffset,
  computeAdaptiveQualityStep,
  computeMeasurementMetrics,
  computePolygonAreaM2,
  computeTemporaryClearances,
  formatAreaValue,
  generateArrayCopies,
  kelvinToHex,
} from '../utils/phase2Logic';
import {
  buildColorGradeCssFilter,
  computeModalTransformResult,
  computeSmartAlignmentGuides,
  formatOsShortcut,
  generateScatterBatch,
  SCATTER_ASSETS,
} from '../utils/phase3Logic';

export interface Viewport3DHandle {
  resetCameraHome: () => void;
  resetToSpawn: () => void;
  teleportTo: (x: number, z: number, levelId?: SceneLevelId) => void;
  flyToCamera: (pos: [number, number, number], target: [number, number, number], fov?: number) => void;
  focusNode: (nodeId: string) => void;
  focusSelected: () => void;
  getCurrentCamera: () => { position: [number, number, number]; target: [number, number, number]; fov: number };
  captureSnapshotDataUrl: (scale?: 1 | 2, includeCredit?: boolean) => string | null;
  zoomToFit: () => void;
  loadGlbFile: (file: File) => Promise<{ name: string; meshes: number; triangles: number }>;
}

interface Viewport3DProps {
  lang: LangCode;
  units: UnitSystem;
  sceneType: 'villa' | 'empty';
  studioMode: StudioMode;
  playMode: boolean;
  playPauseOpen: boolean;
  walkFlyMode: boolean;
  onToggleWalkFly: () => void;
  onRequestPlayPause: () => void;
  paintScope: PaintScope;
  onPaintScopeChange: (scope: PaintScope) => void;
  eyedropperActive: boolean;
  onToggleEyedropper: () => void;
  cleanCapture: boolean;
  onExitCleanCapture: () => void;
  materials: PBRMaterialItem[];
  activeMaterialId: string;
  materialOverrides: MaterialOverride[];
  sceneNodes: SceneNodeInfo[];
  levels: SceneLevelConfig[];
  isolatedLevelId: SceneLevelId | null;
  isolatedNodeId: string | null;
  placedFurniture: PlacedFurnitureItem[];
  furnitureCatalog: FurnitureCatalogItem[];
  customLights: CustomLightItem[];
  audioEmitters: AudioEmitterItem[];
  hotspots: ArchitecturalHotspot[];
  selectedTarget: SelectedTarget;
  onSelectTarget: (target: SelectedTarget) => void;
  onTriggerHotspot: (hotspot: ArchitecturalHotspot) => void;
  onPaintSurface: (req: {
    nodeId: string;
    materialSlot: string;
    islandId?: string;
    faceIds: number[];
    materialId: string;
    appendFaces: boolean;
  }) => void;
  onEyedropSurface: (nodeId: string, faceIndex: number, islandId?: string) => void;
  onDropFurnitureAt: (catalogId: string, pos: [number, number, number]) => void;
  onUpdateFurniture: (id: string, patch: Partial<PlacedFurnitureItem>) => void;
  onDuplicateFurniture: (id: string) => void;
  onDeleteFurniture: (id: string) => void;
  snapConfig: SnapConfig;
  onUpdateSnapConfig: (patch: Partial<SnapConfig>) => void;
  arrayPreview: ArrayPreviewConfig | null;
  environment: EnvironmentState;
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
  tourPlaying: boolean;
  onStopTour: () => void;
  savedCameras: SavedCameraItem[];
  eyeHeightM: number;
  mouseSensitivity: number;
  invertY: boolean;
  inputBindings: InputBindingsConfig;
  adaptiveFpsGuard: boolean;
  adaptiveFpsTarget: number;
  renderScale: 75 | 100;
  onGamepadStateChange: (info: { connectedName: string | null; activeDevice: InputDeviceKind }) => void;
  onTelemetry: (tel: ViewportTelemetry) => void;
  onDiagnosticError: (code: string, title: string, message: string, nextStep: string) => void;
  // Phase 3 Props
  shading: ShadingOptions;
  localViewActive: boolean;
  onExitLocalView: () => void;
  orbitAroundSelection: boolean;
  trackpadMode: boolean;
  selectionTool: SelectionToolMode;
  onSelectionToolChange: (mode: SelectionToolMode) => void;
  multiSelectedIds: string[];
  onMultiSelectIds: (ids: string[]) => void;
  modalTransform: ModalTransformState | null;
  scatterConfig: ScatterConfig;
  scatterInstances: ScatterInstance[];
  onAddScatterBatch: (batch: ScatterInstance[]) => void;
  onEraseScatter: (center: [number, number, number], radiusM: number) => void;
  colorGrade: ColorGradeState;
  onUpdateColorGrade: (patch: Partial<ColorGradeState>) => void;
  idleThrottleSec: IdleThrottleSec;
  onOpenShadingPie: () => void;
  onOpenQuickAdd: () => void;
  platformOs: PlatformOs;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _forward = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function classifyZone(pos: THREE.Vector3): { en: string; ar: string; inPool: boolean } {
  const inPool =
    pos.x >= 1.4 && pos.x <= 7.2 && pos.z >= 0.4 && pos.z <= 5.2 && pos.y < 1.25;
  if (inPool) {
    return { en: 'Sunken Pool', ar: 'المسبح الغاطس', inPool: true };
  }
  if (pos.x >= -6.4 && pos.x <= 2.4 && pos.z >= -6.6 && pos.z <= 0.1 && pos.y < 3.6) {
    return { en: 'Living Salon & Kitchen', ar: 'صالة المعيشة والمطبخ', inPool: false };
  }
  if (pos.y >= 3.6) {
    return { en: 'Rooftop Overview', ar: 'إطلالة السقف', inPool: false };
  }
  if (pos.x >= -5.5 && pos.x <= 9.2 && pos.z >= -1.5 && pos.z <= 7.5) {
    return { en: 'Courtyard Terrace', ar: 'تراس الفناء والمسبح', inPool: false };
  }
  return { en: 'Outer Garden', ar: 'الحديقة الخارجية', inPool: false };
}

function detectGamepadKind(id: string): InputDeviceKind {
  const low = id.toLowerCase();
  if (low.includes('dualshock') || low.includes('dualsense') || low.includes('playstation') || low.includes('054c')) {
    return 'playstation';
  }
  return 'xbox';
}

export const Viewport3D = React.forwardRef<Viewport3DHandle, Viewport3DProps>(function Viewport3D(
  props,
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const [projection, setProjection] = useState<ProjectionMode>('perspective');
  const [navTool, setNavTool] = useState<'auto' | 'orbit' | 'pan'>('auto');
  const [cubeRotation, setCubeRotation] = useState<{ rx: number; ry: number }>({ rx: -22, ry: -38 });
  const [hoverInfo, setHoverInfo] = useState<{ label: string; slot: string; faceIdx: number } | null>(null);
  const [walkAimingDoor, setWalkAimingDoor] = useState(false);
  const [walkFlashlight, setWalkFlashlight] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [editingDimWall, setEditingDimWall] = useState<'north' | 'west' | 'east' | 'south' | null>(null);
  const [dimInputValue, setDimInputValue] = useState('');
  const [boxRect, setBoxRect] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const [circleCursor, setCircleCursor] = useState<{ x: number; y: number; radius: number } | null>(null);
  const [draggingSplit, setDraggingSplit] = useState(false);
  const [activeGuideLabels, setActiveGuideLabels] = useState<string[]>([]);
  const circleRadiusRef = useRef(46);

  const navToolRef = useRef(navTool);
  navToolRef.current = navTool;
  const projectionRef = useRef(projection);
  projectionRef.current = projection;
  const walkFlashRef = useRef(walkFlashlight);
  walkFlashRef.current = walkFlashlight;

  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    perspCam: THREE.PerspectiveCamera;
    orthoCam: THREE.OrthographicCamera;
    getActiveCam: () => THREE.PerspectiveCamera | THREE.OrthographicCamera;
    villa: VillaSceneRefs;
    customModelContainer: THREE.Group;
    customLightsGroup: THREE.Group;
    audioMarkersGroup: THREE.Group;
    hotspotMarkersGroup: THREE.Group;
    arrayGhostGroup: THREE.Group;
    snapGuidesGroup: THREE.Group;
    scatterGroup: THREE.Group;
    rainMesh: THREE.LineSegments;
    cloudsGroup: THREE.Group;
    dirLight: THREE.DirectionalLight;
    hemiLight: THREE.HemisphereLight;
    flashlight: THREE.SpotLight;
    clipPlanes: THREE.Plane[];
    hoverOverlay: THREE.Mesh;
    measureGroup: THREE.Group;
    cameraState: {
      pos: THREE.Vector3;
      target: THREE.Vector3;
      goalPos: THREE.Vector3 | null;
      goalTarget: THREE.Vector3 | null;
      yaw: number;
      pitch: number;
      zoomFov: number;
      smoothLookX: number;
      smoothLookY: number;
    };
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    adaptiveThrottleLevel: number;
    markInteraction: () => void;
    requestRender: () => void;
    syncCameras: () => void;
    syncOverrides: () => void;
    syncShading: () => void;
    syncScatter: () => void;
    syncFurniture: () => void;
    syncCustomLights: () => void;
    syncAudioAndHotspots: () => void;
    syncArrayGhosts: () => void;
    syncSnapGuides: () => void;
    syncEnvironment: () => void;
    syncSectionBox: () => void;
    syncNodeVisibility: () => void;
    syncMeasureVisuals: () => void;
    setViewDirection: (dir: [number, number, number]) => void;
    doorSlideProgress: number;
    tourProgress: number;
    furnitureMap: Map<string, { group: THREE.Group; meshes: THREE.Mesh[] }>;
    extraPaintableMeshes: THREE.Mesh[];
  } | null>(null);

  useImperativeHandle(ref, () => ({
    resetCameraHome() {
      const eng = engineRef.current;
      if (!eng) return;
      eng.cameraState.goalPos = new THREE.Vector3(11.2, 6.4, 12.6);
      eng.cameraState.goalTarget = new THREE.Vector3(0, 1.3, 0.2);
      eng.requestRender();
    },
    resetToSpawn() {
      const eng = engineRef.current;
      if (!eng) return;
      eng.cameraState.goalPos = null;
      eng.cameraState.goalTarget = null;
      eng.cameraState.pos.set(0.4, propsRef.current.eyeHeightM + 0.14, 4.4);
      eng.cameraState.yaw = Math.PI + 0.28;
      eng.cameraState.pitch = -0.04;
      const dirX = Math.sin(eng.cameraState.yaw) * Math.cos(eng.cameraState.pitch);
      const dirY = Math.sin(eng.cameraState.pitch);
      const dirZ = Math.cos(eng.cameraState.yaw) * Math.cos(eng.cameraState.pitch);
      eng.cameraState.target.set(
        eng.cameraState.pos.x + dirX * 4,
        eng.cameraState.pos.y + dirY * 4,
        eng.cameraState.pos.z + dirZ * 4,
      );
      eng.syncCameras();
      eng.requestRender();
    },
    teleportTo(x, z, levelId) {
      const eng = engineRef.current;
      if (!eng) return;
      const baseElev = levelId === 'level_1' ? 3.5 : 0.14;
      const y = baseElev + propsRef.current.eyeHeightM;
      eng.cameraState.goalPos = null;
      eng.cameraState.goalTarget = null;
      eng.cameraState.pos.set(x, y, z);
      const dirX = Math.sin(eng.cameraState.yaw) * Math.cos(eng.cameraState.pitch);
      const dirY = Math.sin(eng.cameraState.pitch);
      const dirZ = Math.cos(eng.cameraState.yaw) * Math.cos(eng.cameraState.pitch);
      eng.cameraState.target.set(x + dirX * 4, y + dirY * 4, z + dirZ * 4);
      eng.syncCameras();
      eng.requestRender();
    },
    flyToCamera(pos, target, fov) {
      const eng = engineRef.current;
      if (!eng) return;
      eng.cameraState.goalPos = new THREE.Vector3(...pos);
      eng.cameraState.goalTarget = new THREE.Vector3(...target);
      if (fov) {
        eng.perspCam.fov = fov;
        eng.perspCam.updateProjectionMatrix();
      }
      eng.requestRender();
    },
    focusNode(nodeId) {
      const eng = engineRef.current;
      if (!eng) return;
      const obj = eng.villa.nodeGroups.get(nodeId);
      if (!obj) return;
      const box = new THREE.Box3().setFromObject(obj);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      const dist = Math.max(3.5, size.length() * 1.35);
      eng.cameraState.goalTarget = center;
      eng.cameraState.goalPos = center.clone().add(new THREE.Vector3(dist * 0.7, dist * 0.45, dist * 0.7));
      eng.markInteraction();
      eng.requestRender();
    },
    focusSelected() {
      const eng = engineRef.current;
      if (!eng) return;
      const sel = propsRef.current.selectedTarget;
      let center: THREE.Vector3 | null = null;
      let dist = 4.5;
      if (sel.kind === 'furniture' && sel.furnitureId) {
        const entry = eng.furnitureMap.get(sel.furnitureId);
        if (entry) {
          const box = new THREE.Box3().setFromObject(entry.group);
          center = box.getCenter(new THREE.Vector3());
          dist = Math.max(2.6, box.getSize(new THREE.Vector3()).length() * 1.8);
        }
      } else if (sel.kind === 'light' && sel.lightId) {
        const lt = propsRef.current.customLights.find((l) => l.id === sel.lightId);
        if (lt) center = new THREE.Vector3(...lt.position);
      } else if (sel.kind === 'hotspot' && sel.hotspotId) {
        const hs = propsRef.current.hotspots.find((h) => h.id === sel.hotspotId);
        if (hs) center = new THREE.Vector3(...hs.position);
      } else if (sel.kind === 'audio' && sel.audioId) {
        const au = propsRef.current.audioEmitters.find((a) => a.id === sel.audioId);
        if (au) center = new THREE.Vector3(...au.position);
      } else if (sel.nodeId) {
        const obj = eng.villa.nodeGroups.get(sel.nodeId);
        if (obj) {
          const box = new THREE.Box3().setFromObject(obj);
          center = box.getCenter(new THREE.Vector3());
          dist = Math.max(3.4, box.getSize(new THREE.Vector3()).length() * 1.35);
        }
      }
      if (!center) {
        eng.cameraState.goalPos = new THREE.Vector3(11.6, 6.8, 12.8);
        eng.cameraState.goalTarget = new THREE.Vector3(0.4, 1.1, 0.2);
      } else {
        eng.cameraState.goalTarget = center;
        eng.cameraState.goalPos = center.clone().add(new THREE.Vector3(dist * 0.65, dist * 0.48, dist * 0.72));
      }
      eng.markInteraction();
      eng.requestRender();
    },
    getCurrentCamera() {
      const eng = engineRef.current;
      if (!eng) {
        return { position: [11.2, 6.4, 12.6], target: [0, 1.3, 0.2], fov: 46 };
      }
      const p = eng.cameraState.pos;
      const tgt = eng.cameraState.target;
      return {
        position: [Number(p.x.toFixed(2)), Number(p.y.toFixed(2)), Number(p.z.toFixed(2))],
        target: [Number(tgt.x.toFixed(2)), Number(tgt.y.toFixed(2)), Number(tgt.z.toFixed(2))],
        fov: Math.round(eng.perspCam.fov),
      };
    },
    captureSnapshotDataUrl(scale = 1, includeCredit = false) {
      const eng = engineRef.current;
      if (!eng) return null;
      const prevPR = eng.renderer.getPixelRatio();
      if (scale === 2 && !eng.isSoftwareGl) {
        eng.renderer.setPixelRatio(Math.min(3, prevPR * 2));
      }
      eng.renderer.render(eng.scene, eng.getActiveCam());
      const srcCanvas = eng.renderer.domElement;
      if (scale === 2 && !eng.isSoftwareGl) {
        eng.renderer.setPixelRatio(prevPR);
      }

      if (!includeCredit && scale === 1) {
        return srcCanvas.toDataURL('image/png');
      }

      const out = document.createElement('canvas');
      out.width = srcCanvas.width * (scale === 2 && eng.isSoftwareGl ? 2 : 1);
      out.height = srcCanvas.height * (scale === 2 && eng.isSoftwareGl ? 2 : 1);
      const ctx = out.getContext('2d');
      if (!ctx) return srcCanvas.toDataURL('image/png');
      ctx.drawImage(srcCanvas, 0, 0, out.width, out.height);

      if (includeCredit) {
        const pad = Math.round(out.width * 0.015);
        const fontSize = Math.max(13, Math.round(out.width * 0.012));
        ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
        const text = 'SADEEM · MIRVA V1.0';
        const metrics = ctx.measureText(text);
        const boxW = metrics.width + 20;
        const boxH = fontSize + 14;
        ctx.fillStyle = 'rgba(15, 20, 25, 0.78)';
        ctx.fillRect(out.width - boxW - pad, out.height - boxH - pad, boxW, boxH);
        ctx.strokeStyle = 'rgba(78, 182, 242, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(out.width - boxW - pad, out.height - boxH - pad, boxW, boxH);
        ctx.fillStyle = '#4EB6F2';
        ctx.fillText(text, out.width - boxW - pad + 10, out.height - pad - 8);
      }
      return out.toDataURL('image/png');
    },
    zoomToFit() {
      const eng = engineRef.current;
      if (!eng) return;
      eng.cameraState.goalPos = new THREE.Vector3(11.6, 6.8, 12.8);
      eng.cameraState.goalTarget = new THREE.Vector3(0.4, 1.1, 0.2);
      eng.requestRender();
    },
    async loadGlbFile(file: File) {
      const eng = engineRef.current;
      if (!eng) throw new Error('3D Viewport engine is not initialized.');
      const buffer = await file.arrayBuffer();
      const loader = new GLTFLoader();
      return new Promise((resolve, reject) => {
        loader.parse(
          buffer,
          '',
          (gltf) => {
            // Clear previous custom GLB
            while (eng.customModelContainer.children.length > 0) {
              eng.customModelContainer.remove(eng.customModelContainer.children[0]);
            }
            eng.extraPaintableMeshes.length = 0;

            const model = gltf.scene;
            const box = new THREE.Box3().setFromObject(model);
            const size = box.getSize(new THREE.Vector3());
            const maxDim = Math.max(size.x, size.y, size.z, 0.01);
            const targetSpan = maxDim > 24 || maxDim < 1.2 ? 9.5 / maxDim : 1.0;
            model.scale.setScalar(targetSpan);

            const scaledBox = new THREE.Box3().setFromObject(model);
            const center = scaledBox.getCenter(new THREE.Vector3());
            model.position.set(-center.x, -scaledBox.min.y + 0.14, -center.z);

            let meshCount = 0;
            let triCount = 0;
            model.traverse((child) => {
              if ((child as THREE.Mesh).isMesh) {
                const m = child as THREE.Mesh;
                meshCount++;
                const idxCount = m.geometry.index
                  ? m.geometry.index.count
                  : m.geometry.attributes.position?.count ?? 0;
                triCount += Math.round(idxCount / 3);
                m.castShadow = !eng.isSoftwareGl;
                m.receiveShadow = true;
                m.userData = {
                  paintable: true,
                  nodeId: m.name || `Imported_Mesh_${meshCount}`,
                  materialSlot: (Array.isArray(m.material) ? m.material[0]?.name : m.material?.name) || 'Imported_Slot',
                  islandId: `glb_island_${meshCount}`,
                  defaultMaterialId: 'polyhaven:smooth_ivory_plaster_1k',
                } satisfies PaintableMeshMeta;
                eng.extraPaintableMeshes.push(m);
              }
            });

            eng.customModelContainer.add(model);
            eng.cameraState.goalPos = new THREE.Vector3(10.5, 5.8, 11.5);
            eng.cameraState.goalTarget = new THREE.Vector3(0, 1.5, 0);
            eng.requestRender();
            resolve({ name: file.name, meshes: meshCount, triangles: triCount });
          },
          (err) => {
            reject(err instanceof Error ? err : new Error('Failed to parse GLB/GLTF model.'));
          },
        );
      });
    },
  }));

  // Mount Three.js renderer and scene ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch (err) {
      propsRef.current.onDiagnosticError(
        'SADEEM_WEBGL_INIT_01',
        'WebGL Initialization Failed',
        err instanceof Error ? err.message : 'Unable to initialize WebGL2 context.',
        'Enable hardware acceleration in browser settings or reload the workspace.',
      );
      setWebglLost(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const baseDpr = isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2);
    renderer.setPixelRatio(baseDpr * (propsRef.current.renderScale / 100));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;

    const rect = container.getBoundingClientRect();
    const initW = Math.max(320, rect.width || 960);
    const initH = Math.max(240, rect.height || 640);
    renderer.setSize(initW, initH);

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.setAttribute('data-testid', 'sadeem-webgl-canvas');
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#273749');
    scene.fog = new THREE.FogExp2('#273749', 0.015);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    pmremGenerator.dispose();

    const aspect = initW / initH;
    const perspCam = new THREE.PerspectiveCamera(46, aspect, 0.1, 180);
    const orthoFrustum = 14;
    const orthoCam = new THREE.OrthographicCamera(
      (-orthoFrustum * aspect) / 2,
      (orthoFrustum * aspect) / 2,
      orthoFrustum / 2,
      -orthoFrustum / 2,
      0.1,
      180,
    );

    const getActiveCam = () => (projectionRef.current === 'orthographic' ? orthoCam : perspCam);

    const hemiLight = new THREE.HemisphereLight('#B8D8F8', '#52493F', 0.82);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight('#FFE4C4', 2.2);
    dirLight.position.set(12, 14, 10);
    dirLight.castShadow = !isSoftwareGl;
    dirLight.shadow.mapSize.set(1024, 1024);
    dirLight.shadow.camera.left = -14;
    dirLight.shadow.camera.right = 14;
    dirLight.shadow.camera.top = 14;
    dirLight.shadow.camera.bottom = -14;
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 45;
    dirLight.shadow.bias = -0.0005;
    dirLight.shadow.normalBias = 0.02;
    scene.add(dirLight);

    const rimLight = new THREE.DirectionalLight('#8AC4F2', 0.45);
    rimLight.position.set(-12, 7, -10);
    scene.add(rimLight);

    const flashlight = new THREE.SpotLight('#FFF4E0', 0, 18, Math.PI / 5, 0.45, 1.5);
    scene.add(flashlight);
    scene.add(flashlight.target);

    const clipPlanes = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), 12),
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), 12),
      new THREE.Plane(new THREE.Vector3(0, 1, 0), 2),
      new THREE.Plane(new THREE.Vector3(0, -1, 0), 8),
      new THREE.Plane(new THREE.Vector3(0, 0, 1), 12),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), 12),
    ];

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const materialsById = new Map(propsRef.current.materials.map((m) => [m.id, m]));
    const villa = buildVillaScene(propsRef.current.sceneType, materialsById, maxAnisotropy, clipPlanes);
    scene.add(villa.root);

    // Phase 2 Dynamic Scene Containers
    const customModelContainer = new THREE.Group();
    customModelContainer.name = 'Custom_GLB_Container';
    scene.add(customModelContainer);

    const customLightsGroup = new THREE.Group();
    customLightsGroup.name = 'Custom_Lights_Group';
    scene.add(customLightsGroup);

    const audioMarkersGroup = new THREE.Group();
    audioMarkersGroup.name = 'Audio_Emitters_Group';
    scene.add(audioMarkersGroup);

    const hotspotMarkersGroup = new THREE.Group();
    hotspotMarkersGroup.name = 'Hotspots_Group';
    scene.add(hotspotMarkersGroup);

    const arrayGhostGroup = new THREE.Group();
    arrayGhostGroup.name = 'Array_Ghosts_Group';
    scene.add(arrayGhostGroup);

    const snapGuidesGroup = new THREE.Group();
    snapGuidesGroup.name = 'Snap_Guides_Group';
    scene.add(snapGuidesGroup);

    // Phase 3: InstancedMesh Scatter Foliage/Props Container (Godot MultiMeshInstance3D blueprint)
    const scatterGroup = new THREE.Group();
    scatterGroup.name = 'Scatter_MultiMesh_Group';
    scene.add(scatterGroup);

    // Phase 3: Non-destructive Shading Override Materials (Clay Solid + Blueprint Wireframe)
    const solidClayMat = new THREE.MeshStandardMaterial({
      color: '#CBD4DD',
      roughness: 0.86,
      metalness: 0.04,
      clippingPlanes: clipPlanes,
    });
    const wireframeMat = new THREE.MeshBasicMaterial({
      color: '#4EB6F2',
      wireframe: true,
      transparent: true,
      opacity: 0.88,
      clippingPlanes: clipPlanes,
    });

    // Lightweight Rain Streak Particle Field (Feature 21)
    const rainCount = 340;
    const rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 28;
      const ry = Math.random() * 12 + 0.5;
      const rz = (Math.random() - 0.5) * 26;
      rainPositions[i * 6] = rx;
      rainPositions[i * 6 + 1] = ry;
      rainPositions[i * 6 + 2] = rz;
      rainPositions[i * 6 + 3] = rx - 0.06;
      rainPositions[i * 6 + 4] = ry - 0.45;
      rainPositions[i * 6 + 5] = rz - 0.04;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMesh = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: '#B4D6F2', transparent: true, opacity: 0.42 }),
    );
    rainMesh.visible = false;
    scene.add(rainMesh);

    // Lightweight Overhead Clouds (Feature 21)
    const cloudsGroup = new THREE.Group();
    const cloudMat = new THREE.MeshBasicMaterial({
      color: '#EAF3FB',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let c = 0; c < 6; c++) {
      const cloud = new THREE.Mesh(new THREE.PlaneGeometry(14 + (c % 3) * 5, 7 + (c % 2) * 3), cloudMat);
      cloud.rotation.x = Math.PI / 2;
      cloud.position.set(-22 + c * 9, 16 + (c % 3) * 1.4, -18 + (c % 2) * 16);
      cloudsGroup.add(cloud);
    }
    scene.add(cloudsGroup);

    // Hover highlight face overlay
    const hoverOverlay = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({
        color: '#4EB6F2',
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide,
        depthTest: true,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      }),
    );
    hoverOverlay.visible = false;
    hoverOverlay.renderOrder = 10;
    scene.add(hoverOverlay);

    const measureGroup = new THREE.Group();
    measureGroup.renderOrder = 12;
    scene.add(measureGroup);

    const cameraState = {
      pos: new THREE.Vector3(11.2, 6.4, 12.6),
      target: new THREE.Vector3(0, 1.3, 0.2),
      goalPos: null as THREE.Vector3 | null,
      goalTarget: null as THREE.Vector3 | null,
      yaw: 0,
      pitch: 0,
      zoomFov: 46,
      smoothLookX: 0,
      smoothLookY: 0,
    };

    const syncCameras = () => {
      perspCam.position.copy(cameraState.pos);
      perspCam.lookAt(cameraState.target);
      orthoCam.position.copy(cameraState.pos);
      orthoCam.lookAt(cameraState.target);

      _vec3A.subVectors(cameraState.pos, cameraState.target).normalize();
      const ry = THREE.MathUtils.radToDeg(Math.atan2(_vec3A.x, _vec3A.z));
      const rx = THREE.MathUtils.radToDeg(-Math.asin(THREE.MathUtils.clamp(_vec3A.y, -0.99, 0.99)));
      setCubeRotation((prev) =>
        Math.abs(prev.rx - rx) > 0.7 || Math.abs(prev.ry - ry) > 0.7 ? { rx, ry } : prev,
      );
    };
    syncCameras();

    const furnitureMap = new Map<string, { group: THREE.Group; meshes: THREE.Mesh[] }>();
    const extraPaintableMeshes: THREE.Mesh[] = [];

    // Gamepad edge-trigger tracking
    const prevPadButtons: boolean[] = [];
    let connectedPadId: string | null = null;
    let simTime = 0;

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastFrameTime = performance.now();
    let lastInteractionTime = performance.now();
    let idleEcoActive = false;
    let fpsAccumulator = 0;
    let fpsFrames = 0;
    let lastTelemetryPush = 0;
    let disposed = false;

    const markInteraction = () => {
      lastInteractionTime = performance.now();
      idleEcoActive = false;
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 65);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const keysDown = new Set<string>();
    let rmbZoomHeld = false;

    const needsContinuousLoop = () => {
      const eng = engineRef.current;
      if (!eng) return false;
      if (cameraState.goalPos && cameraState.goalTarget) return true;
      const targetDoor = propsRef.current.doorOpen ? 1 : 0;
      if (Math.abs(eng.doorSlideProgress - targetDoor) > 0.005) return true;
      if (propsRef.current.tourPlaying) return true;
      if ((propsRef.current.studioMode === 'walk' || propsRef.current.playMode) && keysDown.size > 0) {
        return true;
      }
      if (connectedPadId) return true;
      if (!isSoftwareGl && propsRef.current.environment.weather.rain && eng.adaptiveThrottleLevel < 1) {
        return true;
      }
      if (!isSoftwareGl && propsRef.current.environment.weather.windStrength > 0.05) {
        return true;
      }
      if (
        !isSoftwareGl &&
        propsRef.current.environment.poolWaterRipples &&
        propsRef.current.sceneType === 'villa'
      ) {
        return true;
      }
      return false;
    };

    const triggerHaptic = (pad: Gamepad) => {
      if (!propsRef.current.inputBindings.gamepad.vibration) return;
      const act = (pad as unknown as {
        vibrationActuator?: { playEffect?: (t: string, p: Record<string, number>) => Promise<void> };
      }).vibrationActuator;
      act?.playEffect?.('dual-rumble', {
        startDelay: 0,
        duration: 60,
        weakMagnitude: 0.25,
        strongMagnitude: 0.35,
      })?.catch(() => {});
    };

    const stepSimulation = (dt: number) => {
      const eng = engineRef.current;
      if (!eng) return;
      simTime += dt;

      // 1. Smooth camera transition damping
      if (cameraState.goalPos && cameraState.goalTarget) {
        const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-7.5 * dt);
        cameraState.pos.lerp(cameraState.goalPos, alpha);
        cameraState.target.lerp(cameraState.goalTarget, alpha);
        if (
          cameraState.pos.distanceTo(cameraState.goalPos) < 0.03 &&
          cameraState.target.distanceTo(cameraState.goalTarget) < 0.03
        ) {
          cameraState.pos.copy(cameraState.goalPos);
          cameraState.target.copy(cameraState.goalTarget);
          cameraState.goalPos = null;
          cameraState.goalTarget = null;
        }
        syncCameras();
      }

      // 2. Smooth sliding grid door kinematics
      const targetDoor = propsRef.current.doorOpen ? 1 : 0;
      if (Math.abs(eng.doorSlideProgress - targetDoor) > 0.001) {
        const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-6.5 * dt);
        eng.doorSlideProgress = THREE.MathUtils.lerp(eng.doorSlideProgress, targetDoor, alpha);
        eng.villa.slidingDoorLeaf.position.x = THREE.MathUtils.lerp(-0.2, -2.55, eng.doorSlideProgress);
      }

      // 3. Pool water caustics drift
      if (propsRef.current.environment.poolWaterRipples && eng.villa.poolWaterMesh) {
        const wMat = eng.villa.poolWaterMesh.material as THREE.MeshStandardMaterial;
        if (wMat && wMat.map) {
          wMat.map.offset.x = (wMat.map.offset.x + dt * 0.035) % 1;
          wMat.map.offset.y = (wMat.map.offset.y + dt * 0.02) % 1;
        }
      }

      // 4. Weather animation: Rain streaks + Cloud drift + Outdoor Olive Foliage Wind Sway (Feature 21)
      const weather = propsRef.current.environment.weather;
      const rainAllowed = weather.rain && eng.adaptiveThrottleLevel < 1;
      rainMesh.visible = rainAllowed;
      if (rainAllowed) {
        const posAttr = rainMesh.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < rainCount; i++) {
          let y0 = posAttr.getY(i * 2) - dt * 11.5;
          if (y0 < 0.1) y0 = 12.2;
          posAttr.setY(i * 2, y0);
          posAttr.setY(i * 2 + 1, y0 - 0.45);
        }
        posAttr.needsUpdate = true;
      }

      if (weather.clouds > 0.02) {
        cloudsGroup.visible = true;
        cloudsGroup.children.forEach((cl, idx) => {
          cl.position.x += dt * (0.28 + idx * 0.05) * (0.4 + weather.windStrength);
          if (cl.position.x > 26) cl.position.x = -26;
        });
      } else {
        cloudsGroup.visible = false;
      }

      if (weather.windStrength > 0.02) {
        const oliveObj = eng.villa.nodeGroups.get('Courtyard_Olive_Feature');
        if (oliveObj) {
          oliveObj.rotation.z = Math.sin(simTime * 2.1) * 0.028 * weather.windStrength;
          oliveObj.rotation.x = Math.cos(simTime * 1.6) * 0.018 * weather.windStrength;
        }
      }

      // 5. Cinematic Path3D Drone Tour
      if (propsRef.current.tourPlaying && propsRef.current.savedCameras.length >= 2) {
        const cams = propsRef.current.savedCameras;
        eng.tourProgress = (eng.tourProgress + dt * 0.08) % 1;
        const posCurve = new THREE.CatmullRomCurve3(
          cams.map((c) => new THREE.Vector3(...c.position)),
          true,
        );
        const tgtCurve = new THREE.CatmullRomCurve3(
          cams.map((c) => new THREE.Vector3(...c.target)),
          true,
        );
        posCurve.getPointAt(eng.tourProgress, cameraState.pos);
        tgtCurve.getPointAt(eng.tourProgress, cameraState.target);
        syncCameras();
      }

      // 6. Real Browser Gamepad API Polling (Feature 2)
      let padMoveX = 0;
      let padMoveZ = 0;
      let padSprint = false;
      let padJump = false;
      let padCrouch = false;
      let padZoom = false;

      if (navigator.getGamepads) {
        const pads = navigator.getGamepads();
        const pad = Array.from(pads).find((p) => p && p.connected) ?? null;
        if (pad) {
          const gpCfg = propsRef.current.inputBindings.gamepad;
          const dz = gpCfg.deadzone;
          const applyDz = (v: number) => (Math.abs(v) < dz ? 0 : (v - Math.sign(v) * dz) / (1 - dz));

          padMoveX = applyDz(pad.axes[0] ?? 0);
          padMoveZ = applyDz(pad.axes[1] ?? 0);
          const rawLookX = applyDz(pad.axes[2] ?? 0);
          const rawLookY = applyDz(pad.axes[3] ?? 0);

          const smooth = gpCfg.lookSmoothing;
          cameraState.smoothLookX = THREE.MathUtils.lerp(rawLookX, cameraState.smoothLookX, smooth);
          cameraState.smoothLookY = THREE.MathUtils.lerp(rawLookY, cameraState.smoothLookY, smooth);

          if (Math.abs(cameraState.smoothLookX) > 0.01 || Math.abs(cameraState.smoothLookY) > 0.01) {
            const lookSens = 2.1 * gpCfg.sensitivity * dt;
            cameraState.yaw -= cameraState.smoothLookX * lookSens * (gpCfg.invertX ? -1 : 1);
            cameraState.pitch = THREE.MathUtils.clamp(
              cameraState.pitch - cameraState.smoothLookY * lookSens * (gpCfg.invertY ? -1 : 1),
              -1.15,
              1.15,
            );
            propsRef.current.onGamepadStateChange({
              connectedName: pad.id,
              activeDevice: detectGamepadKind(pad.id),
            });
          }

          const isDown = (idx: number) => Boolean(pad.buttons[idx]?.pressed);
          const justPressed = (idx: number) => isDown(idx) && !prevPadButtons[idx];

          padJump = isDown(0); // A / Cross
          padCrouch = isDown(1); // B / Circle
          padSprint = isDown(10); // L3
          padZoom = (pad.buttons[6]?.value ?? 0) > 0.35; // LT / L2

          if (justPressed(2)) {
            // X / Square -> Interact Door
            propsRef.current.onToggleDoor();
            triggerHaptic(pad);
          }
          if (justPressed(3)) {
            // Y / Triangle -> Cycle Lighting
            propsRef.current.onCycleLighting();
          }
          if (justPressed(4)) {
            // LB / L1 -> Toggle Walk / Fly
            propsRef.current.onToggleWalkFly();
          }
          if (justPressed(5)) {
            // RB / R1 -> Flashlight
            setWalkFlashlight((v) => !v);
          }
          if (justPressed(9)) {
            // Start / Options -> Pause Menu
            if (propsRef.current.playMode) propsRef.current.onRequestPlayPause();
          }

          for (let i = 0; i < pad.buttons.length; i++) {
            prevPadButtons[i] = isDown(i);
          }
        }
      }

      // 7. Walkthrough / Play Mode First-Person Movement (WASD + Gamepad + Pool Buoyancy)
      const inFirstPerson =
        (propsRef.current.studioMode === 'walk' || propsRef.current.playMode) &&
        !propsRef.current.playPauseOpen &&
        !propsRef.current.tourPlaying;

      if (inFirstPerson) {
        const sprint =
          keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || padSprint ? 2.1 : 1.0;
        const zone = classifyZone(cameraState.pos);
        const speed = (zone.inPool ? 2.3 : 3.4) * sprint * dt;
        _forward.subVectors(cameraState.target, cameraState.pos);
        if (!propsRef.current.walkFlyMode) _forward.y = 0;
        if (_forward.lengthSq() > 0.0001) _forward.normalize();
        _right.crossVectors(_forward, THREE.Object3D.DEFAULT_UP).normalize();

        let moved = false;
        if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) {
          cameraState.pos.addScaledVector(_forward, speed);
          moved = true;
        }
        if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) {
          cameraState.pos.addScaledVector(_forward, -speed);
          moved = true;
        }
        if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) {
          cameraState.pos.addScaledVector(_right, speed);
          moved = true;
        }
        if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) {
          cameraState.pos.addScaledVector(_right, -speed);
          moved = true;
        }
        if (Math.abs(padMoveZ) > 0.01) {
          cameraState.pos.addScaledVector(_forward, -padMoveZ * speed);
          moved = true;
        }
        if (Math.abs(padMoveX) > 0.01) {
          cameraState.pos.addScaledVector(_right, padMoveX * speed);
          moved = true;
        }
        if (keysDown.has('Space') || padJump) {
          cameraState.pos.y += speed * 0.9;
          moved = true;
        }
        if (keysDown.has('KeyC') || padCrouch) {
          cameraState.pos.y = Math.max(zone.inPool ? -0.55 : 0.85, cameraState.pos.y - speed * 0.9);
          moved = true;
        }
        if (!propsRef.current.walkFlyMode && !keysDown.has('Space') && !keysDown.has('KeyC') && !padJump && !padCrouch) {
          const targetEye = zone.inPool ? 0.58 : propsRef.current.eyeHeightM + 0.14;
          cameraState.pos.y = THREE.MathUtils.lerp(cameraState.pos.y, targetEye, 0.18);
        }

        cameraState.pos.x = THREE.MathUtils.clamp(cameraState.pos.x, -12, 13);
        cameraState.pos.z = THREE.MathUtils.clamp(cameraState.pos.z, -9, 13);

        const dirX = Math.sin(cameraState.yaw) * Math.cos(cameraState.pitch);
        const dirY = Math.sin(cameraState.pitch);
        const dirZ = Math.cos(cameraState.yaw) * Math.cos(cameraState.pitch);
        cameraState.target.set(
          cameraState.pos.x + dirX * 4,
          cameraState.pos.y + dirY * 4,
          cameraState.pos.z + dirZ * 4,
        );

        const goalFov = rmbZoomHeld || padZoom ? 26 : 52;
        if (Math.abs(perspCam.fov - goalFov) > 0.2) {
          perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, goalFov, 0.2);
          perspCam.updateProjectionMatrix();
        }

        flashlight.intensity = walkFlashRef.current ? 4.2 : 0;
        flashlight.position.copy(cameraState.pos);
        flashlight.target.position.copy(cameraState.target);

        if (moved || Math.abs(cameraState.smoothLookX) > 0.01 || Math.abs(cameraState.smoothLookY) > 0.01) {
          syncCameras();
        }
      } else {
        flashlight.intensity = 0;
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.1, (now - lastFrameTime) / 1000);
        lastFrameTime = now;

        stepSimulation(dt);
        renderer.render(scene, getActiveCam());

        fpsFrames++;
        fpsAccumulator += dt;
        if (now - lastTelemetryPush > 650) {
          const avgFps = fpsAccumulator > 0 ? Math.round(fpsFrames / fpsAccumulator) : 60;
          fpsFrames = 0;
          fpsAccumulator = 0;
          lastTelemetryPush = now;
          const clampedFps = Math.min(120, Math.max(1, isSoftwareGl ? Math.min(avgFps, 30) : avgFps));

          // Feature 29: Adaptive FPS Guard
          if (engineRef.current && propsRef.current.adaptiveFpsGuard && !isSoftwareGl) {
            const nextLevel = computeAdaptiveQualityStep(
              clampedFps,
              propsRef.current.adaptiveFpsTarget,
              engineRef.current.adaptiveThrottleLevel,
            );
            if (nextLevel !== engineRef.current.adaptiveThrottleLevel) {
              engineRef.current.adaptiveThrottleLevel = nextLevel;
              const scaleFactor = nextLevel >= 4 ? 0.75 : propsRef.current.renderScale / 100;
              renderer.setPixelRatio(baseDpr * scaleFactor);
              dirLight.castShadow = !isSoftwareGl && nextLevel < 3;
            }
          }

          const info = renderer.info;
          const matCount = propsRef.current.materials.length;
          const approxVram = Math.round(145 + info.memory.textures * 5.2 + matCount * 1.4);
          const zone = classifyZone(cameraState.pos);
          const lookVec = _vec3B.subVectors(cameraState.target, cameraState.pos);
          const yawDeg = THREE.MathUtils.radToDeg(Math.atan2(lookVec.x, -lookVec.z));

          propsRef.current.onTelemetry({
            fps: idleEcoActive ? Math.min(12, clampedFps) : clampedFps,
            vramMb: approxVram,
            triangles: info.render.triangles,
            drawCalls: info.render.calls,
            isSoftwareGl,
            cameraPos: [
              Number(cameraState.pos.x.toFixed(2)),
              Number(cameraState.pos.y.toFixed(2)),
              Number(cameraState.pos.z.toFixed(2)),
            ],
            cameraYawDeg: Math.round(yawDeg),
            inPool: zone.inPool,
            zoneLabelEn: zone.en,
            zoneLabelAr: zone.ar,
            adaptiveThrottleLevel: engineRef.current?.adaptiveThrottleLevel ?? 0,
            idleEcoActive,
          });
        }

        const idleSec = propsRef.current.idleThrottleSec;
        const inActiveWalk =
          propsRef.current.playMode ||
          propsRef.current.studioMode === 'walk' ||
          propsRef.current.tourPlaying;
        idleEcoActive =
          !inActiveWalk &&
          idleSec > 0 &&
          performance.now() - lastInteractionTime > idleSec * 1000;

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsContinuousLoop()) {
            if (idleEcoActive) {
              frameId = window.setTimeout(() => requestRender(), 84); // ~12 FPS Eco Saver
            } else {
              requestRender();
            }
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    // =========================================================================
    // Scene Synchronizers
    // =========================================================================
    const syncOverrides = () => {
      const matLookup = new Map(propsRef.current.materials.map((m) => [m.id, m]));
      const overrides = propsRef.current.materialOverrides;
      const wet = propsRef.current.environment.weather.wetGroundSheen;

      const allMeshes = [
        ...villa.paintableMeshes,
        ...extraPaintableMeshes,
        ...Array.from(furnitureMap.values()).flatMap((entry) => entry.meshes),
      ];

      for (const mesh of allMeshes) {
        const meta = mesh.userData as PaintableMeshMeta;
        if (!meta?.paintable) continue;
        const defaultMatDef = matLookup.get(meta.defaultMaterialId) ?? propsRef.current.materials[0];
        const isExteriorGround = meta.nodeId === 'Courtyard_Terrace_Deck';

        if (Array.isArray(mesh.material)) {
          for (let faceIdx = 0; faceIdx < mesh.material.length; faceIdx++) {
            const ov = resolveOverrideForFace(overrides, meta.nodeId, faceIdx, meta.islandId);
            const targetMatDef = (ov && matLookup.get(ov.materialId)) || defaultMatDef;
            const oldMat = mesh.material[faceIdx];
            const nextMat = buildThreeMaterial(targetMatDef, maxAnisotropy, clipPlanes, ov ?? undefined);
            if (wet && isExteriorGround) nextMat.roughness = Math.min(nextMat.roughness, 0.18);
            mesh.material[faceIdx] = nextMat;
            oldMat.dispose();
          }
        } else {
          const ov = resolveOverrideForFace(overrides, meta.nodeId, 0, meta.islandId);
          const targetMatDef = (ov && matLookup.get(ov.materialId)) || defaultMatDef;
          const oldMat = mesh.material as THREE.Material;
          const nextMat = buildThreeMaterial(targetMatDef, maxAnisotropy, clipPlanes, ov ?? undefined);
          if (wet && isExteriorGround) nextMat.roughness = Math.min(nextMat.roughness, 0.18);
          mesh.material = nextMat;
          oldMat.dispose();
        }
      }
      syncShading();
      requestRender();
    };

    // Phase 3: Shading Mode & X-Ray / Backface Culling Synchronizer (Feature 1)
    const syncShading = () => {
      const sh = propsRef.current.shading;
      const side = sh.backfaceCulling ? THREE.FrontSide : THREE.DoubleSide;

      if (sh.mode === 'wireframe') {
        wireframeMat.opacity = sh.xray ? 0.44 : 0.88;
        wireframeMat.side = side;
        scene.overrideMaterial = wireframeMat;
      } else if (sh.mode === 'solid') {
        solidClayMat.transparent = sh.xray;
        solidClayMat.opacity = sh.xray ? 0.42 : 1;
        solidClayMat.side = side;
        solidClayMat.needsUpdate = true;
        scene.overrideMaterial = solidClayMat;
      } else {
        scene.overrideMaterial = null;
        dirLight.castShadow = !isSoftwareGl && sh.mode === 'rendered';
        const allMeshes = [
          ...villa.paintableMeshes,
          ...extraPaintableMeshes,
          ...Array.from(furnitureMap.values()).flatMap((entry) => entry.meshes),
        ];
        for (const mesh of allMeshes) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) {
            const std = m as THREE.MeshStandardMaterial;
            if (!std) continue;
            if (std.userData.baseOpacity === undefined) {
              std.userData.baseOpacity = std.opacity;
              std.userData.baseTransparent = std.transparent;
            }
            if (sh.xray) {
              std.transparent = true;
              std.opacity = Math.min(std.userData.baseOpacity, 0.42);
            } else {
              std.transparent = Boolean(std.userData.baseTransparent);
              std.opacity = Number(std.userData.baseOpacity ?? 1);
            }
            std.side = side;
            std.needsUpdate = true;
          }
        }
      }
      requestRender();
    };

    // Phase 3: InstancedMesh Scatter Synchronizer (Feature 4 — Godot MultiMeshInstance3D)
    const syncScatter = () => {
      while (scatterGroup.children.length > 0) {
        const child = scatterGroup.children[0] as THREE.InstancedMesh;
        scatterGroup.remove(child);
        child.geometry?.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else (child.material as THREE.Material)?.dispose();
      }
      const list = propsRef.current.scatterInstances;
      if (list.length === 0) {
        requestRender();
        return;
      }

      const byAsset = new Map<ScatterAssetId, ScatterInstance[]>();
      for (const inst of list) {
        const arr = byAsset.get(inst.assetId) ?? [];
        arr.push(inst);
        byAsset.set(inst.assetId, arr);
      }

      const dummy = new THREE.Object3D();
      for (const [assetId, groupItems] of byAsset.entries()) {
        const def = SCATTER_ASSETS.find((a) => a.id === assetId);
        let geo: THREE.BufferGeometry;
        let yOffset = 0.12;
        if (assetId === 'shrub') {
          geo = new THREE.DodecahedronGeometry(0.24, 1);
          yOffset = 0.18;
        } else if (assetId === 'grass_tuft') {
          geo = new THREE.ConeGeometry(0.14, 0.34, 6);
          yOffset = 0.16;
        } else if (assetId === 'pebble') {
          geo = new THREE.IcosahedronGeometry(0.09, 0);
          yOffset = 0.04;
        } else if (assetId === 'book_stack') {
          geo = new THREE.BoxGeometry(0.24, 0.08, 0.18);
          yOffset = 0.04;
        } else {
          geo = new THREE.CylinderGeometry(0.12, 0.09, 0.22, 10);
          yOffset = 0.11;
        }

        const mat = new THREE.MeshStandardMaterial({
          color: def?.color ?? '#4B774B',
          roughness: assetId === 'pebble' ? 0.78 : 0.65,
          metalness: 0.04,
          clippingPlanes: clipPlanes,
        });

        const im = new THREE.InstancedMesh(geo, mat, groupItems.length);
        im.castShadow = !isSoftwareGl;
        im.receiveShadow = true;
        groupItems.forEach((inst, idx) => {
          dummy.position.set(
            inst.position[0],
            inst.position[1] + yOffset * inst.scale,
            inst.position[2],
          );
          dummy.rotation.set(0, THREE.MathUtils.degToRad(inst.yawDeg), 0);
          dummy.scale.setScalar(inst.scale);
          dummy.updateMatrix();
          im.setMatrixAt(idx, dummy.matrix);
        });
        im.instanceMatrix.needsUpdate = true;
        scatterGroup.add(im);
      }
      requestRender();
    };

    const syncFurniture = () => {
      const matLookup = new Map(propsRef.current.materials.map((m) => [m.id, m]));
      const catalogLookup = new Map(propsRef.current.furnitureCatalog.map((c) => [c.id, c]));
      const desiredIds = new Set(propsRef.current.placedFurniture.map((f) => f.id));

      for (const [id, entry] of furnitureMap.entries()) {
        if (!desiredIds.has(id)) {
          villa.furnitureContainer.remove(entry.group);
          furnitureMap.delete(id);
        }
      }

      const levelVis = new Map(propsRef.current.levels.map((l) => [l.id, l.visible]));
      const isoLevel = propsRef.current.isolatedLevelId;
      const localView = propsRef.current.localViewActive;
      const sel = propsRef.current.selectedTarget;
      const multiIds = propsRef.current.multiSelectedIds;

      for (const item of propsRef.current.placedFurniture) {
        const lvl = item.levelId ?? 'level_0';
        const levelShown = isoLevel ? lvl === isoLevel : levelVis.get(lvl) ?? true;
        const localAllowed =
          !localView ||
          (sel.kind === 'furniture' && sel.furnitureId === item.id) ||
          multiIds.includes(item.id);
        const existing = furnitureMap.get(item.id);
        if (existing) {
          existing.group.position.set(...item.position);
          existing.group.rotation.set(
            THREE.MathUtils.degToRad(item.rotationDeg[0]),
            THREE.MathUtils.degToRad(item.rotationDeg[1]),
            THREE.MathUtils.degToRad(item.rotationDeg[2]),
          );
          existing.group.scale.set(...item.scale);
          existing.group.visible = item.visible && levelShown && localAllowed;
        } else {
          const cat = catalogLookup.get(item.catalogId);
          if (!cat) continue;
          const built = buildPlacedFurnitureGroup(item, cat, matLookup, maxAnisotropy, clipPlanes);
          built.group.position.set(...item.position);
          built.group.rotation.set(
            THREE.MathUtils.degToRad(item.rotationDeg[0]),
            THREE.MathUtils.degToRad(item.rotationDeg[1]),
            THREE.MathUtils.degToRad(item.rotationDeg[2]),
          );
          built.group.scale.set(...item.scale);
          built.group.visible = item.visible && levelShown && localAllowed;
          villa.furnitureContainer.add(built.group);
          furnitureMap.set(item.id, built);
        }
      }
      requestRender();
    };

    // Feature 19: Dynamic Placed Custom Lights
    const syncCustomLights = () => {
      while (customLightsGroup.children.length > 0) {
        customLightsGroup.remove(customLightsGroup.children[0]);
      }
      const preset = propsRef.current.environment.preset;
      const isNightOrEve = preset === 'evening' || preset === 'night';
      const hideHelpers = propsRef.current.playMode || propsRef.current.cleanCapture;

      for (const lt of propsRef.current.customLights) {
        if (!lt.enabled) continue;
        const activeByTime = !lt.autoDayNight || isNightOrEve;
        const colorHex = lt.useHexTint ? lt.hexTint : kelvinToHex(lt.colorTempK);
        const effIntensity = activeByTime ? lt.intensity : 0.1;

        const grp = new THREE.Group();
        grp.position.set(...lt.position);

        if (lt.kind === 'spot') {
          const spot = new THREE.SpotLight(
            colorHex,
            effIntensity * 2.2,
            lt.rangeM,
            THREE.MathUtils.degToRad(lt.coneAngleDeg),
            0.45,
            1.6,
          );
          spot.castShadow = !isSoftwareGl && lt.castShadow;
          spot.target.position.set(lt.position[0], 0, lt.position[2]);
          grp.add(spot);
          customLightsGroup.add(spot.target);
        } else {
          const pt = new THREE.PointLight(colorHex, effIntensity * 1.4, lt.rangeM, 1.7);
          pt.castShadow = !isSoftwareGl && lt.castShadow;
          grp.add(pt);
        }

        // Architectural fixture mesh (selectable in Studio)
        const isSel = propsRef.current.selectedTarget.kind === 'light' && propsRef.current.selectedTarget.lightId === lt.id;
        const fixtureGeo =
          lt.kind === 'bollard'
            ? new THREE.CylinderGeometry(0.08, 0.1, 0.72, 12)
            : lt.kind === 'cove_led'
              ? new THREE.BoxGeometry(1.4, 0.05, 0.06)
              : new THREE.SphereGeometry(0.11, 12, 12);
        const fixtureMat = new THREE.MeshStandardMaterial({
          color: '#2A3440',
          emissive: colorHex,
          emissiveIntensity: activeByTime ? 1.8 : 0.2,
          roughness: 0.35,
        });
        const fixture = new THREE.Mesh(fixtureGeo, fixtureMat);
        fixture.userData = { selectableLightId: lt.id };
        grp.add(fixture);

        if (!hideHelpers && isSel) {
          const ring = new THREE.Mesh(
            new THREE.RingGeometry(0.24, 0.3, 24),
            new THREE.MeshBasicMaterial({ color: '#4EB6F2', side: THREE.DoubleSide }),
          );
          ring.rotation.x = -Math.PI / 2;
          grp.add(ring);
        }

        customLightsGroup.add(grp);
      }
      requestRender();
    };

    // Features 23 & 24: Spatial Audio Range Spheres + Architectural Hotspot Pins
    const syncAudioAndHotspots = () => {
      while (audioMarkersGroup.children.length > 0) {
        audioMarkersGroup.remove(audioMarkersGroup.children[0]);
      }
      while (hotspotMarkersGroup.children.length > 0) {
        hotspotMarkersGroup.remove(hotspotMarkersGroup.children[0]);
      }
      const showAuthoringMarkers = !propsRef.current.playMode && !propsRef.current.cleanCapture;

      if (showAuthoringMarkers) {
        for (const em of propsRef.current.audioEmitters) {
          if (!em.enabled) continue;
          const isSel =
            propsRef.current.selectedTarget.kind === 'audio' &&
            propsRef.current.selectedTarget.audioId === em.id;
          const grp = new THREE.Group();
          grp.position.set(...em.position);

          const core = new THREE.Mesh(
            new THREE.OctahedronGeometry(isSel ? 0.18 : 0.11, 0),
            new THREE.MeshBasicMaterial({ color: isSel ? '#4EB6F2' : '#22C55E' }),
          );
          core.userData = { selectableAudioId: em.id };
          grp.add(core);

          if (isSel) {
            const wire = new THREE.Mesh(
              new THREE.SphereGeometry(Math.min(10, em.maxDistanceM * 0.35), 14, 10),
              new THREE.MeshBasicMaterial({
                color: '#4EB6F2',
                wireframe: true,
                transparent: true,
                opacity: 0.28,
              }),
            );
            grp.add(wire);
          }
          audioMarkersGroup.add(grp);
        }
      }

      // Architectural Hotspots visible in both Studio & Play Mode (hidden only in Clean Capture)
      if (!propsRef.current.cleanCapture) {
        for (const hs of propsRef.current.hotspots) {
          const isSel =
            propsRef.current.selectedTarget.kind === 'hotspot' &&
            propsRef.current.selectedTarget.hotspotId === hs.id;
          const pin = new THREE.Mesh(
            new THREE.OctahedronGeometry(isSel ? 0.18 : 0.12, 0),
            new THREE.MeshBasicMaterial({ color: '#4EB6F2' }),
          );
          pin.position.set(...hs.position);
          pin.userData = { selectableHotspotId: hs.id };
          hotspotMarkersGroup.add(pin);
        }
      }
      requestRender();
    };

    // Feature 17: Regular Linear Array Copy Ghost Preview
    const syncArrayGhosts = () => {
      while (arrayGhostGroup.children.length > 0) {
        arrayGhostGroup.remove(arrayGhostGroup.children[0]);
      }
      const cfg = propsRef.current.arrayPreview;
      if (!cfg || !cfg.active) {
        requestRender();
        return;
      }
      const src = propsRef.current.placedFurniture.find((f) => f.id === cfg.sourceFurnitureId);
      if (!src) return;
      const copies = generateArrayCopies(
        src,
        cfg.count,
        cfg.spacingM,
        cfg.axis,
        cfg.fitTotalDistance,
        cfg.totalDistanceM,
      );
      const ghostMat = new THREE.MeshBasicMaterial({
        color: '#4EB6F2',
        transparent: true,
        opacity: 0.34,
        wireframe: false,
      });
      for (const c of copies) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.72, 0.76), ghostMat);
        box.position.set(c.position[0], c.position[1] + 0.36, c.position[2]);
        box.rotation.y = THREE.MathUtils.degToRad(c.rotationDeg[1]);
        arrayGhostGroup.add(box);
      }
      requestRender();
    };

    // Feature 12 + Phase 3 Feature 9: Magnetic Snap & Smart Alignment Guides in 3D
    const syncSnapGuides = () => {
      while (snapGuidesGroup.children.length > 0) {
        snapGuidesGroup.remove(snapGuidesGroup.children[0]);
      }
      if (propsRef.current.playMode || propsRef.current.cleanCapture) {
        setActiveGuideLabels([]);
        requestRender();
        return;
      }
      const sel = propsRef.current.selectedTarget;
      const multiIds = propsRef.current.multiSelectedIds;

      // Highlight multi-selected furniture rings
      for (const id of multiIds) {
        const it = propsRef.current.placedFurniture.find((f) => f.id === id);
        if (!it) continue;
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.48, 0.56, 24),
          new THREE.MeshBasicMaterial({ color: '#4EB6F2', transparent: true, opacity: 0.78, side: THREE.DoubleSide }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(it.position[0], it.position[1] + 0.02, it.position[2]);
        snapGuidesGroup.add(ring);
      }

      if (sel.kind === 'furniture' && sel.furnitureId && propsRef.current.snapConfig.enabled) {
        const item = propsRef.current.placedFurniture.find((f) => f.id === sel.furnitureId);
        if (item) {
          const [x, y, z] = item.position;
          const clr = computeTemporaryClearances(item.position, 0.42, 0.42);
          const lineMat = new THREE.LineBasicMaterial({
            color: '#4EB6F2',
            transparent: true,
            opacity: 0.7,
            depthTest: false,
          });
          const northPts = [new THREE.Vector3(x, y + 0.25, z), new THREE.Vector3(x, y + 0.25, z - clr.distNorthM)];
          const westPts = [new THREE.Vector3(x, y + 0.25, z), new THREE.Vector3(x - clr.distWestM, y + 0.25, z)];
          snapGuidesGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(northPts), lineMat));
          snapGuidesGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(westPts), lineMat));

          // Phase 3 Smart Alignment Guides (Center Align #4EB6F2 + Equal Spacing #E879A6)
          const others = propsRef.current.placedFurniture.filter((f) => f.id !== item.id && f.visible);
          const guides = computeSmartAlignmentGuides(item, others);
          setActiveGuideLabels(guides.map((g) => g.label));
          for (const g of guides) {
            const gMat = new THREE.LineBasicMaterial({
              color: g.kind === 'equal_spacing' ? '#E879A6' : '#4EB6F2',
              transparent: true,
              opacity: 0.92,
              depthTest: false,
            });
            snapGuidesGroup.add(
              new THREE.Line(
                new THREE.BufferGeometry().setFromPoints([
                  new THREE.Vector3(...g.from),
                  new THREE.Vector3(...g.to),
                ]),
                gMat,
              ),
            );
          }

          const pad = new THREE.Mesh(
            new THREE.RingGeometry(0.45, 0.52, 24),
            new THREE.MeshBasicMaterial({ color: '#4EB6F2', transparent: true, opacity: 0.65, side: THREE.DoubleSide }),
          );
          pad.rotation.x = -Math.PI / 2;
          pad.position.set(x, y + 0.015, z);
          snapGuidesGroup.add(pad);
        } else {
          setActiveGuideLabels([]);
        }
      } else {
        setActiveGuideLabels([]);
      }
      requestRender();
    };

    const syncEnvironment = () => {
      const env = propsRef.current.environment;
      const az = THREE.MathUtils.degToRad(env.sunAzimuthDeg);
      const el = THREE.MathUtils.degToRad(Math.max(4, env.sunElevationDeg));
      const radius = 22;
      dirLight.position.set(
        Math.cos(el) * Math.sin(az) * radius,
        Math.sin(el) * radius,
        Math.cos(el) * Math.cos(az) * radius,
      );

      const fogDensity = 0.008 + env.weather.fog * 0.036;
      cloudMat.opacity = env.weather.clouds * 0.34;

      if (env.preset === 'morning') {
        scene.background = new THREE.Color('#CBE2F5');
        scene.fog = new THREE.FogExp2('#CBE2F5', fogDensity);
        dirLight.color.set('#FFD8B5');
        dirLight.intensity = 2.4;
        hemiLight.color.set('#DCEEFF');
        hemiLight.groundColor.set('#6E6458');
        hemiLight.intensity = 0.88;
        villa.coveLight.intensity = 0.7;
        villa.poolLight.intensity = 0.8;
      } else if (env.preset === 'day') {
        scene.background = new THREE.Color('#B5D5F0');
        scene.fog = new THREE.FogExp2('#B5D5F0', fogDensity);
        dirLight.color.set('#FFF7E8');
        dirLight.intensity = 2.75;
        hemiLight.color.set('#D8ECFF');
        hemiLight.groundColor.set('#6E6254');
        hemiLight.intensity = 0.98;
        villa.coveLight.intensity = 0.4;
        villa.poolLight.intensity = 0.55;
      } else if (env.preset === 'evening') {
        scene.background = new THREE.Color('#1E2D40');
        scene.fog = new THREE.FogExp2('#1E2D40', fogDensity + 0.003);
        dirLight.color.set('#FFB46E');
        dirLight.intensity = 2.35;
        hemiLight.color.set('#84AED8');
        hemiLight.groundColor.set('#44392F');
        hemiLight.intensity = 0.62;
        villa.coveLight.intensity = 2.6;
        villa.poolLight.intensity = 2.8;
      } else {
        scene.background = new THREE.Color('#0B1320');
        scene.fog = new THREE.FogExp2('#0B1320', fogDensity + 0.006);
        dirLight.color.set('#7DA7D9');
        dirLight.intensity = 0.48;
        hemiLight.color.set('#3A557A');
        hemiLight.groundColor.set('#181B20');
        hemiLight.intensity = 0.38;
        villa.coveLight.intensity = 3.5;
        villa.poolLight.intensity = 4.0;
      }

      renderer.toneMapping =
        env.tonemap === 'AgX' ? THREE.AgXToneMapping : THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = env.exposure;
      syncCustomLights();
      requestRender();
    };

    const syncSectionBox = () => {
      const sb = propsRef.current.sectionBox;
      if (sb.enabled) {
        clipPlanes[0].constant = -sb.min[0];
        clipPlanes[1].constant = sb.max[0];
        clipPlanes[2].constant = -sb.min[1];
        clipPlanes[3].constant = sb.max[1];
        clipPlanes[4].constant = -sb.min[2];
        clipPlanes[5].constant = sb.max[2];
      } else {
        clipPlanes.forEach((p) => (p.constant = 999));
      }
      requestRender();
    };

    // Feature 16 + Phase 3 Local View (/): Level & Node Isolation
    const syncNodeVisibility = () => {
      const isolatedNode = propsRef.current.isolatedNodeId;
      const isoLevel = propsRef.current.isolatedLevelId;
      const localView = propsRef.current.localViewActive;
      const sel = propsRef.current.selectedTarget;
      const levelVis = new Map(propsRef.current.levels.map((l) => [l.id, l.visible]));

      for (const node of propsRef.current.sceneNodes) {
        const obj = villa.nodeGroups.get(node.id);
        if (!obj) continue;
        const lvl = node.levelId ?? 'level_0';
        const levelShown = isoLevel ? lvl === isoLevel : levelVis.get(lvl) ?? true;
        if (localView) {
          obj.visible = sel.kind === 'surface' && sel.nodeId === node.id;
        } else {
          obj.visible = isolatedNode ? node.id === isolatedNode : node.visible && levelShown;
        }
      }
      syncFurniture();
      requestRender();
    };

    // Feature 14: 3-Mode CAD Ruler visuals (Distance, Height, Area Polygon Fill)
    const syncMeasureVisuals = () => {
      while (measureGroup.children.length > 0) {
        measureGroup.remove(measureGroup.children[0]);
      }
      const m = propsRef.current.measureState;
      const sphereGeo = new THREE.SphereGeometry(0.08, 12, 12);
      const pinMat = new THREE.MeshBasicMaterial({ color: '#4EB6F2' });

      if (m.mode === 'area') {
        m.polygonPoints.forEach((pt) => {
          const s = new THREE.Mesh(sphereGeo, pinMat);
          s.position.set(...pt);
          measureGroup.add(s);
        });
        if (m.polygonPoints.length >= 2) {
          const pts = m.polygonPoints.map((p) => new THREE.Vector3(...p));
          if (pts.length >= 3) pts.push(pts[0].clone());
          measureGroup.add(
            new THREE.Line(
              new THREE.BufferGeometry().setFromPoints(pts),
              new THREE.LineBasicMaterial({ color: '#4EB6F2', depthTest: false }),
            ),
          );
        }
        if (m.polygonPoints.length >= 3) {
          const avgY = m.polygonPoints.reduce((acc, p) => acc + p[1], 0) / m.polygonPoints.length + 0.03;
          const shape = new THREE.Shape(m.polygonPoints.map((p) => new THREE.Vector2(p[0], -p[2])));
          const polyGeo = new THREE.ShapeGeometry(shape);
          const polyMesh = new THREE.Mesh(
            polyGeo,
            new THREE.MeshBasicMaterial({
              color: '#4EB6F2',
              transparent: true,
              opacity: 0.25,
              side: THREE.DoubleSide,
              depthTest: false,
            }),
          );
          polyMesh.rotation.x = -Math.PI / 2;
          polyMesh.position.y = avgY;
          measureGroup.add(polyMesh);
        }
      } else {
        if (m.pointA) {
          const sA = new THREE.Mesh(sphereGeo, pinMat);
          sA.position.set(...m.pointA);
          measureGroup.add(sA);
        }
        if (m.pointB) {
          const sB = new THREE.Mesh(sphereGeo, pinMat);
          sB.position.set(...m.pointB);
          measureGroup.add(sB);
        }
        if (m.pointA && m.pointB) {
          const lineGeo = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(...m.pointA),
            new THREE.Vector3(...m.pointB),
          ]);
          measureGroup.add(
            new THREE.Line(
              lineGeo,
              new THREE.LineBasicMaterial({ color: '#4EB6F2', depthTest: false }),
            ),
          );
        }
      }
      requestRender();
    };

    const setViewDirection = (dir: [number, number, number]) => {
      const dist = Math.max(8, cameraState.pos.distanceTo(cameraState.target));
      _vec3B.set(dir[0], dir[1], dir[2]).normalize().multiplyScalar(dist);
      cameraState.goalPos = cameraState.target.clone().add(_vec3B);
      cameraState.goalTarget = cameraState.target.clone();
      requestRender();
    };

    engineRef.current = {
      renderer,
      scene,
      perspCam,
      orthoCam,
      getActiveCam,
      villa,
      customModelContainer,
      customLightsGroup,
      audioMarkersGroup,
      hotspotMarkersGroup,
      arrayGhostGroup,
      snapGuidesGroup,
      scatterGroup,
      rainMesh,
      cloudsGroup,
      dirLight,
      hemiLight,
      flashlight,
      clipPlanes,
      hoverOverlay,
      measureGroup,
      cameraState,
      isSoftwareGl,
      maxAnisotropy,
      adaptiveThrottleLevel: 0,
      markInteraction,
      requestRender,
      syncCameras,
      syncOverrides,
      syncShading,
      syncScatter,
      syncFurniture,
      syncCustomLights,
      syncAudioAndHotspots,
      syncArrayGhosts,
      syncSnapGuides,
      syncEnvironment,
      syncSectionBox,
      syncNodeVisibility,
      syncMeasureVisuals,
      setViewDirection,
      doorSlideProgress: propsRef.current.doorOpen ? 1 : 0,
      tourProgress: 0,
      furnitureMap,
      extraPaintableMeshes,
    };

    syncEnvironment();
    syncSectionBox();
    syncFurniture();
    syncOverrides();
    syncShading();
    syncScatter();
    syncNodeVisibility();
    syncAudioAndHotspots();
    syncArrayGhosts();
    syncSnapGuides();

    if (!isSoftwareGl) {
      renderer.compile(scene, perspCam);
    }
    requestRender();

    // =========================================================================
    // Raycasting + Revit-Style Pointer & Keyboard + Gamepad Events
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const getRaycastHit = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - r.left) / r.width) * 2 - 1;
      pointerNdc.y = -((clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, getActiveCam());

      // Check hotspots, lights, and audio markers first
      const helperTargets = [
        ...hotspotMarkersGroup.children,
        ...customLightsGroup.children,
        ...audioMarkersGroup.children,
      ];
      const helperHits = raycaster.intersectObjects(helperTargets, true);
      if (helperHits.length > 0 && !propsRef.current.measureState.active && propsRef.current.studioMode !== 'paint') {
        return helperHits[0];
      }

      const targets = [
        ...villa.paintableMeshes,
        ...extraPaintableMeshes,
        ...Array.from(furnitureMap.values()).flatMap((e) => e.meshes),
      ].filter((m) => m.visible && (m.parent ? m.parent.visible : true));
      const hits = raycaster.intersectObjects(targets, false);
      return hits.length > 0 ? hits[0] : null;
    };

    const updateHoverHighlight = (hit: THREE.Intersection | null) => {
      if (!hit || !hit.face) {
        hoverOverlay.visible = false;
        setHoverInfo(null);
        return;
      }
      const mesh = hit.object as THREE.Mesh;
      const meta = mesh.userData as PaintableMeshMeta;
      if (!meta?.paintable) {
        hoverOverlay.visible = false;
        return;
      }
      const faceGroupIdx = hit.face.materialIndex ?? 0;
      const srcGeo = mesh.geometry;
      const scope = propsRef.current.paintScope;
      const posAttr = srcGeo.attributes.position;
      const index = srcGeo.index;
      const triPositions: number[] = [];

      const pushTri = (a: number, b: number, c: number) => {
        triPositions.push(
          posAttr.getX(a), posAttr.getY(a), posAttr.getZ(a),
          posAttr.getX(b), posAttr.getY(b), posAttr.getZ(b),
          posAttr.getX(c), posAttr.getY(c), posAttr.getZ(c),
        );
      };

      if (scope === 'face' && srcGeo.groups.length > 0) {
        const grp = srcGeo.groups.find((g) => (g.materialIndex ?? 0) === faceGroupIdx);
        if (grp && index) {
          for (let i = grp.start; i < grp.start + grp.count; i += 3) {
            pushTri(index.getX(i), index.getX(i + 1), index.getX(i + 2));
          }
        }
      } else if (index) {
        for (let i = 0; i < index.count; i += 3) {
          pushTri(index.getX(i), index.getX(i + 1), index.getX(i + 2));
        }
      } else {
        for (let i = 0; i < posAttr.count; i += 3) {
          pushTri(i, i + 1, i + 2);
        }
      }

      if (triPositions.length > 0) {
        hoverOverlay.geometry.dispose();
        const newGeo = new THREE.BufferGeometry();
        newGeo.setAttribute('position', new THREE.Float32BufferAttribute(triPositions, 3));
        hoverOverlay.geometry = newGeo;
        mesh.updateWorldMatrix(true, false);
        hoverOverlay.matrixAutoUpdate = false;
        hoverOverlay.matrix.copy(mesh.matrixWorld);
        hoverOverlay.visible = true;
      }

      const nodeInfo = propsRef.current.sceneNodes.find((n) => n.id === meta.nodeId);
      setHoverInfo({
        label: nodeInfo
          ? propsRef.current.lang === 'ar'
            ? nodeInfo.labelAr
            : nodeInfo.labelEn
          : meta.nodeId,
        slot: meta.materialSlot,
        faceIdx: faceGroupIdx,
      });
    };

    let dragMode:
      | 'none'
      | 'orbit'
      | 'pan'
      | 'walk_look'
      | 'smooth_zoom'
      | 'box_select'
      | 'circle_select'
      | 'scatter_stroke' = 'none';
    let lastPtrX = 0;
    let lastPtrY = 0;
    let downX = 0;
    let downY = 0;
    let lastMmbClickTime = 0;
    let lastHoverCheck = 0;
    let lastScatterStrokeTime = 0;
    let scatterSeedCounter = 1;

    const projectFurnitureToScreen = () => {
      const r = canvas.getBoundingClientRect();
      const cam = getActiveCam();
      return propsRef.current.placedFurniture
        .filter((f) => f.visible)
        .map((f) => {
          const v = new THREE.Vector3(f.position[0], f.position[1] + 0.35, f.position[2]).project(cam);
          return {
            id: f.id,
            x: (v.x * 0.5 + 0.5) * r.width,
            y: (-v.y * 0.5 + 0.5) * r.height,
          };
        });
    };

    const runScatterAtPointer = (clientX: number, clientY: number, altErase: boolean) => {
      const hit = getRaycastHit(clientX, clientY);
      if (!hit) return;
      const center: [number, number, number] = [hit.point.x, hit.point.y, hit.point.z];
      const cfg = propsRef.current.scatterConfig;
      if (altErase || cfg.eraseMode) {
        propsRef.current.onEraseScatter(center, cfg.radiusM);
      } else {
        const norm: [number, number, number] = hit.face?.normal
          ? [hit.face.normal.x, hit.face.normal.y, hit.face.normal.z]
          : [0, 1, 0];
        const batch = generateScatterBatch(center, norm, cfg, scatterSeedCounter++);
        propsRef.current.onAddScatterBatch(batch);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      markInteraction();
      cameraState.goalPos = null;
      cameraState.goalTarget = null;
      if (propsRef.current.tourPlaying) propsRef.current.onStopTour();

      downX = e.clientX;
      downY = e.clientY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;

      if (propsRef.current.studioMode === 'walk' || propsRef.current.playMode) {
        if (e.button === 2) {
          rmbZoomHeld = true;
          requestRender();
          return;
        }
        dragMode = 'walk_look';
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Phase 3: Box Select (B) & Circle Select (C)
      if (e.button === 0 && propsRef.current.selectionTool === 'box') {
        const r = canvas.getBoundingClientRect();
        const lx = e.clientX - r.left;
        const ly = e.clientY - r.top;
        setBoxRect({ x1: lx, y1: ly, x2: lx, y2: ly });
        dragMode = 'box_select';
        canvas.setPointerCapture(e.pointerId);
        return;
      }
      if (e.button === 0 && propsRef.current.selectionTool === 'circle') {
        dragMode = 'circle_select';
        canvas.setPointerCapture(e.pointerId);
        const r = canvas.getBoundingClientRect();
        const lx = e.clientX - r.left;
        const ly = e.clientY - r.top;
        const rad = circleRadiusRef.current;
        const hits = projectFurnitureToScreen()
          .filter((pt) => Math.hypot(pt.x - lx, pt.y - ly) <= rad)
          .map((pt) => pt.id);
        if (hits.length > 0) {
          const merged = Array.from(new Set([...propsRef.current.multiSelectedIds, ...hits]));
          propsRef.current.onMultiSelectIds(merged);
        }
        return;
      }
      if (e.button === 2 && propsRef.current.selectionTool !== 'none') {
        propsRef.current.onSelectionToolChange('none');
        setBoxRect(null);
        setCircleCursor(null);
        return;
      }

      // Phase 3: Scatter Brush Stroke (Furnish -> Scatter)
      if (e.button === 0 && propsRef.current.studioMode === 'furnish' && propsRef.current.scatterConfig.active) {
        dragMode = 'scatter_stroke';
        canvas.setPointerCapture(e.pointerId);
        lastScatterStrokeTime = performance.now();
        runScatterAtPointer(e.clientX, e.clientY, e.altKey);
        return;
      }

      // Phase 3: Smooth Zoom (Ctrl/Cmd + Drag)
      if ((e.ctrlKey || e.metaKey) && (e.button === 0 || e.button === 1)) {
        e.preventDefault();
        dragMode = 'smooth_zoom';
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Orbit Around Selection pivot locking
      const applySelectionOrbitPivot = () => {
        if (!propsRef.current.orbitAroundSelection) return;
        const sel = propsRef.current.selectedTarget;
        if (sel.kind === 'furniture' && sel.furnitureId) {
          const it = propsRef.current.placedFurniture.find((f) => f.id === sel.furnitureId);
          if (it) cameraState.target.set(it.position[0], it.position[1] + 0.4, it.position[2]);
        }
      };

      if (e.button === 1) {
        e.preventDefault();
        const now = performance.now();
        if (now - lastMmbClickTime < 300) {
          cameraState.goalPos = new THREE.Vector3(11.6, 6.8, 12.8);
          cameraState.goalTarget = new THREE.Vector3(0.4, 1.1, 0.2);
          requestRender();
          lastMmbClickTime = 0;
          return;
        }
        lastMmbClickTime = now;
        dragMode = e.shiftKey ? 'orbit' : 'pan';
        if (dragMode === 'orbit') applySelectionOrbitPivot();
        canvas.setPointerCapture(e.pointerId);
      } else if (e.button === 2) {
        dragMode = e.shiftKey ? 'pan' : 'orbit';
        if (dragMode === 'orbit') applySelectionOrbitPivot();
        canvas.setPointerCapture(e.pointerId);
      } else if (e.button === 0 && navToolRef.current !== 'auto') {
        dragMode = navToolRef.current;
        if (dragMode === 'orbit') applySelectionOrbitPivot();
        canvas.setPointerCapture(e.pointerId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      markInteraction();
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;

      if (propsRef.current.selectionTool === 'circle') {
        const r = canvas.getBoundingClientRect();
        setCircleCursor({
          x: e.clientX - r.left,
          y: e.clientY - r.top,
          radius: circleRadiusRef.current,
        });
      }

      if (dragMode === 'box_select') {
        const r = canvas.getBoundingClientRect();
        setBoxRect((prev) =>
          prev ? { ...prev, x2: e.clientX - r.left, y2: e.clientY - r.top } : null,
        );
        return;
      }

      if (dragMode === 'circle_select') {
        const r = canvas.getBoundingClientRect();
        const lx = e.clientX - r.left;
        const ly = e.clientY - r.top;
        const rad = circleRadiusRef.current;
        const hits = projectFurnitureToScreen()
          .filter((pt) => Math.hypot(pt.x - lx, pt.y - ly) <= rad)
          .map((pt) => pt.id);
        if (hits.length > 0) {
          const merged = Array.from(new Set([...propsRef.current.multiSelectedIds, ...hits]));
          if (merged.length !== propsRef.current.multiSelectedIds.length) {
            propsRef.current.onMultiSelectIds(merged);
          }
        }
        return;
      }

      if (dragMode === 'scatter_stroke') {
        const now = performance.now();
        if (now - lastScatterStrokeTime > 120) {
          lastScatterStrokeTime = now;
          runScatterAtPointer(e.clientX, e.clientY, e.altKey);
        }
        return;
      }

      if (dragMode === 'smooth_zoom') {
        const factor = Math.exp(dy * 0.008);
        if (projectionRef.current === 'orthographic') {
          orthoCam.zoom = THREE.MathUtils.clamp(orthoCam.zoom / factor, 0.35, 5);
          orthoCam.updateProjectionMatrix();
        } else {
          _vec3A.subVectors(cameraState.pos, cameraState.target);
          const newLen = THREE.MathUtils.clamp(_vec3A.length() * factor, 1.8, 38.0);
          _vec3A.setLength(newLen);
          cameraState.pos.copy(cameraState.target).add(_vec3A);
        }
        syncCameras();
        requestRender();
        return;
      }

      if (dragMode === 'orbit') {
        const sens = 0.0065 * propsRef.current.mouseSensitivity;
        const offset = _vec3A.subVectors(cameraState.pos, cameraState.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        spherical.theta -= dx * sens * (propsRef.current.inputBindings.mouse.invertX ? -1 : 1);
        spherical.phi = THREE.MathUtils.clamp(
          spherical.phi + dy * sens * (propsRef.current.invertY ? -1 : 1),
          0.12,
          Math.PI * 0.49,
        );
        offset.setFromSpherical(spherical);
        cameraState.pos.copy(cameraState.target).add(offset);
        syncCameras();
        requestRender();
        return;
      }

      if (dragMode === 'pan') {
        const dist = cameraState.pos.distanceTo(cameraState.target);
        const panScale = dist * 0.0014;
        const cam = getActiveCam();
        _right.setFromMatrixColumn(cam.matrixWorld, 0);
        _up.setFromMatrixColumn(cam.matrixWorld, 1);
        _vec3B.copy(_right).multiplyScalar(-dx * panScale).addScaledVector(_up, dy * panScale);
        cameraState.pos.add(_vec3B);
        cameraState.target.add(_vec3B);
        syncCameras();
        requestRender();
        return;
      }

      if (dragMode === 'walk_look') {
        const sens = 0.004 * propsRef.current.mouseSensitivity;
        cameraState.yaw -= dx * sens * (propsRef.current.inputBindings.mouse.invertX ? -1 : 1);
        cameraState.pitch = THREE.MathUtils.clamp(
          cameraState.pitch - dy * sens * (propsRef.current.invertY ? -1 : 1),
          -1.15,
          1.15,
        );
        const dirX = Math.sin(cameraState.yaw) * Math.cos(cameraState.pitch);
        const dirY = Math.sin(cameraState.pitch);
        const dirZ = Math.cos(cameraState.yaw) * Math.cos(cameraState.pitch);
        cameraState.target.set(
          cameraState.pos.x + dirX * 4,
          cameraState.pos.y + dirY * 4,
          cameraState.pos.z + dirZ * 4,
        );
        syncCameras();
        requestRender();
        return;
      }

      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;

      if (propsRef.current.studioMode === 'walk' || propsRef.current.playMode) {
        raycaster.setFromCamera(new THREE.Vector2(0, 0), getActiveCam());
        const doorHits = raycaster.intersectObjects(villa.slidingDoorLeaf.children, true);
        setWalkAimingDoor(doorHits.length > 0 && doorHits[0].distance < 7.5);
        hoverOverlay.visible = false;
        return;
      }

      if (propsRef.current.studioMode === 'paint' || propsRef.current.eyedropperActive) {
        const hit = getRaycastHit(e.clientX, e.clientY);
        updateHoverHighlight(hit);
        requestRender();
      } else if (hoverOverlay.visible) {
        hoverOverlay.visible = false;
        setHoverInfo(null);
        requestRender();
      }
    };

    const snapMeasurePoint = (
      raw: THREE.Vector3,
      snapEnabled: boolean,
    ): { point: [number, number, number]; snapKind: MeasureSnapKind } => {
      if (!snapEnabled) {
        return {
          point: [Number(raw.x.toFixed(3)), Number(raw.y.toFixed(3)), Number(raw.z.toFixed(3))],
          snapKind: 'surface',
        };
      }
      // Magnetic snap to architectural 0.25m vertex / midpoint grid
      const gx = Math.round(raw.x * 4) / 4;
      const gy = Math.round(raw.y * 4) / 4;
      const gz = Math.round(raw.z * 4) / 4;
      const dist = Math.hypot(raw.x - gx, raw.y - gy, raw.z - gz);
      if (dist < 0.14) {
        const isCorner = Math.abs(gx % 1) < 0.01 && Math.abs(gz % 1) < 0.01;
        return {
          point: [Number(gx.toFixed(3)), Number(gy.toFixed(3)), Number(gz.toFixed(3))],
          snapKind: isCorner ? 'vertex' : 'midpoint',
        };
      }
      return {
        point: [Number(raw.x.toFixed(3)), Number(raw.y.toFixed(3)), Number(raw.z.toFixed(3))],
        snapKind: 'perpendicular',
      };
    };

    const onPointerUp = (e: PointerEvent) => {
      markInteraction();
      if (e.button === 2 && rmbZoomHeld) {
        rmbZoomHeld = false;
        requestRender();
      }
      const prevDrag = dragMode;
      const wasDragging = dragMode !== 'none';
      dragMode = 'none';
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }

      if (prevDrag === 'box_select') {
        const r = canvas.getBoundingClientRect();
        const x1 = Math.min(downX - r.left, e.clientX - r.left);
        const x2 = Math.max(downX - r.left, e.clientX - r.left);
        const y1 = Math.min(downY - r.top, e.clientY - r.top);
        const y2 = Math.max(downY - r.top, e.clientY - r.top);
        const hits = projectFurnitureToScreen()
          .filter((pt) => pt.x >= x1 && pt.x <= x2 && pt.y >= y1 && pt.y <= y2)
          .map((pt) => pt.id);
        propsRef.current.onMultiSelectIds(hits);
        setBoxRect(null);
        propsRef.current.onSelectionToolChange('none');
        return;
      }
      if (prevDrag === 'circle_select' || prevDrag === 'scatter_stroke' || prevDrag === 'smooth_zoom') {
        return;
      }

      const movedDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (movedDist > 6 || e.button !== 0 || (wasDragging && navToolRef.current !== 'auto')) return;

      const hit = getRaycastHit(e.clientX, e.clientY);

      // In Play Mode / Walk Mode, clicking a hotspot pin opens its info card
      if (propsRef.current.studioMode === 'walk' || propsRef.current.playMode) {
        if (hit && hit.object.userData?.selectableHotspotId) {
          const hs = propsRef.current.hotspots.find((h) => h.id === hit.object.userData.selectableHotspotId);
          if (hs) propsRef.current.onTriggerHotspot(hs);
        }
        return;
      }

      // Feature 14: 3-Mode Architectural CAD Ruler
      if (propsRef.current.measureState.active && hit) {
        const cur = propsRef.current.measureState;
        const { point, snapKind } = snapMeasurePoint(hit.point, cur.snapEnabled);

        if (cur.mode === 'area') {
          const nextPts = [...cur.polygonPoints, point];
          const area = computePolygonAreaM2(nextPts);
          propsRef.current.onUpdateMeasure({
            ...cur,
            activeSnapKind: snapKind,
            polygonPoints: nextPts,
            areaM2: Number(area.toFixed(2)),
          });
          return;
        }

        if (!cur.pointA || (cur.pointA && cur.pointB)) {
          propsRef.current.onUpdateMeasure({
            ...cur,
            activeSnapKind: snapKind,
            pointA: point,
            pointB: null,
            distanceMeters: null,
            deltaXZ: null,
            deltaY: null,
          });
        } else {
          const ptB: [number, number, number] =
            cur.mode === 'height' ? [cur.pointA[0], point[1], cur.pointA[2]] : point;
          const metrics = computeMeasurementMetrics([cur.pointA, ptB], cur.mode);
          propsRef.current.onUpdateMeasure({
            ...cur,
            activeSnapKind: snapKind,
            pointB: ptB,
            distanceMeters: metrics.distanceM,
            deltaXZ: metrics.deltaXZM,
            deltaY: metrics.deltaYM,
          });
        }
        return;
      }

      if (!hit) {
        propsRef.current.onSelectTarget({ kind: 'none' });
        return;
      }

      // Helper markers selection (Hotspot / Light / Audio)
      if (hit.object.userData?.selectableHotspotId) {
        propsRef.current.onSelectTarget({ kind: 'hotspot', hotspotId: hit.object.userData.selectableHotspotId });
        return;
      }
      if (hit.object.userData?.selectableLightId) {
        propsRef.current.onSelectTarget({ kind: 'light', lightId: hit.object.userData.selectableLightId });
        return;
      }
      if (hit.object.userData?.selectableAudioId) {
        propsRef.current.onSelectTarget({ kind: 'audio', audioId: hit.object.userData.selectableAudioId });
        return;
      }

      const mesh = hit.object as THREE.Mesh;
      const meta = mesh.userData as PaintableMeshMeta;
      const faceIdx = hit.face?.materialIndex ?? 0;

      if (propsRef.current.eyedropperActive || e.altKey) {
        propsRef.current.onEyedropSurface(meta.nodeId, faceIdx, meta.islandId);
        return;
      }

      if (propsRef.current.studioMode === 'paint') {
        propsRef.current.onPaintSurface({
          nodeId: meta.nodeId,
          materialSlot: meta.materialSlot,
          islandId: meta.islandId,
          faceIds: [faceIdx],
          materialId: propsRef.current.activeMaterialId,
          appendFaces: e.shiftKey,
        });
        propsRef.current.onSelectTarget({
          kind: 'surface',
          nodeId: meta.nodeId,
          materialSlot: meta.materialSlot,
          islandId: meta.islandId,
          faceIds: [faceIdx],
        });
        return;
      }

      if (meta.furnitureId) {
        propsRef.current.onSelectTarget({
          kind: 'furniture',
          furnitureId: meta.furnitureId,
          nodeId: meta.nodeId,
          materialSlot: meta.materialSlot,
        });
      } else {
        propsRef.current.onSelectTarget({
          kind: 'surface',
          nodeId: meta.nodeId,
          materialSlot: meta.materialSlot,
          islandId: meta.islandId,
          faceIds: [faceIdx],
        });
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      markInteraction();
      // Adjust Circle Select brush radius with scroll wheel
      if (propsRef.current.selectionTool === 'circle') {
        circleRadiusRef.current = Math.max(18, Math.min(140, circleRadiusRef.current + (e.deltaY < 0 ? 8 : -8)));
        setCircleCursor((prev) => (prev ? { ...prev, radius: circleRadiusRef.current } : null));
        return;
      }

      cameraState.goalPos = null;
      cameraState.goalTarget = null;

      // Trackpad two-finger pan when trackpadMode is enabled and Shift is held or horizontal delta dominates
      if (propsRef.current.trackpadMode && !e.ctrlKey && (Math.abs(e.deltaX) > 2 || e.shiftKey)) {
        const dist = cameraState.pos.distanceTo(cameraState.target);
        const panScale = dist * 0.0012;
        const cam = getActiveCam();
        _right.setFromMatrixColumn(cam.matrixWorld, 0);
        _up.setFromMatrixColumn(cam.matrixWorld, 1);
        _vec3B.copy(_right).multiplyScalar(e.deltaX * panScale).addScaledVector(_up, -e.deltaY * panScale);
        cameraState.pos.add(_vec3B);
        cameraState.target.add(_vec3B);
        syncCameras();
        requestRender();
        return;
      }

      const factor = e.deltaY > 0 ? 1.1 : 0.91;
      if (projectionRef.current === 'orthographic') {
        orthoCam.zoom = THREE.MathUtils.clamp(orthoCam.zoom / factor, 0.35, 5);
        orthoCam.updateProjectionMatrix();
      } else {
        _vec3A.subVectors(cameraState.pos, cameraState.target);
        const newLen = THREE.MathUtils.clamp(_vec3A.length() * factor, 2.0, 38.0);
        _vec3A.setLength(newLen);
        cameraState.pos.copy(cameraState.target).add(_vec3A);
      }
      syncCameras();
      requestRender();
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      const hit = getRaycastHit(e.clientX, e.clientY);
      updateHoverHighlight(hit);
      requestRender();
    };

    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      hoverOverlay.visible = false;
      const hit = getRaycastHit(e.clientX, e.clientY);
      if (!hit || !e.dataTransfer) return;

      const matId = e.dataTransfer.getData('application/x-sadeem-material');
      const furnId = e.dataTransfer.getData('application/x-sadeem-furniture');

      if (matId) {
        const mesh = hit.object as THREE.Mesh;
        const meta = mesh.userData as PaintableMeshMeta;
        const faceIdx = hit.face?.materialIndex ?? 0;
        if (meta?.paintable) {
          propsRef.current.onPaintSurface({
            nodeId: meta.nodeId,
            materialSlot: meta.materialSlot,
            islandId: meta.islandId,
            faceIds: [faceIdx],
            materialId: matId,
            appendFaces: false,
          });
          propsRef.current.onSelectTarget({
            kind: 'surface',
            nodeId: meta.nodeId,
            materialSlot: meta.materialSlot,
            islandId: meta.islandId,
            faceIds: [faceIdx],
          });
        }
      } else if (furnId) {
        const snap = propsRef.current.snapConfig;
        let x = hit.point.x;
        let y = Math.max(0.09, hit.point.y);
        let z = hit.point.z;
        if (snap.enabled && snap.gridM > 0) {
          x = Math.round(x / snap.gridM) * snap.gridM;
          z = Math.round(z / snap.gridM) * snap.gridM;
        }
        if (snap.enabled && snap.floor && y < 0.35) y = 0.09;
        propsRef.current.onDropFurnitureAt(furnId, [
          Number(x.toFixed(2)),
          Number(y.toFixed(2)),
          Number(z.toFixed(2)),
        ]);
      }
      requestRender();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      keysDown.add(e.code);
      if (propsRef.current.studioMode === 'walk' || propsRef.current.playMode) {
        propsRef.current.onGamepadStateChange({
          connectedName: connectedPadId,
          activeDevice: 'keyboard',
        });
        if (e.code === 'KeyE') {
          propsRef.current.onToggleDoor();
        } else if (e.code === 'KeyV') {
          propsRef.current.onToggleWalkFly();
        } else if (e.code === 'KeyF') {
          setWalkFlashlight((v) => !v);
          requestRender();
        } else if (e.code === 'KeyN') {
          propsRef.current.onCycleLighting();
        }
        requestRender();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysDown.delete(e.code);
    };

    const onGamepadConnected = (e: GamepadEvent) => {
      connectedPadId = e.gamepad.id;
      propsRef.current.onGamepadStateChange({
        connectedName: e.gamepad.id,
        activeDevice: detectGamepadKind(e.gamepad.id),
      });
      requestRender();
    };

    const onGamepadDisconnected = () => {
      connectedPadId = null;
      propsRef.current.onGamepadStateChange({
        connectedName: null,
        activeDevice: 'keyboard',
      });
    };

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
      requestRender();
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('dragover', onDragOver);
    canvas.addEventListener('drop', onDrop);
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('gamepadconnected', onGamepadConnected);
    window.addEventListener('gamepaddisconnected', onGamepadDisconnected);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.floor(entry.contentRect.width));
        const h = Math.max(180, Math.floor(entry.contentRect.height));
        const asp = w / h;
        perspCam.aspect = asp;
        perspCam.updateProjectionMatrix();
        orthoCam.left = (-orthoFrustum * asp) / 2;
        orthoCam.right = (orthoFrustum * asp) / 2;
        orthoCam.top = orthoFrustum / 2;
        orthoCam.bottom = -orthoFrustum / 2;
        orthoCam.updateProjectionMatrix();
        renderer.setSize(w, h);
        renderer.render(scene, getActiveCam());
        requestRender();
      }
    });
    resizeObserver.observe(container);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('dragover', onDragOver);
      canvas.removeEventListener('drop', onDrop);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('gamepadconnected', onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', onGamepadDisconnected);
      envRT.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, [props.sceneType]);

  // Reactive scene sync hooks
  useEffect(() => {
    engineRef.current?.syncOverrides();
  }, [props.materialOverrides, props.materials, props.environment.weather.wetGroundSheen]);

  useEffect(() => {
    engineRef.current?.syncFurniture();
    engineRef.current?.syncSnapGuides();
  }, [props.placedFurniture, props.selectedTarget, props.snapConfig, props.multiSelectedIds, props.localViewActive]);

  useEffect(() => {
    engineRef.current?.syncShading();
  }, [props.shading]);

  useEffect(() => {
    engineRef.current?.syncScatter();
  }, [props.scatterInstances]);

  useEffect(() => {
    if (props.selectionTool !== 'circle') setCircleCursor(null);
    if (props.selectionTool !== 'box') setBoxRect(null);
  }, [props.selectionTool]);

  useEffect(() => {
    engineRef.current?.syncCustomLights();
  }, [props.customLights, props.selectedTarget, props.playMode, props.cleanCapture]);

  useEffect(() => {
    engineRef.current?.syncAudioAndHotspots();
  }, [props.audioEmitters, props.hotspots, props.selectedTarget, props.playMode, props.cleanCapture]);

  useEffect(() => {
    engineRef.current?.syncArrayGhosts();
  }, [props.arrayPreview, props.placedFurniture]);

  useEffect(() => {
    engineRef.current?.syncEnvironment();
  }, [props.environment]);

  useEffect(() => {
    engineRef.current?.syncSectionBox();
  }, [props.sectionBox]);

  useEffect(() => {
    engineRef.current?.syncNodeVisibility();
  }, [props.sceneNodes, props.isolatedNodeId, props.levels, props.isolatedLevelId, props.localViewActive, props.selectedTarget]);

  useEffect(() => {
    engineRef.current?.syncMeasureVisuals();
  }, [props.measureState]);

  useEffect(() => {
    engineRef.current?.markInteraction();
    engineRef.current?.requestRender();
  }, [props.doorOpen, props.tourPlaying, projection, props.playMode]);

  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (props.studioMode === 'walk' || props.playMode) {
      eng.cameraState.goalPos = null;
      eng.cameraState.goalTarget = null;
      eng.cameraState.pos.set(0.4, props.eyeHeightM + 0.14, 4.4);
      eng.cameraState.yaw = Math.PI + 0.28;
      eng.cameraState.pitch = -0.04;
      const dirX = Math.sin(eng.cameraState.yaw) * Math.cos(eng.cameraState.pitch);
      const dirY = Math.sin(eng.cameraState.pitch);
      const dirZ = Math.cos(eng.cameraState.yaw) * Math.cos(eng.cameraState.pitch);
      eng.cameraState.target.set(
        eng.cameraState.pos.x + dirX * 4,
        eng.cameraState.pos.y + dirY * 4,
        eng.cameraState.pos.z + dirZ * 4,
      );
      eng.perspCam.fov = 52;
      eng.perspCam.updateProjectionMatrix();
      eng.syncCameras();
      eng.renderer.render(eng.scene, eng.getActiveCam());
      eng.requestRender();
    } else {
      setWalkAimingDoor(false);
      eng.syncCameras();
      eng.requestRender();
    }
  }, [props.studioMode, props.playMode, props.eyeHeightM]);

  const { lang, units, studioMode, cleanCapture, playMode } = props;
  const suppressAuthoringOverlays = cleanCapture || playMode || studioMode === 'walk';

  const selectedFurniture =
    props.selectedTarget.kind === 'furniture'
      ? props.placedFurniture.find((f) => f.id === props.selectedTarget.furnitureId)
      : null;

  const tempClearances = selectedFurniture
    ? computeTemporaryClearances(selectedFurniture.position, 0.42, 0.42)
    : null;

  const handleApplyDimEdit = (wall: 'north' | 'west' | 'east' | 'south') => {
    if (!selectedFurniture) return;
    const parsed = parseFloat(dimInputValue);
    if (!Number.isNaN(parsed)) {
      const nextPos = applyClearanceOffset(selectedFurniture.position, 0.42, 0.42, wall, parsed);
      props.onUpdateFurniture(selectedFurniture.id, { position: nextPos });
    }
    setEditingDimWall(null);
  };

  const handleAlignNearestWall = () => {
    if (!selectedFurniture || !tempClearances) return;
    const min = Math.min(
      tempClearances.distNorthM,
      tempClearances.distWestM,
      tempClearances.distEastM,
      tempClearances.distSouthM,
    );
    const wall: 'north' | 'west' | 'east' | 'south' =
      min === tempClearances.distNorthM
        ? 'north'
        : min === tempClearances.distWestM
          ? 'west'
          : min === tempClearances.distEastM
            ? 'east'
            : 'south';
    const nextPos = applyClearanceOffset(
      selectedFurniture.position,
      0.42,
      0.42,
      wall,
      props.snapConfig.wallStandoffM,
    );
    const rotY = wall === 'north' ? 0 : wall === 'south' ? 180 : wall === 'west' ? 90 : 270;
    props.onUpdateFurniture(selectedFurniture.id, { position: nextPos, rotationDeg: [0, rotY, 0] });
  };

  const viewCubeFaces: Array<{
    key: string;
    label: string;
    dir: [number, number, number];
    transform: string;
  }> = [
    { key: 'front', label: 'FRONT', dir: [0, 0.08, 1], transform: 'translateZ(26px)' },
    { key: 'back', label: 'BACK', dir: [0, 0.08, -1], transform: 'rotateY(180deg) translateZ(26px)' },
    { key: 'right', label: 'RIGHT', dir: [1, 0.08, 0], transform: 'rotateY(90deg) translateZ(26px)' },
    { key: 'left', label: 'LEFT', dir: [-1, 0.08, 0], transform: 'rotateY(-90deg) translateZ(26px)' },
    { key: 'top', label: 'TOP', dir: [0, 1, 0.01], transform: 'rotateX(90deg) translateZ(26px)' },
    { key: 'bottom', label: 'BOT', dir: [0, -1, 0.01], transform: 'rotateX(-90deg) translateZ(26px)' },
  ];

  const gradeFilter = buildColorGradeCssFilter(props.colorGrade);
  const splitActive = props.colorGrade.enabled && props.colorGrade.beforeAfterSplit;
  const modalPreview = props.modalTransform?.active
    ? computeModalTransformResult(props.modalTransform)
    : null;

  return (
    <div
      dir="ltr"
      className="relative flex-1 w-full h-full overflow-hidden bg-[#121922] mirva-ui-chrome"
      data-testid="viewport-container"
      onPointerMove={(e) => {
        if (!draggingSplit) return;
        const r = e.currentTarget.getBoundingClientRect();
        const pct = Math.max(10, Math.min(90, ((e.clientX - r.left) / r.width) * 100));
        props.onUpdateColorGrade({ splitPositionPct: Math.round(pct) });
      }}
      onPointerUp={() => {
        if (draggingSplit) setDraggingSplit(false);
      }}
    >
      {/* Dedicated isolated WebGL canvas mount (Full Color Grade CSS filter when Split is OFF) */}
      <div
        ref={mountRef}
        className="w-full h-full"
        style={{ filter: props.colorGrade.enabled && !splitActive ? gradeFilter : 'none' }}
      />

      {/* Phase 3: Adobe Color Grading Vignette & Before/After Real-Time Split Overlay */}
      {props.colorGrade.enabled && !splitActive && props.colorGrade.vignette > 0 && (
        <div
          className="pointer-events-none absolute inset-0 z-30"
          style={{
            background: `radial-gradient(circle, transparent 52%, rgba(7, 14, 22, ${(props.colorGrade.vignette / 100).toFixed(2)}) 100%)`,
          }}
        />
      )}

      {splitActive && (
        <>
          <div
            className="pointer-events-none absolute top-0 bottom-0 right-0 z-30"
            style={{
              left: `${props.colorGrade.splitPositionPct}%`,
              backdropFilter: gradeFilter,
              WebkitBackdropFilter: gradeFilter,
              background:
                props.colorGrade.vignette > 0
                  ? `radial-gradient(circle at 25% 50%, transparent 45%, rgba(7, 14, 22, ${(props.colorGrade.vignette / 100).toFixed(2)}) 100%)`
                  : undefined,
            }}
          />
          <div
            role="slider"
            aria-label="Before / After Color Grade Split Divider"
            aria-valuemin={10}
            aria-valuemax={90}
            aria-valuenow={props.colorGrade.splitPositionPct}
            tabIndex={0}
            onPointerDown={(e) => {
              e.stopPropagation();
              setDraggingSplit(true);
            }}
            style={{ left: `${props.colorGrade.splitPositionPct}%` }}
            className="absolute top-0 bottom-0 z-50 w-1 -translate-x-1/2 cursor-col-resize bg-[#4EB6F2]"
          >
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#071A26] bg-[#4EB6F2] px-1.5 py-2 text-[9px] font-bold text-[#071A26] shadow-md">
              ↔
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-14 left-3 z-50 rounded-md border border-[var(--sadeem-border)] bg-[#0F1419]/90 px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[#E6EDF3]">
            BEFORE (RAW)
          </div>
          <div className="pointer-events-none absolute bottom-14 right-3 z-50 rounded-md border border-[#35A0E0] bg-[#4EB6F2] px-2 py-0.5 font-mono-tabular text-[10px] font-bold text-[#071A26]">
            AFTER (GRADED · {props.colorGrade.splitPositionPct}%)
          </div>
        </>
      )}

      {/* Phase 3: Box Select Marquee (B) & Circle Select Brush (C) */}
      {boxRect && (
        <div
          className="pointer-events-none absolute z-60 border border-[#4EB6F2] bg-[#4EB6F2]/18"
          style={{
            left: Math.min(boxRect.x1, boxRect.x2),
            top: Math.min(boxRect.y1, boxRect.y2),
            width: Math.abs(boxRect.x2 - boxRect.x1),
            height: Math.abs(boxRect.y2 - boxRect.y1),
          }}
        />
      )}
      {circleCursor && props.selectionTool === 'circle' && (
        <div
          className="pointer-events-none absolute z-60 rounded-full border-2 border-dashed border-[#4EB6F2] bg-[#4EB6F2]/10"
          style={{
            left: circleCursor.x - circleCursor.radius,
            top: circleCursor.y - circleCursor.radius,
            width: circleCursor.radius * 2,
            height: circleCursor.radius * 2,
          }}
        />
      )}

      {/* Phase 3: Local View (/) Active Banner */}
      {!suppressAuthoringOverlays && props.localViewActive && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-60 flex items-center gap-2 rounded-lg border border-[#35A0E0] bg-[#4EB6F2] px-3 py-1 text-xs font-bold text-[#071A26] shadow-md">
          <Layers className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{lang === 'ar' ? 'العزل المؤقت نشط (Local View /)' : 'Local View Active (/)'}</span>
          <button
            type="button"
            onClick={props.onExitLocalView}
            className="rounded bg-[#071A26]/15 px-2 py-0.5 text-[11px] font-bold text-[#071A26] hover:bg-[#071A26]/25"
          >
            {lang === 'ar' ? 'خروج (/)' : 'Exit (/)'}
          </button>
        </div>
      )}

      {/* Phase 3: Modal Numeric Transform HUD (G/R/S + X/Y/Z + Signed Value) */}
      {!suppressAuthoringOverlays && props.modalTransform?.active && (
        <div
          dir="ltr"
          className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-60 flex items-center gap-2 rounded-lg border border-[#35A0E0] bg-[#0F1419]/95 px-3.5 py-1.5 font-mono-tabular text-xs text-[#E6EDF3] shadow-lg"
        >
          <span className="rounded bg-[#4EB6F2] px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-[#071A26]">
            {props.modalTransform.mode === 'translate'
              ? 'MOVE (G)'
              : props.modalTransform.mode === 'rotate'
                ? 'ROTATE (R)'
                : 'SCALE (S)'}
          </span>
          <span className="font-bold text-[#4EB6F2]">
            Axis: {props.modalTransform.axisLock.toUpperCase()}
          </span>
          <span className="text-white font-bold">
            {props.modalTransform.typedBuffer || '0'}
            {props.modalTransform.mode === 'translate'
              ? ' m'
              : props.modalTransform.mode === 'rotate'
                ? '°'
                : '×'}
          </span>
          {modalPreview?.numericValue !== null && (
            <span className="text-[11px] text-emerald-400">✓ Ready</span>
          )}
          <span className="text-[10px] text-[#93A2B2]">X/Y/Z Lock · Enter Apply · Esc Cancel</span>
        </div>
      )}

      {/* Phase 3: Smart Alignment / Equal Spacing Floating Indicator */}
      {!suppressAuthoringOverlays && activeGuideLabels.length > 0 && (
        <div
          dir="ltr"
          className="pointer-events-none absolute bottom-14 left-1/2 -translate-x-1/2 z-60 flex flex-wrap items-center gap-1.5"
        >
          {activeGuideLabels.map((lbl, idx) => (
            <span
              key={`${lbl}_${idx}`}
              className={`rounded-md border px-2 py-0.5 font-mono-tabular text-[10px] font-bold shadow ${
                lbl.includes('|')
                  ? 'border-[#E879A6] bg-[#24121D]/92 text-[#F9A8D4]'
                  : 'border-[#4EB6F2] bg-[#0F1419]/92 text-[#4EB6F2]'
              }`}
            >
              {lbl}
            </span>
          ))}
        </div>
      )}

      {/* Phase 3: Scatter Brush Active Pill */}
      {!suppressAuthoringOverlays && studioMode === 'furnish' && props.scatterConfig.active && (
        <div
          dir="ltr"
          className="pointer-events-none absolute top-14 right-24 z-60 flex items-center gap-2 rounded-lg border border-[#35A0E0] bg-[#4EB6F2] px-2.5 py-1 text-[11px] font-bold text-[#071A26] shadow"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>
            {props.scatterConfig.eraseMode
              ? 'Scatter Eraser'
              : `Scatter Brush · ${props.scatterConfig.assetId}`}
            {' · '}R={props.scatterConfig.radiusM.toFixed(1)}m · Alt+Drag Erase
          </span>
        </div>
      )}

      {webglLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[var(--sadeem-base)] p-6 text-center">
          <p className="text-sm font-semibold text-[var(--sadeem-text)]">WebGL Context Unavailable</p>
          <p className="mt-1 text-xs text-[var(--sadeem-muted)]">
            Enable WebGL2 hardware acceleration or reload SADEEM to restore the 3D Viewport.
          </p>
        </div>
      )}

      {/* Clean Capture Exit Chip */}
      {cleanCapture && !playMode && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-50">
          <button
            type="button"
            onClick={props.onExitCleanCapture}
            className="flex items-center gap-2 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] px-3 py-1.5 text-xs font-medium text-[var(--sadeem-text)] shadow-sm hover:border-[var(--sadeem-accent)]"
          >
            <Camera className="h-3.5 w-3.5 text-[var(--sadeem-accent)]" aria-hidden="true" />
            <span>{t(lang, 'cleanCaptureExit')}</span>
          </button>
        </div>
      )}

      {/* Interactive 3D ViewCube (Top-Right, physically LTR) */}
      {!suppressAuthoringOverlays && (
        <div
          dir="ltr"
          className="absolute top-3 right-3 z-50 flex flex-col items-center gap-1.5"
          aria-label="Interactive ViewCube"
        >
          <div className="flex items-center gap-1 rounded-md border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] px-1.5 py-1">
            <button
              type="button"
              onClick={() => {
                const eng = engineRef.current;
                if (!eng) return;
                eng.cameraState.goalPos = new THREE.Vector3(11.2, 6.4, 12.6);
                eng.cameraState.goalTarget = new THREE.Vector3(0, 1.3, 0.2);
                eng.requestRender();
              }}
              aria-label={t(lang, 'viewCubeHome')}
              title={t(lang, 'viewCubeHome')}
              className="flex h-6 w-6 items-center justify-center rounded text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
            >
              <Home className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() =>
                setProjection((p) => (p === 'perspective' ? 'orthographic' : 'perspective'))
              }
              className="rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
              translate="no"
            >
              {projection === 'perspective' ? 'PERSP' : 'ORTHO'}
            </button>
          </div>

          <div className="relative flex h-[74px] w-[74px] items-center justify-center" style={{ perspective: '260px' }}>
            <div
              className="relative h-[52px] w-[52px]"
              style={{
                transformStyle: 'preserve-3d',
                transform: `rotateX(${cubeRotation.rx.toFixed(1)}deg) rotateY(${cubeRotation.ry.toFixed(1)}deg)`,
              }}
            >
              {viewCubeFaces.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => engineRef.current?.setViewDirection(f.dir)}
                  aria-label={`ViewCube ${f.label}`}
                  className="absolute inset-0 flex items-center justify-center border border-[#4EB6F2]/50 bg-[#151C24]/92 text-[9px] font-bold tracking-wider text-[#E6EDF3] hover:bg-[#4EB6F2] hover:text-[#071A26]"
                  style={{ transform: f.transform, backfaceVisibility: 'hidden' }}
                  translate="no"
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => engineRef.current?.setViewDirection([1, 0.72, 1])}
            className="rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] px-2 py-0.5 text-[10px] font-medium text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
            translate="no"
          >
            ISO NE
          </button>
        </div>
      )}

      {/* Floating Paint Face Scope Bar */}
      {!suppressAuthoringOverlays && studioMode === 'paint' && (
        <div
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="absolute top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] p-1 shadow-md"
        >
          {(
            [
              { id: 'face', label: t(lang, 'scopeFace') },
              { id: 'island', label: t(lang, 'scopeIsland') },
              { id: 'material_slot', label: t(lang, 'scopeSlot') },
              { id: 'replace_matching', label: t(lang, 'scopeReplace') },
            ] as Array<{ id: PaintScope; label: string }>
          ).map((sc) => {
            const active = props.paintScope === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => props.onPaintScopeChange(sc.id)}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
                  active
                    ? 'bg-[#4EB6F2] text-[#071A26]'
                    : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                }`}
              >
                {sc.label}
              </button>
            );
          })}
          <div className="mx-0.5 h-4 w-px bg-[var(--sadeem-border)]" aria-hidden="true" />
          <button
            type="button"
            onClick={props.onToggleEyedropper}
            aria-label={t(lang, 'eyedropper')}
            title={t(lang, 'eyedropperActive')}
            className={`flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold ${
              props.eyedropperActive
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
            }`}
          >
            <Pipette className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t(lang, 'eyedropper')}</span>
          </button>
        </div>
      )}

      {/* Hover Face / Eyedropper Loupe Readout (z-60) */}
      {!suppressAuthoringOverlays && hoverInfo && (studioMode === 'paint' || props.eyedropperActive) && (
        <div
          dir="ltr"
          className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-60 flex items-center gap-2 rounded-md border border-[#4EB6F2]/60 bg-[#0F1419]/92 px-3 py-1 text-[11px] text-[#E6EDF3]"
        >
          <span className="font-semibold text-[#4EB6F2]">{hoverInfo.label}</span>
          <span className="text-[#93A2B2]">·</span>
          <span className="font-mono-tabular text-[#93A2B2]">{hoverInfo.slot}</span>
          <span className="text-[#93A2B2]">·</span>
          <span className="font-mono-tabular">Face #{hoverInfo.faceIdx}</span>
        </div>
      )}

      {/* Features 12 & 13: Smart Snap + Metric Grid + Angle Snap Toolbar (Furnish Mode or Furniture Selected) */}
      {!suppressAuthoringOverlays && (studioMode === 'furnish' || selectedFurniture) && (
        <div
          dir="ltr"
          className="absolute top-3 left-3 z-50 flex flex-wrap items-center gap-1 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] p-1 text-[11px]"
        >
          <button
            type="button"
            onClick={() => props.onUpdateSnapConfig({ enabled: !props.snapConfig.enabled })}
            className={`flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${
              props.snapConfig.enabled
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)]'
            }`}
            title="Smart Surface Snap"
          >
            <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Snap</span>
          </button>

          {props.snapConfig.enabled && (
            <>
              {(
                [
                  { key: 'floor', label: 'Floor' },
                  { key: 'wall', label: 'Wall' },
                  { key: 'ceiling', label: 'Ceil' },
                  { key: 'tabletop', label: 'Top' },
                ] as const
              ).map((s) => (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => props.onUpdateSnapConfig({ [s.key]: !props.snapConfig[s.key] })}
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                    props.snapConfig[s.key]
                      ? 'bg-[#4EB6F2]/25 text-[#4EB6F2]'
                      : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
              <div className="mx-0.5 h-4 w-px bg-[var(--sadeem-border)]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  const steps: Array<SnapConfig['gridM']> = [0, 0.05, 0.1, 0.25, 0.5, 1];
                  const next = steps[(steps.indexOf(props.snapConfig.gridM) + 1) % steps.length];
                  props.onUpdateSnapConfig({ gridM: next });
                }}
                className="flex items-center gap-1 rounded px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
                title="Metric Grid Snap"
              >
                <Grid3X3 className="h-3 w-3 text-[#4EB6F2]" aria-hidden="true" />
                <span>{props.snapConfig.gridM === 0 ? 'Off' : `${props.snapConfig.gridM}m`}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const angles: Array<SnapConfig['angleDeg']> = [0, 15, 45, 90];
                  const next = angles[(angles.indexOf(props.snapConfig.angleDeg) + 1) % angles.length];
                  props.onUpdateSnapConfig({ angleDeg: next });
                  if (next !== 0) props.onAngleSnapChange(next);
                }}
                className="rounded px-1.5 py-0.5 font-mono-tabular text-[10px] text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
                title="Angle Snap"
              >
                {props.snapConfig.angleDeg === 0 ? 'Free°' : `${props.snapConfig.angleDeg}°`}
              </button>
            </>
          )}

          {selectedFurniture && (
            <>
              <div className="mx-0.5 h-4 w-px bg-[var(--sadeem-border)]" aria-hidden="true" />
              {(
                [
                  { id: 'translate', icon: Move, label: 'G' },
                  { id: 'rotate', icon: RotateCw, label: 'R' },
                  { id: 'scale', icon: Scale, label: 'S' },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = props.transformMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => props.onTransformModeChange(item.id)}
                    className={`flex items-center gap-0.5 rounded px-1.5 py-1 font-mono-tabular text-[10px] font-semibold ${
                      active
                        ? 'bg-[#4EB6F2] text-[#071A26]'
                        : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                    }`}
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleAlignNearestWall}
                title={lang === 'ar' ? 'محاذاة لأقرب جدار' : 'Align to Nearest Wall'}
                className="flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold text-[#4EB6F2] hover:bg-[var(--sadeem-elevated)]"
              >
                <AlignHorizontalJustifyStart className="h-3 w-3" aria-hidden="true" />
                <span className="hidden xl:inline">Align Wall</span>
              </button>
              <button
                type="button"
                onClick={() => props.onDuplicateFurniture(selectedFurniture.id)}
                aria-label={t(lang, 'gizmoDuplicate')}
                className="flex h-6 w-6 items-center justify-center rounded text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => props.onDeleteFurniture(selectedFurniture.id)}
                aria-label={t(lang, 'gizmoDelete')}
                className="flex h-6 w-6 items-center justify-center rounded text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-elevated)]"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      )}

      {/* Feature 15: Revit-Style Live Temporary Wall Dimensions (clickable numeric offset editing) */}
      {!suppressAuthoringOverlays && selectedFurniture && tempClearances && (
        <div
          dir="ltr"
          className="absolute top-14 left-3 z-60 flex items-center gap-1.5 rounded-lg border border-[#4EB6F2]/50 bg-[#0F1419]/92 px-2.5 py-1.5 text-[11px] text-[#E6EDF3]"
        >
          <span className="text-[10px] font-bold text-[#4EB6F2]">WALL CLEARANCES</span>
          {(
            [
              { wall: 'north', label: 'N', val: tempClearances.distNorthM },
              { wall: 'west', label: 'W', val: tempClearances.distWestM },
              { wall: 'east', label: 'E', val: tempClearances.distEastM },
              { wall: 'south', label: 'S', val: tempClearances.distSouthM },
            ] as const
          ).map((d) =>
            editingDimWall === d.wall ? (
              <input
                key={d.wall}
                type="number"
                step={0.05}
                autoFocus
                value={dimInputValue}
                onChange={(e) => setDimInputValue(e.target.value)}
                onBlur={() => handleApplyDimEdit(d.wall)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyDimEdit(d.wall);
                  if (e.key === 'Escape') setEditingDimWall(null);
                }}
                className="w-14 rounded border border-[#4EB6F2] bg-[#151C24] px-1 py-0.5 font-mono-tabular text-[11px] text-white"
              />
            ) : (
              <button
                key={d.wall}
                type="button"
                onClick={() => {
                  setEditingDimWall(d.wall);
                  setDimInputValue(d.val.toFixed(2));
                }}
                title="Click to type exact wall offset (meters)"
                className="rounded border border-[#27323F] bg-[#151C24] px-1.5 py-0.5 font-mono-tabular hover:border-[#4EB6F2]"
              >
                <span className="text-[#93A2B2]">{d.label}:</span>{' '}
                <span className="font-bold text-[#4EB6F2]">{formatUnitDistance(d.val, units)}</span>
              </button>
            ),
          )}
        </div>
      )}

      {/* Live Section Box Floating Sliders */}
      {!suppressAuthoringOverlays && props.sectionBox.enabled && (
        <div
          dir="ltr"
          className="absolute bottom-14 left-3 z-50 w-60 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] p-2.5 text-xs text-[var(--sadeem-text)]"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-[var(--sadeem-accent-text)]">{t(lang, 'sectionBox')}</span>
            <button
              type="button"
              onClick={() =>
                props.onUpdateSectionBox({ enabled: true, min: [-12, -2, -12], max: [12, 8, 12] })
              }
              className="text-[11px] text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]"
            >
              {t(lang, 'sectionBoxReset')}
            </button>
          </div>
          {(
            [
              { axis: 0, label: 'X Max', min: -6, max: 12 },
              { axis: 1, label: 'Y Max', min: 0.2, max: 8 },
              { axis: 2, label: 'Z Max', min: -6, max: 12 },
            ] as const
          ).map(({ axis, label, min, max }) => (
            <div key={label} className="mb-1.5 flex items-center gap-2">
              <span className="w-11 font-mono-tabular text-[11px] text-[var(--sadeem-muted)]">{label}</span>
              <input
                type="range"
                min={min}
                max={max}
                step={0.2}
                value={props.sectionBox.max[axis]}
                onChange={(e) => {
                  const nextMax = [...props.sectionBox.max] as [number, number, number];
                  nextMax[axis] = parseFloat(e.target.value);
                  props.onUpdateSectionBox({ ...props.sectionBox, max: nextMax });
                }}
                aria-label={`Section Box ${label}`}
                className="sadeem-range flex-1"
              />
              <span className="w-11 text-right font-mono-tabular text-[11px]">
                {props.sectionBox.max[axis].toFixed(1)}m
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Feature 14: 3-Mode Architectural CAD Ruler & Area Polygon Readout Bar */}
      {!suppressAuthoringOverlays && props.measureState.active && (
        <div
          dir="ltr"
          className="absolute top-3 left-1/2 -translate-x-1/2 z-60 flex flex-wrap items-center gap-2 rounded-lg border border-[#4EB6F2]/60 bg-[var(--sadeem-surface-overlay)] px-3 py-1.5 text-xs text-[var(--sadeem-text)] shadow-lg"
        >
          <Ruler className="h-3.5 w-3.5 text-[#4EB6F2]" aria-hidden="true" />
          <div className="flex rounded border border-[var(--sadeem-border)] bg-[var(--sadeem-base)] p-0.5 text-[10px]">
            {(
              [
                { id: 'distance', label: 'Distance' },
                { id: 'height', label: 'Height Y' },
                { id: 'area', label: 'Area' },
              ] as Array<{ id: MeasureMode; label: string }>
            ).map((mm) => (
              <button
                key={mm.id}
                type="button"
                onClick={() =>
                  props.onUpdateMeasure({
                    ...props.measureState,
                    mode: mm.id,
                    pointA: null,
                    pointB: null,
                    polygonPoints: [],
                    distanceMeters: null,
                    deltaXZ: null,
                    deltaY: null,
                    areaM2: null,
                  })
                }
                className={`rounded px-2 py-0.5 font-semibold ${
                  props.measureState.mode === mm.id
                    ? 'bg-[#4EB6F2] text-[#071A26]'
                    : 'text-[var(--sadeem-muted)] hover:text-[var(--sadeem-text)]'
                }`}
              >
                {mm.label}
              </button>
            ))}
          </div>

          {props.measureState.mode === 'area' ? (
            <div className="flex items-center gap-2 font-mono-tabular">
              <span className="font-bold text-[#4EB6F2]">
                {props.measureState.areaM2 !== null
                  ? formatAreaValue(props.measureState.areaM2, props.measureState.areaUnit)
                  : `${props.measureState.polygonPoints.length} pts (click 3+)`}
              </span>
              <button
                type="button"
                onClick={() =>
                  props.onUpdateMeasure({
                    ...props.measureState,
                    areaUnit: props.measureState.areaUnit === 'm2' ? 'ft2' : 'm2',
                  })
                }
                className="rounded border border-[var(--sadeem-border)] px-1.5 py-0.5 text-[10px]"
              >
                {props.measureState.areaUnit === 'm2' ? 'm²' : 'ft²'}
              </button>
            </div>
          ) : props.measureState.distanceMeters !== null ? (
            <div className="flex items-center gap-2 font-mono-tabular text-[11px]" translate="no">
              <span className="font-bold text-[#4EB6F2]">
                D: {formatUnitDistance(props.measureState.distanceMeters, units)}
              </span>
              <span className="text-[var(--sadeem-muted)]">
                ΔXZ: {formatUnitDistance(props.measureState.deltaXZ ?? 0, units)}
              </span>
              <span className="text-[var(--sadeem-muted)]">
                ΔY: {formatUnitDistance(props.measureState.deltaY ?? 0, units)}
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-[var(--sadeem-muted)]">{t(lang, 'measureHint')}</span>
          )}

          {props.measureState.activeSnapKind && (
            <span className="rounded bg-[#4EB6F2]/15 px-1.5 py-0.5 font-mono-tabular text-[10px] text-[#4EB6F2]">
              {props.measureState.activeSnapKind}
            </span>
          )}

          <button
            type="button"
            onClick={() =>
              props.onUpdateMeasure({
                ...props.measureState,
                snapEnabled: !props.measureState.snapEnabled,
              })
            }
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
              props.measureState.snapEnabled
                ? 'border-[#35A0E0] bg-[#4EB6F2] text-[#071A26]'
                : 'border-[var(--sadeem-border)] text-[var(--sadeem-muted)]'
            }`}
          >
            Snap
          </button>

          <button
            type="button"
            onClick={() =>
              props.onUpdateMeasure({
                ...props.measureState,
                pointA: null,
                pointB: null,
                polygonPoints: [],
                distanceMeters: null,
                deltaXZ: null,
                deltaY: null,
                areaM2: null,
                activeSnapKind: null,
              })
            }
            className="rounded border border-[var(--sadeem-border)] px-2 py-0.5 text-[10px] hover:bg-[var(--sadeem-elevated)]"
          >
            {t(lang, 'measureReset')}
          </button>
        </div>
      )}

      {/* Minimal Floating Revit Navigation Pill */}
      {!suppressAuthoringOverlays && (
        <div
          dir="ltr"
          className="absolute bottom-3 left-3 z-50 flex items-center gap-1 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] p-1 text-xs"
        >
          <button
            type="button"
            onClick={() => setNavTool((n) => (n === 'orbit' ? 'auto' : 'orbit'))}
            aria-label={t(lang, 'navOrbit')}
            title={t(lang, 'navOrbit')}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
              navTool === 'orbit'
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Orbit</span>
          </button>
          <button
            type="button"
            onClick={() => setNavTool((n) => (n === 'pan' ? 'auto' : 'pan'))}
            aria-label={t(lang, 'navPan')}
            title={t(lang, 'navPan')}
            className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium ${
              navTool === 'pan'
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
            }`}
          >
            <Hand className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pan</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const eng = engineRef.current;
              if (!eng) return;
              eng.cameraState.goalPos = new THREE.Vector3(11.6, 6.8, 12.8);
              eng.cameraState.goalTarget = new THREE.Vector3(0.4, 1.1, 0.2);
              eng.requestRender();
            }}
            aria-label={t(lang, 'navZoomFit')}
            title={t(lang, 'navZoomFit')}
            className="flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
          >
            <Focus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Fit</span>
          </button>
          <div className="mx-0.5 h-4 w-px bg-[var(--sadeem-border)]" aria-hidden="true" />
          <button
            type="button"
            onClick={props.onOpenShadingPie}
            title="Shading Pie Menu (Z)"
            className={`flex items-center gap-1 rounded px-2 py-1 font-mono-tabular text-[10px] font-semibold ${
              props.shading.mode !== 'rendered' || props.shading.xray
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
            }`}
          >
            <Layers className="h-3 w-3" aria-hidden="true" />
            <span className="capitalize">{props.shading.mode.replace('_', ' ')} (Z)</span>
          </button>
          <button
            type="button"
            onClick={() =>
              props.onSelectionToolChange(props.selectionTool === 'box' ? 'none' : 'box')
            }
            title="Box Select (B)"
            className={`flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold ${
              props.selectionTool === 'box'
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
            }`}
          >
            <BoxSelect className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() =>
              props.onSelectionToolChange(props.selectionTool === 'circle' ? 'none' : 'circle')
            }
            title="Circle Select (C)"
            className={`flex items-center gap-1 rounded px-1.5 py-1 text-[10px] font-semibold ${
              props.selectionTool === 'circle'
                ? 'bg-[#4EB6F2] text-[#071A26]'
                : 'text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]'
            }`}
          >
            <CircleDashed className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={props.onOpenQuickAdd}
            title="Quick Add Menu (Shift+A)"
            className="flex items-center gap-0.5 rounded px-1.5 py-1 font-mono-tabular text-[10px] font-semibold text-[var(--sadeem-muted)] hover:bg-[var(--sadeem-elevated)] hover:text-[var(--sadeem-text)]"
          >
            <Plus className="h-3 w-3" aria-hidden="true" />
            <span>Add</span>
          </button>
          <span
            className="hidden xl:inline px-1.5 text-[10px] font-mono-tabular text-[var(--sadeem-muted)]"
            translate="no"
          >
            {formatOsShortcut('MMB Pan · Shift+MMB Orbit · Ctrl+Drag Zoom', props.platformOs)}
          </span>
        </div>
      )}

      {/* Walkthrough Crosshair (Studio Walk Mode only — Play Mode renders its own dedicated HUD) */}
      {!cleanCapture && !playMode && studioMode === 'walk' && (
        <>
          <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center">
            <div
              className="rounded-full border border-black/75 mirva-motion"
              style={{
                width: walkAimingDoor ? '11px' : '7px',
                height: walkAimingDoor ? '11px' : '7px',
                backgroundColor: walkAimingDoor ? '#FFD27F' : '#FFFFFF',
              }}
            />
          </div>
          {walkAimingDoor && (
            <div className="pointer-events-none absolute top-[54%] left-1/2 -translate-x-1/2 z-50 rounded-md border border-[#FFD27F]/60 bg-[#0F1419]/92 px-3 py-1 text-xs font-medium text-[#FFD27F]">
              {t(lang, 'walkAimDoor')}
            </div>
          )}
          <div
            dir="ltr"
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-50 max-w-[94%] rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] px-3 py-1.5 text-center text-[11px] font-mono-tabular text-[var(--sadeem-text)]"
          >
            {t(lang, 'walkHints')}
          </div>
        </>
      )}
    </div>
  );
});
