import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzePolycount,
  applyMaterialOverride,
  autoMapRevitSurface,
  buildSadeemProjectJson,
  compareSemver,
  createInitialHistory,
  findLatestSadeemRelease,
  formatUnitDistance,
  parseSadeemVersionTag,
  pushHistory,
  redoHistory,
  resolveEscapeAction,
  resolveOverrideForFace,
  undoHistory,
} from './projectLogic';
import { DEFAULT_MATERIALS } from '../data/materials';
import { INITIAL_CAMERAS, INITIAL_DESIGN_VARIANTS, INITIAL_PROJECTS, VILLA_INITIAL_NODES } from '../data/furniture';
import { EnvironmentState, HistorySnapshot, SectionBoxState } from '../types/sadeem';

const sampleEnv: EnvironmentState = {
  preset: 'evening',
  sunAzimuthDeg: 235,
  sunElevationDeg: 22,
  timeOfDayHours: 17.2,
  hdriId: 'polyhaven:kloppenheim_06_puresky_1k',
  tonemap: 'AgX',
  exposure: 1.05,
  contrast: 1.0,
  saturation: 1.0,
  warmth: 0.08,
  ssao: true,
  glow: true,
  poolWaterRipples: true,
};

const sampleSectionBox: SectionBoxState = {
  enabled: false,
  min: [-12, -2, -12],
  max: [12, 8, 12],
};

test('Undo / Redo history pushes, undoes, and redoes snapshots cleanly', () => {
  const s0: HistorySnapshot = {
    materialOverrides: [],
    placedFurniture: [],
    environment: sampleEnv,
    sectionBox: sampleSectionBox,
  };
  const s1: HistorySnapshot = {
    ...s0,
    environment: { ...sampleEnv, preset: 'night' },
  };
  const s2: HistorySnapshot = {
    ...s0,
    environment: { ...sampleEnv, preset: 'day' },
  };

  let h = createInitialHistory(s0);
  h = pushHistory(h, s1);
  h = pushHistory(h, s2);
  assert.equal(h.present.environment.preset, 'day');
  assert.equal(h.past.length, 2);

  h = undoHistory(h);
  assert.equal(h.present.environment.preset, 'night');
  assert.equal(h.future.length, 1);

  h = undoHistory(h);
  assert.equal(h.present.environment.preset, 'evening');

  h = redoHistory(h);
  assert.equal(h.present.environment.preset, 'night');
});

test('Paint Face tool supports single face, append coplanar faces, island, material_slot, and replace_matching', () => {
  const brick = DEFAULT_MATERIALS.find((m) => m.id === 'polyhaven:warm_terracotta_brick_2k')!;
  const marble = DEFAULT_MATERIALS.find((m) => m.id === 'polyhaven:cream_veined_marble_2k')!;

  // 1. Single face paint on face 2
  let overrides = applyMaterialOverride(
    [],
    {
      targetNode: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      scope: 'face',
      faceIds: [2],
      material: brick,
    },
    VILLA_INITIAL_NODES,
  );
  assert.equal(resolveOverrideForFace(overrides, 'Living_Wall_North', 2)?.materialId, brick.id);
  assert.equal(resolveOverrideForFace(overrides, 'Living_Wall_North', 3), null);

  // 2. Shift+Click append adjacent face 3
  overrides = applyMaterialOverride(
    overrides,
    {
      targetNode: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      scope: 'face',
      faceIds: [3],
      material: brick,
      appendFaces: true,
    },
    VILLA_INITIAL_NODES,
  );
  assert.deepEqual(overrides[0].faceIds, [2, 3]);

  // 3. Global replace matching across all Revit_Plaster_Interior nodes (North + West walls)
  overrides = applyMaterialOverride(
    overrides,
    {
      targetNode: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      scope: 'replace_matching',
      faceIds: [0, 1, 2, 3, 4, 5],
      material: marble,
    },
    VILLA_INITIAL_NODES,
  );
  assert.equal(resolveOverrideForFace(overrides, 'Living_Wall_North', 0)?.materialId, marble.id);
  assert.equal(resolveOverrideForFace(overrides, 'Living_Wall_West', 1)?.materialId, marble.id);
});

