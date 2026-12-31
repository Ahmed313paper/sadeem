import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePolycount,
  applyMaterialOverride,
  autoMapRevitSurface,
  buildSadeemProjectJson,
  createInitialHistory,
  findLatestSadeemRelease,
  formatUnitDistance,
  jumpToHistoryIndex,
  parseSadeemVersionTag,
  pushHistory,
  redoHistory,
  resolveEscapeAction,
  resolveOverrideForFace,
  undoHistory,
} from './projectLogic';
import {
  applyClearanceOffset,
  computeAdaptiveQualityStep,
  computeContrastTextColor,
  computeMeasurementMetrics,
  computePolygonAreaM2,
  computeSmartReloadDiff,
  computeSolarPosition,
  computeTemporaryClearances,
  DEFAULT_INPUT_BINDINGS,
  detectInputConflict,
  evaluateSceneHealth,
  generateArrayCopies,
  kelvinToHex,
  swapInputBindings,
} from './phase2Logic';
import { DEFAULT_MATERIALS } from '../data/materials';
import {
  INITIAL_AUDIO_EMITTERS,
  INITIAL_CAMERAS,
  INITIAL_CUSTOM_LIGHTS,
  INITIAL_DESIGN_VARIANTS,
  INITIAL_DRONE_TOUR,
  INITIAL_HOTSPOTS,
  INITIAL_LEVELS,
  INITIAL_PROJECTS,
  VILLA_INITIAL_NODES,
} from '../data/furniture';
import { EnvironmentState, HistorySnapshot, PlacedFurnitureItem } from '../types/sadeem';

const sampleEnv: EnvironmentState = {
  preset: 'evening',
  sunAzimuthDeg: 235,
  sunElevationDeg: 24,
  timeOfDayHours: 17.5,
  hdriId: 'polyhaven:kloppenheim_06_puresky_1k',
  tonemap: 'AgX',
  exposure: 1.08,
  contrast: 1.02,
  saturation: 1.04,
  warmth: 0.08,
  ssao: true,
  glow: true,
  poolWaterRipples: true,
  sunPath: {
    city: 'Baghdad',
    lat: 33.31,
    lon: 44.36,
    month: 6,
    hour: 17.5,
    northDeg: 0,
    playingDayAnim: false,
  },
  weather: {
    clouds: 0.35,
    fog: 0.08,
    rain: false,
    wetGroundSheen: false,
    windStrength: 0.25,
  },
};

const emptySnap: HistorySnapshot = {
  materialOverrides: [],
  placedFurniture: [],
  customLights: [],
  audioEmitters: [],
  hotspots: [],
  environment: sampleEnv,
  sectionBox: { enabled: false, min: [-10, -2, -10], max: [10, 6, 10] },
};

test('Undo / Redo history pushes named commands, jumps cleanly, and preserves order', () => {
  const h0 = createInitialHistory(emptySnap);
  const h1 = pushHistory(h0, { ...emptySnap, environment: { ...sampleEnv, preset: 'day' } }, 'Day Mood', 'نهار');
  const h2 = pushHistory(h1, { ...emptySnap, environment: { ...sampleEnv, preset: 'night' } }, 'Night Mood', 'ليل');
  assert.equal(h2.present.snapshot.environment.preset, 'night');
  assert.equal(h2.present.labelEn, 'Night Mood');

  const jumped = jumpToHistoryIndex(h2, 1);
  assert.equal(jumped.present.snapshot.environment.preset, 'day');
  assert.equal(jumped.past.length, 1);
  assert.equal(jumped.future.length, 1);

  const undone = undoHistory(jumped);
  assert.equal(undone.present.snapshot.environment.preset, 'evening');
  const redone = redoHistory(undone);
  assert.equal(redone.present.snapshot.environment.preset, 'day');
});

