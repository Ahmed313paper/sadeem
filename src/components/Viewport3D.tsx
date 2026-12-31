import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  Camera,
  Copy,
  Eye,
  Focus,
  Hand,
  Home,
  Move,
  Pipette,
  RotateCw,
  Ruler,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  EnvironmentState,
  FurnitureCatalogItem,
  LangCode,
  MaterialOverride,
  MeasureState,
  PaintScope,
  PBRMaterialItem,
  PlacedFurnitureItem,
  ProjectionMode,
  SavedCameraItem,
  SceneNodeInfo,
  SectionBoxState,
  SelectedTarget,
  StudioMode,
  TransformMode,
  UnitSystem,
  ViewportTelemetry,
} from '../types/sadeem';
import { t } from '../i18n/translations';
import { buildPlacedFurnitureGroup, buildVillaScene, PaintableMeshMeta, VillaSceneRefs } from '../engine/villaScene';
import { buildThreeMaterial } from '../engine/proceduralTextures';
import { formatUnitDistance, resolveOverrideForFace } from '../utils/projectLogic';

export interface Viewport3DHandle {
  resetCameraHome: () => void;
  flyToCamera: (pos: [number, number, number], target: [number, number, number], fov?: number) => void;
  getCurrentCamera: () => { position: [number, number, number]; target: [number, number, number]; fov: number };
  captureSnapshotDataUrl: () => string | null;
  zoomToFit: () => void;
}

interface Viewport3DProps {
  lang: LangCode;
  units: UnitSystem;
  sceneType: 'villa' | 'empty';
  studioMode: StudioMode;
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
  isolatedNodeId: string | null;
  placedFurniture: PlacedFurnitureItem[];
  furnitureCatalog: FurnitureCatalogItem[];
  selectedTarget: SelectedTarget;
  onSelectTarget: (target: SelectedTarget) => void;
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
  onTelemetry: (tel: ViewportTelemetry) => void;
  onDiagnosticError: (code: string, title: string, message: string, nextStep: string) => void;
}

