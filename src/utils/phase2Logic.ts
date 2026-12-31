import {
  BindableActionId,
  InputBindingsConfig,
  MeasureMode,
  PlacedFurnitureItem,
  PolyTier,
  SceneNodeInfo,
} from '../types/sadeem';

export const DEFAULT_INPUT_BINDINGS: InputBindingsConfig = {
  activeGlyphs: 'auto',
  keyboard: {
    move_forward: 'KeyW',
    move_back: 'KeyS',
    move_left: 'KeyA',
    move_right: 'KeyD',
    sprint: 'ShiftLeft',
    jump_swim_up: 'Space',
    crouch_dive: 'KeyC',
    interact: 'KeyE',
    toggle_fly: 'KeyV',
    flashlight: 'KeyF',
    cycle_lighting: 'KeyN',
    zoom_camera: 'MouseRight',
    measure_tool: 'KeyM',
    play_mode: 'F5',
    clean_capture: 'KeyP',
    pause_menu: 'Escape',
  },
  mouse: {
    sensitivity: 1.0,
    zoomSpeed: 1.0,
    invertX: false,
    invertY: false,
    panButton: 'MMB',
    orbitModifier: 'Shift+MMB',
  },
  gamepad: {
    deadzone: 0.15,
    sensitivity: 1.0,
    invertX: false,
    invertY: false,
    vibration: true,
    lookSmoothing: 0.25,
    buttons: {
      move_forward: 'LS Up',
      move_back: 'LS Down',
      move_left: 'LS Left',
      move_right: 'LS Right',
      sprint: 'L3 / LB',
      jump_swim_up: 'Btn0 (A/×)',
      crouch_dive: 'Btn1 (B/○)',
      interact: 'Btn2 (X/□)',
      toggle_fly: 'Btn3 (Y/△)',
      flashlight: 'RT / R2',
      cycle_lighting: 'D-Pad Up/Down',
      zoom_camera: 'LT / L2',
      measure_tool: 'Back / Share',
      play_mode: 'RB / R1',
      clean_capture: 'D-Pad Right',
      pause_menu: 'Start / Options',
    },
  },
};

export interface SolarCityPreset {
  id: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lon: number;
}

export const SOLAR_CITY_PRESETS: SolarCityPreset[] = [
  { id: 'Baghdad', nameEn: 'Baghdad', nameAr: 'بغداد', lat: 33.31, lon: 44.36 },
  { id: 'Cairo', nameEn: 'Cairo', nameAr: 'القاهرة', lat: 30.04, lon: 31.24 },
  { id: 'Dubai', nameEn: 'Dubai', nameAr: 'دبي', lat: 25.2, lon: 55.27 },
  { id: 'London', nameEn: 'London', nameAr: 'لندن', lat: 51.51, lon: -0.13 },
  { id: 'Tokyo', nameEn: 'Tokyo', nameAr: 'طوكيو', lat: 35.68, lon: 139.69 },
];

/**
 * Astronomical Sun Path calculator (NOAA/solar declination approximation).
 * Returns solar elevationDeg (-90..90) and azimuthDeg (0..360, adjusted by site northDeg).
 */
export function computeSolarPosition(
  latDeg: number,
  month: number,
  hour: number,
  northDeg = 0,
): { elevationDeg: number; azimuthDeg: number } {
  const dayOfYear = Math.min(365, Math.max(1, Math.round((month - 1) * 30.44 + 15)));
  const declRad = (23.44 * Math.PI) / 180 * Math.sin(((2 * Math.PI) / 365) * (dayOfYear - 81));
  const latRad = (latDeg * Math.PI) / 180;
  const hourAngleRad = ((hour - 12) * 15 * Math.PI) / 180;

  const sinEl =
    Math.sin(latRad) * Math.sin(declRad) +
    Math.cos(latRad) * Math.cos(declRad) * Math.cos(hourAngleRad);
  const elRad = Math.asin(Math.max(-1, Math.min(1, sinEl)));
  const cosEl = Math.max(0.0001, Math.cos(elRad));

  const cosAz =
    (Math.sin(declRad) - Math.sin(elRad) * Math.sin(latRad)) / (cosEl * Math.max(0.0001, Math.cos(latRad)));
  let azDeg = (Math.acos(Math.max(-1, Math.min(1, cosAz))) * 180) / Math.PI;
  if (hour > 12) {
    azDeg = 360 - azDeg;
  }
  const adjustedAz = ((azDeg + northDeg) % 360 + 360) % 360;
  return {
    elevationDeg: Number(((elRad * 180) / Math.PI).toFixed(1)),
    azimuthDeg: Number(adjustedAz.toFixed(1)),
  };
}

/**
 * Accurate Tanner blackbody approximation converting 2200K-6500K color temperature to #RRGGBB.
 */