test('Paint Face tool supports face, append coplanar faces, island, material_slot, and replace_matching', () => {
  const brick = DEFAULT_MATERIALS.find((m) => m.id === 'polyhaven:warm_terracotta_brick_2k')!;
  const marble = DEFAULT_MATERIALS.find((m) => m.id === 'polyhaven:cream_veined_marble_2k')!;

  const ov1 = applyMaterialOverride(
    [],
    {
      targetNode: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      scope: 'face',
      faceIds: [4],
      material: brick,
    },
    VILLA_INITIAL_NODES,
  );
  assert.equal(resolveOverrideForFace(ov1, 'Living_Wall_North', 4)?.materialId, brick.id);
  assert.equal(resolveOverrideForFace(ov1, 'Living_Wall_North', 2), null);

  const ov2 = applyMaterialOverride(
    ov1,
    {
      targetNode: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      scope: 'face',
      faceIds: [5],
      material: brick,
      appendFaces: true,
    },
    VILLA_INITIAL_NODES,
  );
  assert.deepEqual(ov2[0].faceIds, [4, 5]);

  const ov3 = applyMaterialOverride(
    ov2,
    {
      targetNode: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      scope: 'replace_matching',
      faceIds: [0],
      material: marble,
    },
    VILLA_INITIAL_NODES,
  );
  assert.equal(resolveOverrideForFace(ov3, 'Living_Wall_North', 1)?.materialId, marble.id);
  assert.equal(resolveOverrideForFace(ov3, 'Living_Wall_West', 3)?.materialId, marble.id);
});

test('Auto-map matches Revit surface names to appropriate CC0 PBR materials', () => {
  assert.equal(autoMapRevitSurface('Revit_Wall_Brick_Exterior', DEFAULT_MATERIALS)?.category, 'brick_masonry');
  assert.equal(autoMapRevitSurface('Curtain_Wall_Glass_Panel', DEFAULT_MATERIALS)?.category, 'glass_translucent');
  assert.equal(autoMapRevitSurface('Courtyard_Pool_Water_Surface', DEFAULT_MATERIALS)?.category, 'water_emissive');
});

test('Semver parser and GitHub sadeem-vX.Y.Z release filter ignore drafts and prereleases', () => {
  assert.deepEqual(parseSadeemVersionTag('sadeem-v1.2.4'), [1, 2, 4]);
  assert.equal(parseSadeemVersionTag('v1.2.4'), null);
  const res = findLatestSadeemRelease(
    [
      { tag_name: 'sadeem-v2.0.0', draft: true, prerelease: false },
      { tag_name: 'sadeem-v1.3.0', draft: false, prerelease: true },
      { tag_name: 'sadeem-v1.1.2', draft: false, prerelease: false },
    ],
    [1, 0, 0],
  );
  assert.equal(res.hasPublished, true);
  assert.equal(res.updateAvailable, true);
  assert.equal(res.parsedVersion, 'V1.1.2');
});

test('Polycount analyzer, Scene Health & unit formatting return accurate workstation thresholds', () => {
  assert.equal(analyzePolycount(18000), 'optimal');
  assert.equal(analyzePolycount(55000), 'moderate');
  assert.equal(analyzePolycount(2410205), 'heavy');
  assert.equal(formatUnitDistance(2.45, 'm'), '2.45 m');
  assert.equal(formatUnitDistance(2.45, 'cm'), '245.0 cm');

  const health = evaluateSceneHealth(VILLA_INITIAL_NODES, []);
  assert.equal(health.status, 'heavy'); // Because Door-111 has 2.4M tris
  assert.ok(health.criticalNodes.some((n) => n.id === 'Door-111'));
});

test('buildSadeemProjectJson emits exact non-destructive v1.1 schema with all Phase 2 sections', () => {
  const doc = buildSadeemProjectJson({
    project: INITIAL_PROJECTS[0],
    overrides: [],
    placedFurniture: [],
    customLights: INITIAL_CUSTOM_LIGHTS,
    audioEmitters: INITIAL_AUDIO_EMITTERS,
    hotspots: INITIAL_HOTSPOTS,
    levels: INITIAL_LEVELS,
    nodes: VILLA_INITIAL_NODES,
    environment: sampleEnv,
    cameras: INITIAL_CAMERAS,
    droneTour: INITIAL_DRONE_TOUR,
    variants: INITIAL_DESIGN_VARIANTS,
    sectionBox: { enabled: true, min: [-5, -1, -5], max: [5, 4, 5] },
  });
  assert.equal(doc.schema_version, '1.1');
  assert.equal(doc.app, 'com.mirva.sadeem');
  assert.equal(doc.levels.length, 4);
  assert.equal(doc.doors.length, 2);
  assert.equal(doc.custom_lights.length, 2);
  assert.equal(doc.audio_emitters.length, 2);
  assert.equal(doc.hotspots.length, 3);
  assert.equal(doc.environment.sun_path.city, 'Baghdad');
  assert.equal(doc.drone_tour.keyframes.length, 4);
});