const _vec3A = new THREE.Vector3();
const _vec3B = new THREE.Vector3();
const _vec3C = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _quat = new THREE.Quaternion();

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
  const [walkFlyMode, setWalkFlyMode] = useState(false);
  const [walkFlashlight, setWalkFlashlight] = useState(false);
  const [webglLost, setWebglLost] = useState(false);

  const navToolRef = useRef(navTool);
  navToolRef.current = navTool;
  const projectionRef = useRef(projection);
  projectionRef.current = projection;
  const walkFlyRef = useRef(walkFlyMode);
  walkFlyRef.current = walkFlyMode;
  const walkFlashRef = useRef(walkFlashlight);
  walkFlashRef.current = walkFlashlight;

  // Engine refs preserved across React re-renders
  const engineRef = useRef<{
    renderer: THREE.WebGLRenderer;
    scene: THREE.Scene;
    perspCam: THREE.PerspectiveCamera;
    orthoCam: THREE.OrthographicCamera;
    getActiveCam: () => THREE.PerspectiveCamera | THREE.OrthographicCamera;
    villa: VillaSceneRefs;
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
    };
    isSoftwareGl: boolean;
    maxAnisotropy: number;
    requestRender: () => void;
    syncOverrides: () => void;
    syncFurniture: () => void;
    syncEnvironment: () => void;
    syncSectionBox: () => void;
    syncNodeVisibility: () => void;
    syncMeasureVisuals: () => void;
    setViewDirection: (dir: [number, number, number]) => void;
    doorSlideProgress: number;
    tourProgress: number;
    furnitureMap: Map<string, { group: THREE.Group; meshes: THREE.Mesh[] }>;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    resetCameraHome() {
      const eng = engineRef.current;
      if (!eng) return;
      eng.cameraState.goalPos = new THREE.Vector3(11.2, 6.4, 12.6);
      eng.cameraState.goalTarget = new THREE.Vector3(0, 1.3, 0.2);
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
    captureSnapshotDataUrl() {
      const eng = engineRef.current;
      if (!eng) return null;
      eng.renderer.render(eng.scene, eng.getActiveCam());
      return eng.renderer.domElement.toDataURL('image/png');
    },
    zoomToFit() {
      const eng = engineRef.current;
      if (!eng) return;
      eng.cameraState.goalPos = new THREE.Vector3(11.6, 6.8, 12.8);
      eng.cameraState.goalTarget = new THREE.Vector3(0.4, 1.1, 0.2);
      eng.requestRender();
    },
  }));

  // Mount Three.js renderer and scene ONCE (no React teardown on HUD updates)
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: false,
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
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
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

    // Mandatory RoomEnvironment PMREM for calibrated PBR reflections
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

    // Balanced 3-point warm/cool architectural lighting rig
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

    // Walkthrough flashlight attached to camera
    const flashlight = new THREE.SpotLight('#FFF4E0', 0, 18, Math.PI / 5, 0.45, 1.5);
    scene.add(flashlight);
    scene.add(flashlight.target);

    // 6 live clipping planes for Section Box
    const clipPlanes = [
      new THREE.Plane(new THREE.Vector3(1, 0, 0), 12), // min X
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), 12), // max X
      new THREE.Plane(new THREE.Vector3(0, 1, 0), 2), // min Y
      new THREE.Plane(new THREE.Vector3(0, -1, 0), 8), // max Y
      new THREE.Plane(new THREE.Vector3(0, 0, 1), 12), // min Z
      new THREE.Plane(new THREE.Vector3(0, 0, -1), 12), // max Z
    ];

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const materialsById = new Map(propsRef.current.materials.map((m) => [m.id, m]));
    const villa = buildVillaScene(propsRef.current.sceneType, materialsById, maxAnisotropy, clipPlanes);
    scene.add(villa.root);

    // Hover highlight face overlay (#4EB6F2 sky blue translucent tint + crisp wireframe)
    const hoverGeo = new THREE.BufferGeometry();
    const hoverOverlay = new THREE.Mesh(
      hoverGeo,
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
    };

    const syncCameras = () => {
      perspCam.position.copy(cameraState.pos);
      perspCam.lookAt(cameraState.target);
      orthoCam.position.copy(cameraState.pos);
      orthoCam.lookAt(cameraState.target);

      // Update ViewCube orientation smoothly (throttled to noticeable change)
      _vec3A.subVectors(cameraState.pos, cameraState.target).normalize();
      const ry = THREE.MathUtils.radToDeg(Math.atan2(_vec3A.x, _vec3A.z));
      const rx = THREE.MathUtils.radToDeg(-Math.asin(THREE.MathUtils.clamp(_vec3A.y, -0.99, 0.99)));
      setCubeRotation((prev) =>
        Math.abs(prev.rx - rx) > 0.7 || Math.abs(prev.ry - ry) > 0.7 ? { rx, ry } : prev,
      );
    };
    syncCameras();

    const furnitureMap = new Map<string, { group: THREE.Group; meshes: THREE.Mesh[] }>();

    // =========================================================================
    // On-demand render scheduler + software-WebGL afterDraw pacing
    // =========================================================================
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastFrameTime = performance.now();
    let fpsAccumulator = 0;
    let fpsFrames = 0;
    let lastTelemetryPush = 0;
    let disposed = false;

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
      if (propsRef.current.studioMode === 'walk' && keysDown.size > 0) return true;
      if (!isSoftwareGl && propsRef.current.environment.poolWaterRipples && propsRef.current.sceneType === 'villa') {
        return true;
      }
      return false;
    };

    const stepSimulation = (dt: number) => {
      const eng = engineRef.current;
      if (!eng) return;

      // Smooth camera transition damping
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

      // Smooth sliding grid door kinematics
      const targetDoor = propsRef.current.doorOpen ? 1 : 0;
      if (Math.abs(eng.doorSlideProgress - targetDoor) > 0.001) {
        const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-6.5 * dt);
        eng.doorSlideProgress = THREE.MathUtils.lerp(eng.doorSlideProgress, targetDoor, alpha);
        eng.villa.slidingDoorLeaf.position.x = THREE.MathUtils.lerp(-0.2, -2.55, eng.doorSlideProgress);
      }

      // Subtle pool water caustics drift
      if (propsRef.current.environment.poolWaterRipples && eng.villa.poolWaterMesh) {
        const wMat = eng.villa.poolWaterMesh.material as THREE.MeshStandardMaterial;
        if (wMat && wMat.map) {
          wMat.map.offset.x = (wMat.map.offset.x + dt * 0.035) % 1;
          wMat.map.offset.y = (wMat.map.offset.y + dt * 0.02) % 1;
        }
      }

      // Cinematic Path3D Drone Tour
      if (propsRef.current.tourPlaying && propsRef.current.savedCameras.length >= 2) {
        const cams = propsRef.current.savedCameras;
        eng.tourProgress = (eng.tourProgress + dt * 0.085) % 1;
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

      // Walkthrough First-Person WASD movement
      if (propsRef.current.studioMode === 'walk') {
        const sprint = keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') ? 2.1 : 1.0;
        const speed = 3.4 * sprint * dt;
        _forward.subVectors(cameraState.target, cameraState.pos);
        if (!walkFlyRef.current) _forward.y = 0;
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
        if (keysDown.has('Space')) {
          cameraState.pos.y += speed * 0.9;
          moved = true;
        }
        if (keysDown.has('KeyC')) {
          cameraState.pos.y = Math.max(0.85, cameraState.pos.y - speed * 0.9);
          moved = true;
        }
        if (!walkFlyRef.current && !keysDown.has('Space') && !keysDown.has('KeyC')) {
          const targetEye = propsRef.current.eyeHeightM + 0.14;
          cameraState.pos.y = THREE.MathUtils.lerp(cameraState.pos.y, targetEye, 0.18);
        }

        // Clamp within courtyard bounds
        cameraState.pos.x = THREE.MathUtils.clamp(cameraState.pos.x, -12, 13);
        cameraState.pos.z = THREE.MathUtils.clamp(cameraState.pos.z, -9, 13);

        // Update look target from yaw/pitch
        const dirX = Math.sin(cameraState.yaw) * Math.cos(cameraState.pitch);
        const dirY = Math.sin(cameraState.pitch);
        const dirZ = Math.cos(cameraState.yaw) * Math.cos(cameraState.pitch);
        cameraState.target.set(
          cameraState.pos.x + dirX * 4,
          cameraState.pos.y + dirY * 4,
          cameraState.pos.z + dirZ * 4,
        );

        // RMB zoom FOV damping
        const goalFov = rmbZoomHeld ? 26 : 52;
        if (Math.abs(perspCam.fov - goalFov) > 0.2) {
          perspCam.fov = THREE.MathUtils.lerp(perspCam.fov, goalFov, 0.2);
          perspCam.updateProjectionMatrix();
        }

        // Flashlight follows player view
        flashlight.intensity = walkFlashRef.current ? 4.2 : 0;
        flashlight.position.copy(cameraState.pos);
        flashlight.target.position.copy(cameraState.target);

        if (moved) syncCameras();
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

        // Throttled telemetry push (<= 2Hz so React stays silent)
        fpsFrames++;
        fpsAccumulator += dt;
        if (now - lastTelemetryPush > 700) {
          const avgFps = fpsAccumulator > 0 ? Math.round(fpsFrames / fpsAccumulator) : 60;
          fpsFrames = 0;
          fpsAccumulator = 0;
          lastTelemetryPush = now;
          const info = renderer.info;
          const matCount = propsRef.current.materials.length;
          const approxVram = Math.round(145 + info.memory.textures * 5.2 + matCount * 1.4);
          propsRef.current.onTelemetry({
            fps: Math.min(120, Math.max(1, isSoftwareGl ? Math.min(avgFps, 30) : avgFps)),
            vramMb: approxVram,
            triangles: info.render.triangles,
            drawCalls: info.render.calls,
            isSoftwareGl,
          });
        }

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsContinuousLoop()) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    };

    // =========================================================================
    // Sync functions for React state -> Three.js Scene
    // =========================================================================
    const syncOverrides = () => {
      const matLookup = new Map(propsRef.current.materials.map((m) => [m.id, m]));
      const overrides = propsRef.current.materialOverrides;

      const allMeshes = [
        ...villa.paintableMeshes,
        ...Array.from(furnitureMap.values()).flatMap((entry) => entry.meshes),
      ];

      for (const mesh of allMeshes) {
        const meta = mesh.userData as PaintableMeshMeta;
        if (!meta?.paintable) continue;
        const defaultMatDef = matLookup.get(meta.defaultMaterialId) ?? propsRef.current.materials[0];

        if (Array.isArray(mesh.material)) {
          for (let faceIdx = 0; faceIdx < mesh.material.length; faceIdx++) {
            const ov = resolveOverrideForFace(overrides, meta.nodeId, faceIdx, meta.islandId);
            const targetMatDef = (ov && matLookup.get(ov.materialId)) || defaultMatDef;
            const oldMat = mesh.material[faceIdx];
            mesh.material[faceIdx] = buildThreeMaterial(
              targetMatDef,
              maxAnisotropy,
              clipPlanes,
              ov ?? undefined,
            );
            oldMat.dispose();
          }
        } else {
          const ov = resolveOverrideForFace(overrides, meta.nodeId, 0, meta.islandId);
          const targetMatDef = (ov && matLookup.get(ov.materialId)) || defaultMatDef;
          const oldMat = mesh.material as THREE.Material;
          mesh.material = buildThreeMaterial(
            targetMatDef,
            maxAnisotropy,
            clipPlanes,
            ov ?? undefined,
          );
          oldMat.dispose();
        }
      }
      requestRender();
    };

    const syncFurniture = () => {
      const matLookup = new Map(propsRef.current.materials.map((m) => [m.id, m]));
      const catalogLookup = new Map(propsRef.current.furnitureCatalog.map((c) => [c.id, c]));
      const desiredIds = new Set(propsRef.current.placedFurniture.map((f) => f.id));

      // Remove deleted furniture
      for (const [id, entry] of furnitureMap.entries()) {
        if (!desiredIds.has(id)) {
          villa.furnitureContainer.remove(entry.group);
          furnitureMap.delete(id);
        }
      }

      // Add or update placed furniture
      for (const item of propsRef.current.placedFurniture) {
        const existing = furnitureMap.get(item.id);
        if (existing) {
          existing.group.position.set(...item.position);
          existing.group.rotation.set(
            THREE.MathUtils.degToRad(item.rotationDeg[0]),
            THREE.MathUtils.degToRad(item.rotationDeg[1]),
            THREE.MathUtils.degToRad(item.rotationDeg[2]),
          );
          existing.group.scale.set(...item.scale);
          existing.group.visible = item.visible;
        } else {
          const cat = catalogLookup.get(item.catalogId);
          if (!cat) continue;
          const built = buildPlacedFurnitureGroup(item, cat, matLookup, maxAnisotropy, clipPlanes);
          villa.furnitureContainer.add(built.group);
          furnitureMap.set(item.id, built);
        }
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

      if (env.preset === 'day') {
        scene.background = new THREE.Color('#B5D5F0');
        scene.fog = new THREE.FogExp2('#B5D5F0', 0.01);
        dirLight.color.set('#FFF7E8');
        dirLight.intensity = 2.75;
        hemiLight.color.set('#D8ECFF');
        hemiLight.groundColor.set('#6E6254');
        hemiLight.intensity = 0.98;
        villa.coveLight.intensity = 0.4;
        villa.poolLight.intensity = 0.55;
      } else if (env.preset === 'evening') {
        scene.background = new THREE.Color('#1E2D40');
        scene.fog = new THREE.FogExp2('#1E2D40', 0.012);
        dirLight.color.set('#FFB46E');
        dirLight.intensity = 2.35;
        hemiLight.color.set('#84AED8');
        hemiLight.groundColor.set('#44392F');
        hemiLight.intensity = 0.62;
        villa.coveLight.intensity = 2.6;
        villa.poolLight.intensity = 2.8;
      } else {
        scene.background = new THREE.Color('#0B1320');
        scene.fog = new THREE.FogExp2('#0B1320', 0.016);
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

    const syncNodeVisibility = () => {
      const isolated = propsRef.current.isolatedNodeId;
      for (const node of propsRef.current.sceneNodes) {
        const obj = villa.nodeGroups.get(node.id);
        if (!obj) continue;
        obj.visible = isolated ? node.id === isolated : node.visible;
      }
      requestRender();
    };

    const syncMeasureVisuals = () => {
      while (measureGroup.children.length > 0) {
        measureGroup.remove(measureGroup.children[0]);
      }
      const m = propsRef.current.measureState;
      const sphereGeo = new THREE.SphereGeometry(0.08, 12, 12);
      const pinMat = new THREE.MeshBasicMaterial({ color: '#4EB6F2' });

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
        const line = new THREE.Line(
          lineGeo,
          new THREE.LineBasicMaterial({ color: '#4EB6F2', depthTest: false }),
        );
        measureGroup.add(line);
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
      dirLight,
      hemiLight,
      flashlight,
      clipPlanes,
      hoverOverlay,
      measureGroup,
      cameraState,
      isSoftwareGl,
      maxAnisotropy,
      requestRender,
      syncOverrides,
      syncFurniture,
      syncEnvironment,
      syncSectionBox,
      syncNodeVisibility,
      syncMeasureVisuals,
      setViewDirection,
      doorSlideProgress: propsRef.current.doorOpen ? 1 : 0,
      tourProgress: 0,
      furnitureMap,
    };

    // Initial scene sync
    syncEnvironment();
    syncSectionBox();
    syncFurniture();
    syncOverrides();
    syncNodeVisibility();

    if (!isSoftwareGl) {
      renderer.compile(scene, perspCam);
    }
    requestRender();

    // =========================================================================
    // Raycasting + Revit-style Pointer & Keyboard Interaction
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const getRaycastHit = (clientX: number, clientY: number) => {
      const r = canvas.getBoundingClientRect();
      pointerNdc.x = ((clientX - r.left) / r.width) * 2 - 1;
      pointerNdc.y = -((clientY - r.top) / r.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, getActiveCam());
      const targets = [
        ...villa.paintableMeshes,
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

      // Build clean highlight geometry for the hovered face (or full mesh when slot/island)
      const srcGeo = mesh.geometry;
      const scope = propsRef.current.paintScope;
      const posAttr = srcGeo.attributes.position;
      const index = srcGeo.index;
      const triPositions: number[] = [];

      const pushTri = (a: number, b: number, c: number) => {
        triPositions.push(
          posAttr.getX(a),
          posAttr.getY(a),
          posAttr.getZ(a),
          posAttr.getX(b),
          posAttr.getY(b),
          posAttr.getZ(b),
          posAttr.getX(c),
          posAttr.getY(c),
          posAttr.getZ(c),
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

    let dragMode: 'none' | 'orbit' | 'pan' | 'walk_look' = 'none';
    let lastPtrX = 0;
    let lastPtrY = 0;
    let downX = 0;
    let downY = 0;
    let lastMmbClickTime = 0;
    let lastHoverCheck = 0;

    const onPointerDown = (e: PointerEvent) => {
      cameraState.goalPos = null;
      cameraState.goalTarget = null;
      if (propsRef.current.tourPlaying) propsRef.current.onStopTour();

      downX = e.clientX;
      downY = e.clientY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;

      if (propsRef.current.studioMode === 'walk') {
        if (e.button === 2) {
          rmbZoomHeld = true;
          requestRender();
          return;
        }
        dragMode = 'walk_look';
        canvas.setPointerCapture(e.pointerId);
        return;
      }

      // Revit-Style Camera Navigation:
      // MMB Hold = Pan | Shift + MMB Hold = Orbit | RMB Hold = Orbit (helpful trackpad fallback)
      if (e.button === 1) {
        e.preventDefault();
        const now = performance.now();
        if (now - lastMmbClickTime < 300) {
          // Double-click MMB = Zoom to Fit
          cameraState.goalPos = new THREE.Vector3(11.6, 6.8, 12.8);
          cameraState.goalTarget = new THREE.Vector3(0.4, 1.1, 0.2);
          requestRender();
          lastMmbClickTime = 0;
          return;
        }
        lastMmbClickTime = now;
        dragMode = e.shiftKey ? 'orbit' : 'pan';
        canvas.setPointerCapture(e.pointerId);
      } else if (e.button === 2) {
        dragMode = e.shiftKey ? 'pan' : 'orbit';
        canvas.setPointerCapture(e.pointerId);
      } else if (e.button === 0 && navToolRef.current !== 'auto') {
        dragMode = navToolRef.current;
        canvas.setPointerCapture(e.pointerId);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const dx = e.clientX - lastPtrX;
      const dy = e.clientY - lastPtrY;
      lastPtrX = e.clientX;
      lastPtrY = e.clientY;

      if (dragMode === 'orbit') {
        const sens = 0.0065 * propsRef.current.mouseSensitivity;
        const offset = _vec3A.subVectors(cameraState.pos, cameraState.target);
        const spherical = new THREE.Spherical().setFromVector3(offset);
        spherical.theta -= dx * sens;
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
        cameraState.yaw -= dx * sens;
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

      // Throttled hover raycast for Paint Face preview & Walk crosshair door detection
      const now = performance.now();
      if (now - lastHoverCheck < 55) return;
      lastHoverCheck = now;

      if (propsRef.current.studioMode === 'walk') {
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

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2 && rmbZoomHeld) {
        rmbZoomHeld = false;
        requestRender();
      }
      const wasDragging = dragMode !== 'none';
      dragMode = 'none';
      if (canvas.hasPointerCapture(e.pointerId)) {
        canvas.releasePointerCapture(e.pointerId);
      }

      // Distinguish genuine click from drag
      const movedDist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (movedDist > 6 || e.button !== 0 || (wasDragging && navToolRef.current !== 'auto')) return;
      if (propsRef.current.studioMode === 'walk') return;

      const hit = getRaycastHit(e.clientX, e.clientY);

      // Measure tool active
      if (propsRef.current.measureState.active && hit) {
        const pt: [number, number, number] = [
          Number(hit.point.x.toFixed(3)),
          Number(hit.point.y.toFixed(3)),
          Number(hit.point.z.toFixed(3)),
        ];
        const cur = propsRef.current.measureState;
        if (!cur.pointA || (cur.pointA && cur.pointB)) {
          propsRef.current.onUpdateMeasure({ active: true, pointA: pt, pointB: null, distanceMeters: null });
        } else {
          const dist = new THREE.Vector3(...cur.pointA).distanceTo(hit.point);
          propsRef.current.onUpdateMeasure({
            active: true,
            pointA: cur.pointA,
            pointB: pt,
            distanceMeters: Number(dist.toFixed(3)),
          });
        }
        return;
      }

      if (!hit) {
        propsRef.current.onSelectTarget({ kind: 'none' });
        return;
      }

      const mesh = hit.object as THREE.Mesh;
      const meta = mesh.userData as PaintableMeshMeta;
      const faceIdx = hit.face?.materialIndex ?? 0;

      // Eyedropper (Alt+Click or toolbar button)
      if (propsRef.current.eyedropperActive || e.altKey) {
        propsRef.current.onEyedropSurface(meta.nodeId, faceIdx, meta.islandId);
        return;
      }

      // Paint Face mode!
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

      // Select mode (furniture vs architectural surface)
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
      cameraState.goalPos = null;
      cameraState.goalTarget = null;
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

    // Drag-and-drop materials or furniture directly onto 3D viewport!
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
        propsRef.current.onDropFurnitureAt(furnId, [
          Number(hit.point.x.toFixed(2)),
          Number(Math.max(0.09, hit.point.y).toFixed(2)),
          Number(hit.point.z.toFixed(2)),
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
      if (propsRef.current.studioMode === 'walk') {
        if (e.code === 'KeyE') {
          propsRef.current.onToggleDoor();
        } else if (e.code === 'KeyV') {
          setWalkFlyMode((v) => !v);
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
      envRT.dispose();
      renderer.dispose();
      engineRef.current = null;
    };
  }, [props.sceneType]);

  // Reactive state syncs (never recreating WebGLRenderer!)
  useEffect(() => {
    engineRef.current?.syncOverrides();
  }, [props.materialOverrides, props.materials]);

  useEffect(() => {
    engineRef.current?.syncFurniture();
  }, [props.placedFurniture]);

  useEffect(() => {
    engineRef.current?.syncEnvironment();
  }, [props.environment]);

  useEffect(() => {
    engineRef.current?.syncSectionBox();
  }, [props.sectionBox]);

  useEffect(() => {
    engineRef.current?.syncNodeVisibility();
  }, [props.sceneNodes, props.isolatedNodeId]);

  useEffect(() => {
    engineRef.current?.syncMeasureVisuals();
  }, [props.measureState]);

  useEffect(() => {
    engineRef.current?.requestRender();
  }, [props.doorOpen, props.tourPlaying, projection]);

  // Position player cleanly on open courtyard path facing the sliding door when entering Walk mode
  useEffect(() => {
    const eng = engineRef.current;
    if (!eng) return;
    if (props.studioMode === 'walk') {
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
      eng.requestRender();
    } else {
      setWalkAimingDoor(false);
    }
  }, [props.studioMode, props.eyeHeightM]);

  const { lang, units, studioMode, cleanCapture } = props;

  const selectedFurniture =
    props.selectedTarget.kind === 'furniture'
      ? props.placedFurniture.find((f) => f.id === props.selectedTarget.furnitureId)
      : null;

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

  return (
    <div
      dir="ltr"
      className="relative flex-1 w-full h-full overflow-hidden bg-[#121922] mirva-ui-chrome"
      data-testid="viewport-container"
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="w-full h-full" />

      {webglLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[var(--sadeem-base)] p-6 text-center">
          <p className="text-sm font-semibold text-[var(--sadeem-text)]">
            WebGL Context Unavailable
          </p>
          <p className="mt-1 text-xs text-[var(--sadeem-muted)]">
            Enable WebGL2 hardware acceleration or reload SADEEM to restore the 3D Viewport.
          </p>
        </div>
      )}

      {/* Clean Capture Exit Chip */}
      {cleanCapture && (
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

      {/* Interactive 3D ViewCube (Top-Right, physically LTR, hidden in Clean Capture & Walk) */}
      {!cleanCapture && studioMode !== 'walk' && (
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

          {/* 3D CSS Cube synced to Three.js camera */}
          <div
            className="relative flex h-[74px] w-[74px] items-center justify-center"
            style={{ perspective: '260px' }}
          >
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

          {/* Corner ISO Quick Snap */}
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

      {/* Floating Paint Face Scope Bar (shown in Paint Face mode) */}
      {!cleanCapture && studioMode === 'paint' && (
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
      {!cleanCapture && hoverInfo && (studioMode === 'paint' || props.eyedropperActive) && (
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

      {/* Active Transform Gizmo Bar when Placed Furniture is Selected */}
      {!cleanCapture && selectedFurniture && studioMode !== 'walk' && (
        <div
          dir="ltr"
          className="absolute top-3 left-3 z-50 flex items-center gap-1 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] p-1"
        >
          {(
            [
              { id: 'translate', icon: Move, label: `${t(lang, 'gizmoMove')} [G]` },
              { id: 'rotate', icon: RotateCw, label: `${t(lang, 'gizmoRotate')} [R]` },
              { id: 'scale', icon: Scale, label: `${t(lang, 'gizmoScale')} [S]` },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = props.transformMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => props.onTransformModeChange(item.id)}
                className={`flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${
                  active
                    ? 'bg-[#4EB6F2] text-[#071A26]'
                    : 'text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
          {props.transformMode === 'rotate' && (
            <button
              type="button"
              onClick={() =>
                props.onAngleSnapChange(
                  props.angleSnapDeg === 15 ? 45 : props.angleSnapDeg === 45 ? 90 : 15,
                )
              }
              className="rounded-md border border-[var(--sadeem-border)] px-2 py-1 text-[11px] font-mono-tabular text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
              title={t(lang, 'angleSnap')}
            >
              {props.angleSnapDeg}°
            </button>
          )}
          <div className="mx-0.5 h-4 w-px bg-[var(--sadeem-border)]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => props.onDuplicateFurniture(selectedFurniture.id)}
            aria-label={t(lang, 'gizmoDuplicate')}
            title={`${t(lang, 'gizmoDuplicate')} [Ctrl+D]`}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--sadeem-text)] hover:bg-[var(--sadeem-elevated)]"
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => props.onDeleteFurniture(selectedFurniture.id)}
            aria-label={t(lang, 'gizmoDelete')}
            title={t(lang, 'gizmoDelete')}
            className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--sadeem-danger)] hover:bg-[var(--sadeem-elevated)]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Live Section Box Floating Sliders (when enabled) */}
      {!cleanCapture && props.sectionBox.enabled && studioMode !== 'walk' && (
        <div
          dir="ltr"
          className="absolute bottom-14 left-3 z-50 w-60 rounded-lg border border-[var(--sadeem-border)] bg-[var(--sadeem-surface-overlay)] p-2.5 text-xs text-[var(--sadeem-text)]"
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-[var(--sadeem-accent-text)]">
              {t(lang, 'sectionBox')}
            </span>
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
              <span className="w-11 font-mono-tabular text-[11px] text-[var(--sadeem-muted)]">
                {label}
              </span>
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

      {/* Measure Tool Readout Bar */}
      {!cleanCapture && props.measureState.active && studioMode !== 'walk' && (
        <div
          dir="ltr"
          className="absolute bottom-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 rounded-lg border border-[#4EB6F2]/60 bg-[var(--sadeem-surface-overlay)] px-3 py-1.5 text-xs text-[var(--sadeem-text)]"
        >
          <Ruler className="h-3.5 w-3.5 text-[#4EB6F2]" aria-hidden="true" />
          {props.measureState.distanceMeters !== null ? (
            <span className="font-mono-tabular text-sm font-bold text-[#4EB6F2]" translate="no">
              {formatUnitDistance(props.measureState.distanceMeters, units)}
            </span>
          ) : (
            <span className="text-[var(--sadeem-muted)]">{t(lang, 'measureHint')}</span>
          )}
          <button
            type="button"
            onClick={() =>
              props.onUpdateMeasure({ active: true, pointA: null, pointB: null, distanceMeters: null })
            }
            className="rounded border border-[var(--sadeem-border)] px-2 py-0.5 text-[11px] hover:bg-[var(--sadeem-elevated)]"
          >
            {t(lang, 'measureReset')}
          </button>
        </div>
      )}

      {/* Minimal Floating Revit Navigation Pill for Trackpad / Stylus Users */}
      {!cleanCapture && studioMode !== 'walk' && (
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
          <span
            className="hidden sm:inline px-2 text-[10px] font-mono-tabular text-[var(--sadeem-muted)]"
            translate="no"
          >
            MMB Pan · Shift+MMB Orbit
          </span>
        </div>
      )}

      {/* Walkthrough Mode Crosshair (7px white -> 11px warm gold #FFD27F on interactive door) & Hint Bar */}
      {!cleanCapture && studioMode === 'walk' && (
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