export function kelvinToHex(kelvin: number): string {
  const k = Math.max(1500, Math.min(12000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;

  if (k <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(k) - 161.1195681661;
    b = k <= 19 ? 0 : 138.5177312231 * Math.log(k - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(k - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(k - 60, -0.0755148492);
    b = 255;
  }

  const clampHex = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v)))
      .toString(16)
      .padStart(2, '0');
  return `#${clampHex(r)}${clampHex(g)}${clampHex(b)}`.toUpperCase();
}

/**
 * Computes closed polygon area on the horizontal XZ plane using the Shoelace formula.
 */
export function computePolygonAreaM2(points: [number, number, number][]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const [x1, , z1] = points[i];
    const [x2, , z2] = points[(i + 1) % points.length];
    sum += x1 * z2 - x2 * z1;
  }
  return Number((Math.abs(sum) * 0.5).toFixed(2));
}

export function computeMeasurementMetrics(
  points: [number, number, number][],
  mode: MeasureMode,
): { distanceM: number; deltaXZM: number; deltaYM: number; areaM2: number } {
  if (points.length < 2) {
    return { distanceM: 0, deltaXZM: 0, deltaYM: 0, areaM2: 0 };
  }
  if (mode === 'area') {
    let perim = 0;
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      const b = points[(i + 1) % points.length];
      perim += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    }
    return {
      distanceM: Number(perim.toFixed(2)),
      deltaXZM: Number(perim.toFixed(2)),
      deltaYM: 0,
      areaM2: computePolygonAreaM2(points),
    };
  }
  const a = points[0];
  const b = points[1];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const deltaXZM = mode === 'height' ? 0 : Math.hypot(dx, dz);
  const deltaYM = Math.abs(dy);
  const distanceM = mode === 'height' ? deltaYM : Math.hypot(dx, dy, dz);
  return {
    distanceM: Number(distanceM.toFixed(2)),
    deltaXZM: Number(deltaXZM.toFixed(2)),
    deltaYM: Number(deltaYM.toFixed(2)),
    areaM2: 0,
  };
}

export function formatAreaValue(areaM2: number, unit: 'm2' | 'ft2'): string {
  if (unit === 'ft2') {
    return `${(areaM2 * 10.7639).toFixed(1)} ft²`;
  }
  return `${areaM2.toFixed(2)} m²`;
}

/**
 * Revit-style live temporary dimensions from a placed furniture bounding box to nearest opposing walls.
 */
export interface TempClearances {
  westWallX: number;
  eastWallX: number;
  northWallZ: number;
  southWallZ: number;
  distWestM: number;
  distEastM: number;
  distNorthM: number;
  distSouthM: number;
}

export const VILLA_ROOM_BOUNDS = {
  westWallX: -6.08,
  eastWallX: 8.9,
  northWallZ: -6.18,
  southWallZ: 7.4,
};

export function computeTemporaryClearances(
  pos: [number, number, number],
  halfW: number,
  halfD: number,
  bounds = VILLA_ROOM_BOUNDS,
): TempClearances {
  const distWestM = Math.max(0, Number(((pos[0] - halfW) - bounds.westWallX).toFixed(2)));
  const distEastM = Math.max(0, Number((bounds.eastWallX - (pos[0] + halfW)).toFixed(2)));
  const distNorthM = Math.max(0, Number(((pos[2] - halfD) - bounds.northWallZ).toFixed(2)));
  const distSouthM = Math.max(0, Number((bounds.southWallZ - (pos[2] + halfD)).toFixed(2)));
  return {
    ...bounds,
    distWestM,
    distEastM,
    distNorthM,
    distSouthM,
  };
}

export function applyClearanceOffset(
  pos: [number, number, number],
  halfW: number,
  halfD: number,
  side: 'west' | 'east' | 'north' | 'south',
  desiredMeters: number,
  bounds = VILLA_ROOM_BOUNDS,
): [number, number, number] {
  const d = Math.max(0, desiredMeters);
  const next: [number, number, number] = [...pos];
  if (side === 'west') next[0] = Number((bounds.westWallX + halfW + d).toFixed(3));
  if (side === 'east') next[0] = Number((bounds.eastWallX - halfW - d).toFixed(3));
  if (side === 'north') next[2] = Number((bounds.northWallZ + halfD + d).toFixed(3));
  if (side === 'south') next[2] = Number((bounds.southWallZ - halfD - d).toFixed(3));
  return next;
}

/**
 * Generates linear array copies of a placed furniture item along local X or Z axis.
 */