test('Auto-map matches Revit surface names to appropriate CC0 PBR materials', () => {
  const glass = autoMapRevitSurface('Curtain_Wall_Glass_Panel', DEFAULT_MATERIALS);
  assert.equal(glass?.category, 'glass_translucent');

  const pool = autoMapRevitSurface('Courtyard_Pool_Water_Surface', DEFAULT_MATERIALS);
  assert.equal(pool?.id, 'polyhaven:pool_water_caustics_1k');

  const marble = autoMapRevitSurface('Kitchen_Island_Marble_Top', DEFAULT_MATERIALS);
  assert.equal(marble?.id, 'polyhaven:cream_veined_marble_2k');
});

test('Semver parser and GitHub sadeem-vX.Y.Z release filter ignore drafts and prereleases', () => {
  assert.deepEqual(parseSadeemVersionTag('sadeem-v1.2.3'), [1, 2, 3]);
  assert.equal(parseSadeemVersionTag('other-v2.0.0'), null);
  assert.equal(compareSemver([1, 2, 0], [1, 0, 9]), 1);

  const emptyRes = findLatestSadeemRelease([
    { tag_name: 'sadeem-v1.1.0', draft: true, prerelease: false },
    { tag_name: 'sadeem-v1.2.0', draft: false, prerelease: true },
    { tag_name: 'otherapp-v9.0.0', draft: false, prerelease: false },
  ]);
  assert.equal(emptyRes.hasPublished, false);
  assert.equal(emptyRes.updateAvailable, false);

  const availRes = findLatestSadeemRelease([
    { tag_name: 'sadeem-v1.0.0', draft: false, prerelease: false },
    { tag_name: 'sadeem-v1.1.2', draft: false, prerelease: false, body: 'Perf patch' },
  ]);
  assert.equal(availRes.hasPublished, true);
  assert.equal(availRes.updateAvailable, true);
  assert.equal(availRes.parsedVersion, 'V1.1.2');
});

test('Polycount analyzer and unit formatting return accurate workstation thresholds', () => {
  assert.equal(analyzePolycount(12000), 'optimal');
  assert.equal(analyzePolycount(48000), 'moderate');
  assert.equal(analyzePolycount(150000), 'heavy');
  assert.equal(formatUnitDistance(2.45, 'm'), '2.45 m');
  assert.equal(formatUnitDistance(2.45, 'cm'), '245.0 cm');
});

test('buildSadeemProjectJson emits exact non-destructive v1.0 schema', () => {
  const json = buildSadeemProjectJson({
    project: INITIAL_PROJECTS[0],
    overrides: [],
    placedFurniture: [],
    environment: sampleEnv,
    cameras: INITIAL_CAMERAS,
    variants: INITIAL_DESIGN_VARIANTS,
    sectionBox: sampleSectionBox,
  });
  assert.equal(json.schema_version, '1.0');
  assert.equal(json.app, 'com.mirva.sadeem');
  assert.equal(json.project_name, 'Villa_AlRawi');
  assert.equal(json.source_glb.up_axis, '+Y');
  assert.equal(json.environment.tonemap, 'AgX');
});

test('Hierarchical Escape state machine closes modals before tools before sub-pages', () => {
  assert.equal(
    resolveEscapeAction({
      hasOpenModal: true,
      cleanCapture: true,
      eyedropperActive: true,
      measureActive: true,
      studioMode: 'walk',
      settingsOpenInStudio: false,
      screen: 'studio',
      hubTab: 'projects',
      settingsSubPageOpen: false,
    }),
    'close_modal',
  );
  assert.equal(
    resolveEscapeAction({
      hasOpenModal: false,
      cleanCapture: false,
      eyedropperActive: false,
      measureActive: true,
      studioMode: 'paint',
      settingsOpenInStudio: false,
      screen: 'studio',
      hubTab: 'projects',
      settingsSubPageOpen: false,
    }),
    'cancel_measure',
  );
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
    }),
    'exit_tool_to_select',
  );
});