test('Phase 2 Solar Sun Path, Kelvin-to-Hex, and WCAG contrast computation work accurately', () => {
  const noon = computeSolarPosition(33.31, 6, 12, 0);
  const sunset = computeSolarPosition(33.31, 6, 18.5, 0);
  assert.ok(noon.elevationDeg > 70, 'Baghdad June noon elevation should be > 70 deg');
  assert.ok(sunset.elevationDeg < 25, 'Baghdad June evening elevation should be low');
  assert.equal(kelvinToHex(6500), '#FFFEFA');
  assert.ok(kelvinToHex(2400).startsWith('#FF'), 'Warm 2400K should have full red channel');
  assert.equal(computeContrastTextColor('#4EB6F2'), '#071A26');
  assert.equal(computeContrastTextColor('#071A26'), '#FFFFFF');
});

test('Phase 2 CAD Polygon Area, Temporary Wall Clearances, and Array Copy compute exact coordinates', () => {
  const square: [number, number, number][] = [
    [0, 0, 0],
    [4, 0, 0],
    [4, 0, 3],
    [0, 0, 3],
  ];
  assert.equal(computePolygonAreaM2(square), 12);
  const m = computeMeasurementMetrics([[0, 0, 0], [3, 2, 4]], 'distance');
  assert.equal(m.deltaXZM, 5);
  assert.equal(m.deltaYM, 2);

  const clr = computeTemporaryClearances([0, 0, 0], 0.5, 0.5);
  assert.ok(clr.distWestM > 5);
  const shifted = applyClearanceOffset([0, 0, 0], 0.5, 0.5, 'west', 1.2);
  assert.equal(computeTemporaryClearances(shifted, 0.5, 0.5).distWestM, 1.2);

  const srcItem: PlacedFurnitureItem = {
    id: 'chair_1',
    catalogId: 'glb:walnut_dining_chair',
    name: 'Chair',
    position: [0, 0.1, 0],
    rotationDeg: [0, 0, 0],
    scale: [1, 1, 1],
    snapToSurface: true,
    collisionEnabled: true,
    triangles: 11200,
    visible: true,
    locked: false,
  };
  const copies = generateArrayCopies(srcItem, 4, 1.0, 'x');
  assert.equal(copies.length, 3);
  assert.equal(copies[2].position[0], 3);
});

test('Phase 2 Smart Reload Diff, Input Conflict Swap, Adaptive FPS Guard, and Escape hierarchy', () => {
  const incoming = [
    ...VILLA_INITIAL_NODES.slice(0, 5),
    {
      ...VILLA_INITIAL_NODES[0],
      id: 'New_Courtyard_Pergola_Beam',
      labelEn: 'New Pergola Beam',
    },
  ];
  const diff = computeSmartReloadDiff(VILLA_INITIAL_NODES, incoming);
  assert.equal(diff.preserved.length, 5);
  assert.equal(diff.added.length, 1);
  assert.equal(diff.removed.length, VILLA_INITIAL_NODES.length - 5);

  assert.equal(detectInputConflict(DEFAULT_INPUT_BINDINGS.keyboard, 'flashlight', 'KeyE'), 'interact');
  const swapped = swapInputBindings(DEFAULT_INPUT_BINDINGS.keyboard, 'flashlight', 'interact');
  assert.equal(swapped.flashlight, 'KeyE');
  assert.equal(swapped.interact, 'KeyF');

  assert.equal(computeAdaptiveQualityStep(22, 30, 0), 1);
  assert.equal(computeAdaptiveQualityStep(50, 30, 2), 1);

  assert.equal(
    resolveEscapeAction({
      hasOpenModal: false,
      cleanCapture: false,
      eyedropperActive: false,
      measureActive: false,
      studioMode: 'walk',
      settingsOpenInStudio: false,
      screen: 'studio',
      hubTab: 'projects',
      settingsSubPageOpen: false,
      playModeActive: true,
    }),
    'toggle_play_pause',
  );
});