export function generateArrayCopies(
  source: PlacedFurnitureItem,
  count: number,
  spacingM: number,
  axis: 'x' | 'z',
  fitTotalDistance = false,
  totalDistanceM = 4,
): PlacedFurnitureItem[] {
  const clampedCount = Math.max(2, Math.min(20, Math.round(count)));
  const step = fitTotalDistance ? totalDistanceM / (clampedCount - 1) : spacingM;
  const yawRad = (source.rotationDeg[1] * Math.PI) / 180;
  const dirX = axis === 'x' ? Math.cos(yawRad) : Math.sin(yawRad);
  const dirZ = axis === 'x' ? -Math.sin(yawRad) : Math.cos(yawRad);

  const copies: PlacedFurnitureItem[] = [];
  for (let i = 1; i < clampedCount; i++) {
    const dist = step * i;
    copies.push({
      ...source,
      id: `${source.id}_arr_${i}_${Date.now().toString(36)}`,
      name: `${source.name} #${i + 1}`,
      position: [
        Number((source.position[0] + dirX * dist).toFixed(3)),
        source.position[1],
        Number((source.position[2] + dirZ * dist).toFixed(3)),
      ],
    });
  }
  return copies;
}

/**
 * Smart Reload Diff Analyzer: matches incoming GLB nodes against current scene nodes.
 */
export interface ReloadDiffSummary {
  preserved: SceneNodeInfo[];
  added: SceneNodeInfo[];
  removed: SceneNodeInfo[];
}

export function computeSmartReloadDiff(
  currentNodes: SceneNodeInfo[],
  incomingNodes: SceneNodeInfo[],
): ReloadDiffSummary {
  const curById = new Map(currentNodes.map((n) => [n.id, n]));
  const incById = new Map(incomingNodes.map((n) => [n.id, n]));

  const preserved: SceneNodeInfo[] = [];
  const added: SceneNodeInfo[] = [];
  const removed: SceneNodeInfo[] = [];

  for (const inc of incomingNodes) {
    if (curById.has(inc.id)) {
      preserved.push(inc);
    } else {
      added.push(inc);
    }
  }
  for (const cur of currentNodes) {
    if (!incById.has(cur.id)) {
      removed.push(cur);
    }
  }
  return { preserved, added, removed };
}

/**
 * Evaluates overall ThinkPad P51 / 4GB VRAM scene health & per-asset polycount warnings.
 */
export interface SceneHealthReport {
  status: PolyTier;
  totalTriangles: number;
  estimatedVramMb: number;
  warningNodes: SceneNodeInfo[];
  criticalNodes: SceneNodeInfo[];
}

export function evaluateSceneHealth(
  nodes: SceneNodeInfo[],
  placedFurniture: PlacedFurnitureItem[],
): SceneHealthReport {
  const visibleNodes = nodes.filter((n) => n.visible);
  const nodeTris = visibleNodes.reduce((sum, n) => sum + n.triangles, 0);
  const furnTris = placedFurniture.filter((f) => f.visible).reduce((sum, f) => sum + f.triangles, 0);
  const totalTriangles = nodeTris + furnTris;
  const criticalNodes = visibleNodes.filter((n) => n.triangles > 500_000 || n.highPolyWarning);
  const warningNodes = visibleNodes.filter(
    (n) => n.triangles > 100_000 && n.triangles <= 500_000 && !n.highPolyWarning,
  );
  const estimatedVramMb = Math.round(180 + totalTriangles / 12000 + placedFurniture.length * 8);
  const status: PolyTier =
    criticalNodes.length > 0 || totalTriangles > 1_000_000
      ? 'heavy'
      : warningNodes.length > 0 || totalTriangles > 250_000
        ? 'moderate'
        : 'optimal';
  return { status, totalTriangles, estimatedVramMb, warningNodes, criticalNodes };
}

/**
 * Detects conflicting keybinds and supports atomic swap.
 */
export function detectInputConflict(
  bindings: Record<BindableActionId, string>,
  targetAction: BindableActionId,
  newKey: string,
): BindableActionId | null {
  for (const [act, key] of Object.entries(bindings) as Array<[BindableActionId, string]>) {
    if (act !== targetAction && key === newKey) {
      return act;
    }
  }
  return null;
}

export function swapInputBindings(
  bindings: Record<BindableActionId, string>,
  actionA: BindableActionId,
  actionB: BindableActionId,
): Record<BindableActionId, string> {
  return {
    ...bindings,
    [actionA]: bindings[actionB],
    [actionB]: bindings[actionA],
  };
}

/**
 * Adaptive Performance Scaling step computation for Quadro M2200 4GB VRAM profile.
 */
export function computeAdaptiveQualityStep(
  avgFps: number,
  targetFloor: number,
  currentLevel: number,
): number {
  if (avgFps < targetFloor && currentLevel < 4) {
    return currentLevel + 1;
  }
  if (avgFps > targetFloor + 12 && currentLevel > 0) {
    return currentLevel - 1;
  }
  return currentLevel;
}

/**
 * WCAG 2.2 relative luminance contrast selector (#071A26 dark ink vs #FFFFFF light ink).
 */
export function computeContrastTextColor(hexBg: string): '#071A26' | '#FFFFFF' {
  const clean = hexBg.replace('#', '');
  if (clean.length !== 6) return '#071A26';
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  return luminance > 0.32 ? '#071A26' : '#FFFFFF';
}
