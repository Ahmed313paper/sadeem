import * as THREE from 'three';
import { FurnitureCatalogItem, PBRMaterialItem, PlacedFurnitureItem } from '../types/sadeem';
import { buildThreeMaterial } from './proceduralTextures';

export interface PaintableMeshMeta {
  paintable: true;
  nodeId: string;
  materialSlot: string;
  islandId: string;
  defaultMaterialId: string;
  isDoorLeaf?: boolean;
  isPoolWater?: boolean;
  furnitureId?: string;
}

export interface VillaSceneRefs {
  root: THREE.Group;
  paintableMeshes: THREE.Mesh[];
  nodeGroups: Map<string, THREE.Object3D>;
  slidingDoorLeaf: THREE.Group;
  poolWaterMesh: THREE.Mesh;
  coveLight: THREE.PointLight;
  poolLight: THREE.PointLight;
  furnitureContainer: THREE.Group;
}

/**
 * Helper to create a 6-material-group Box mesh so individual faces (0..5) can be painted cleanly!
 */
function createFacePaintableBox(
  w: number,
  h: number,
  d: number,
  baseMaterial: THREE.MeshStandardMaterial,
  meta: Omit<PaintableMeshMeta, 'paintable'>,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(w, h, d);
  // 6 distinct material slots (Right +X, Left -X, Top +Y, Bottom -Y, Front +Z, Back -Z)
  const mats: THREE.MeshStandardMaterial[] = Array.from({ length: 6 }, () => baseMaterial.clone());
  const mesh = new THREE.Mesh(geo, mats);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.userData = {
    paintable: true,
    ...meta,
  } satisfies PaintableMeshMeta;
  return mesh;
}

function createSingleMatMesh(
  geo: THREE.BufferGeometry,
  mat: THREE.MeshStandardMaterial,
  meta: Omit<PaintableMeshMeta, 'paintable'>,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, mat.clone());
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  mesh.userData = {
    paintable: true,
    ...meta,
  } satisfies PaintableMeshMeta;
  return mesh;
}

/**
 * Builds the complete architectural Villa_AlRawi courtyard mini-scene (or Empty Studio grid pad).
 */
export function buildVillaScene(
  sceneType: 'villa' | 'empty',
  materialsById: Map<string, PBRMaterialItem>,
  maxAnisotropy: number,
  clippingPlanes: THREE.Plane[],
): VillaSceneRefs {
  const root = new THREE.Group();
  root.name = 'Villa_AlRawi_Root';
  const paintableMeshes: THREE.Mesh[] = [];
  const nodeGroups = new Map<string, THREE.Object3D>();
  const furnitureContainer = new THREE.Group();
  furnitureContainer.name = 'Placed_Furniture_Container';

  const getMat = (id: string) => {
    const item = materialsById.get(id) ?? Array.from(materialsById.values())[0];
    return buildThreeMaterial(item, maxAnisotropy, clippingPlanes);
  };

  const registerMesh = (mesh: THREE.Mesh) => {
    paintableMeshes.push(mesh);
    return mesh;
  };

  // Extended natural courtyard terrain & outer gravel apron (cut out around pool cavity in villa mode)
  const addCutoutSlabs = (
    x0: number,
    x1: number,
    z0: number,
    z1: number,
    hx0: number,
    hx1: number,
    hz0: number,
    hz1: number,
    y: number,
    thickness: number,
    mat: THREE.Material,
  ) => {
    const rects: Array<[number, number, number, number]> =
      sceneType === 'villa'
        ? [
            [x0, hx0, z0, z1], // West
            [hx1, x1, z0, z1], // East
            [hx0, hx1, z0, hz0], // North
            [hx0, hx1, hz1, z1], // South
          ]
        : [[x0, x1, z0, z1]];

    for (const [rx0, rx1, rz0, rz1] of rects) {
      const rw = rx1 - rx0;
      const rd = rz1 - rz0;
      if (rw <= 0.01 || rd <= 0.01) continue;
      const mesh = new THREE.Mesh(
        thickness > 0 ? new THREE.BoxGeometry(rw, thickness, rd) : new THREE.PlaneGeometry(rw, rd),
        mat,
      );
      if (thickness === 0) {
        mesh.rotation.x = -Math.PI / 2;
      }
      mesh.position.set((rx0 + rx1) * 0.5, y, (rz0 + rz1) * 0.5);
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  };

  const terrainMat = getMat('polyhaven:layered_lawn_grass_1k');
  addCutoutSlabs(-65, 65, -65, 65, 1.38, 7.22, 0.38, 5.22, -0.22, 0, terrainMat);

  // Outer gravel/stone apron surrounding the villa footprint (with clean pool cutout)
  const apronMat = getMat('ambientcg:exposed_aggregate_1k');
  addCutoutSlabs(-12.5, 15.5, -11.5, 14.5, 1.38, 7.22, 0.38, 5.22, -0.14, 0.14, apronMat);

  // Subtle architectural low garden perimeter wall far back
  const perimeterGroup = new THREE.Group();
  const perimMat = getMat('polyhaven:sand_limewash_1k');
  const backPerim = new THREE.Mesh(new THREE.BoxGeometry(28, 1.35, 0.32), perimMat);
  backPerim.position.set(1.5, 0.58, -11.2);
  backPerim.receiveShadow = true;
  perimeterGroup.add(backPerim);
  const rightPerim = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.35, 25), perimMat);
  rightPerim.position.set(15.2, 0.58, 1.2);
  rightPerim.receiveShadow = true;
  perimeterGroup.add(rightPerim);
  root.add(perimeterGroup);

  const slidingDoorLeaf = new THREE.Group();
  const coveLight = new THREE.PointLight('#FFD296', 1.6, 11, 1.8);
  const poolLight = new THREE.PointLight('#4EB6F2', 1.5, 9, 1.8);

  // Default fallback water mesh for Empty Studio
  let poolWaterMesh: THREE.Mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.1, 0.1),
    getMat('polyhaven:pool_water_caustics_1k'),
  );

  if (sceneType === 'empty') {
    // Minimal clean studio plinth + drafting grid
    const plinth = registerMesh(
      createFacePaintableBox(14, 0.25, 14, getMat('polyhaven:honed_limestone_1k'), {
        nodeId: 'Courtyard_Terrace_Deck',
        materialSlot: 'Revit_Stone_Limestone',
        islandId: 'terrace_main',
        defaultMaterialId: 'polyhaven:honed_limestone_1k',
      }),
    );
    plinth.position.set(0, 0.0, 0);
    root.add(plinth);
    nodeGroups.set('Courtyard_Terrace_Deck', plinth);

    const grid = new THREE.GridHelper(24, 24, '#4EB6F2', '#2B3A4A');
    grid.position.y = 0.14;
    root.add(grid);

    root.add(furnitureContainer);
    return {
      root,
      paintableMeshes,
      nodeGroups,
      slidingDoorLeaf,
      poolWaterMesh,
      coveLight,
      poolLight,
      furnitureContainer,
    };
  }

  // =========================================================================
  // 1. COURTYARD TERRACE DECK (Limestone) & INTERIOR LIVING FLOOR (Chevron)
  // =========================================================================
  const terraceGroup = new THREE.Group();
  const limestoneMat = getMat('polyhaven:honed_limestone_1k');
  // South & East terrace slabs surrounding sunken pool cavity (pool sits at X: 1.4..7.2, Z: 0.4..5.2)
  const terraceLeft = registerMesh(
    createFacePaintableBox(7.2, 0.18, 7.6, limestoneMat, {
      nodeId: 'Courtyard_Terrace_Deck',
      materialSlot: 'Revit_Stone_Limestone',
      islandId: 'terrace_west',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }),
  );
  terraceLeft.position.set(-2.2, 0.0, 3.6);
  terraceGroup.add(terraceLeft);

  const terraceNorthStrip = registerMesh(
    createFacePaintableBox(7.8, 0.18, 2.2, limestoneMat, {
      nodeId: 'Courtyard_Terrace_Deck',
      materialSlot: 'Revit_Stone_Limestone',
      islandId: 'terrace_north',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }),
  );
  terraceNorthStrip.position.set(5.3, 0.0, -0.7);
  terraceGroup.add(terraceNorthStrip);

  const terraceEastStrip = registerMesh(
    createFacePaintableBox(2.0, 0.18, 7.8, limestoneMat, {
      nodeId: 'Courtyard_Terrace_Deck',
      materialSlot: 'Revit_Stone_Limestone',
      islandId: 'terrace_east',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }),
  );
  terraceEastStrip.position.set(8.2, 0.0, 3.5);
  terraceGroup.add(terraceEastStrip);

  const terraceSouthStrip = registerMesh(
    createFacePaintableBox(7.8, 0.18, 2.2, limestoneMat, {
      nodeId: 'Courtyard_Terrace_Deck',
      materialSlot: 'Revit_Stone_Limestone',
      islandId: 'terrace_south',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }),
  );
  terraceSouthStrip.position.set(5.3, 0.0, 6.3);
  terraceGroup.add(terraceSouthStrip);

  root.add(terraceGroup);
  nodeGroups.set('Courtyard_Terrace_Deck', terraceGroup);

  // Interior Chevron Oak Floor (elevated by 0.04m over terrace for crisp step & zero Z-fighting)
  const livingFloor = registerMesh(
    createFacePaintableBox(9.2, 0.22, 6.6, getMat('polyhaven:warm_walnut_chevron_2k'), {
      nodeId: 'Living_Floor_Chevron',
      materialSlot: 'Revit_Floor_OakChevron',
      islandId: 'living_floor',
      defaultMaterialId: 'polyhaven:warm_walnut_chevron_2k',
    }),
  );
  livingFloor.position.set(-1.8, 0.02, -3.2);
  root.add(livingFloor);
  nodeGroups.set('Living_Floor_Chevron', livingFloor);

  // =========================================================================
  // 2. CURVED CREAM PLASTER COURTYARD WALL + TRAVERTINE COPING + COVE LED
  // =========================================================================
  const curvedWallGroup = new THREE.Group();
  const plasterMat = getMat('polyhaven:smooth_ivory_plaster_1k');
  const travertineMat = getMat('ambientcg:roman_travertine_2k');
  const coveLedMat = getMat('sadeem:cove_led_3000k');

  const arcSegments = 9;
  const arcRadius = 7.4;
  const arcCenterX = 2.8;
  const arcCenterZ = 0.6;
  const startAngle = -Math.PI * 0.48;
  const endAngle = Math.PI * 0.16;

  const coveGroup = new THREE.Group();

  for (let i = 0; i < arcSegments; i++) {
    const a0 = THREE.MathUtils.lerp(startAngle, endAngle, i / arcSegments);
    const a1 = THREE.MathUtils.lerp(startAngle, endAngle, (i + 1) / arcSegments);
    const mid = (a0 + a1) * 0.5;
    const segLen = 2 * arcRadius * Math.sin((a1 - a0) * 0.5) + 0.08;
    const px = arcCenterX + Math.cos(mid) * arcRadius;
    const pz = arcCenterZ + Math.sin(mid) * arcRadius;

    const segMesh = registerMesh(
      createFacePaintableBox(segLen, 3.25, 0.42, plasterMat, {
        nodeId: 'Curved_Courtyard_Wall',
        materialSlot: 'Revit_Plaster_Ivory',
        islandId: `curved_seg_${i}`,
        defaultMaterialId: 'polyhaven:smooth_ivory_plaster_1k',
      }),
    );
    segMesh.position.set(px, 1.72, pz);
    segMesh.rotation.y = -mid + Math.PI / 2;
    curvedWallGroup.add(segMesh);

    // Coping cap along top of curved wall
    const coping = registerMesh(
      createFacePaintableBox(segLen + 0.02, 0.1, 0.5, travertineMat, {
        nodeId: 'Curved_Courtyard_Wall',
        materialSlot: 'Revit_Stone_Travertine',
        islandId: `curved_coping_${i}`,
        defaultMaterialId: 'ambientcg:roman_travertine_2k',
      }),
    );
    coping.position.set(px, 3.39, pz);
    coping.rotation.y = -mid + Math.PI / 2;
    curvedWallGroup.add(coping);

    // Warm cove LED strip recessed near base of curved wall
    const ledSeg = registerMesh(
      createFacePaintableBox(segLen * 0.92, 0.05, 0.06, coveLedMat, {
        nodeId: 'Cove_LED_Strip_Main',
        materialSlot: 'Sadeem_Emissive_Cove',
        islandId: `cove_led_${i}`,
        defaultMaterialId: 'sadeem:cove_led_3000k',
      }, false, false),
    );
    const ledR = arcRadius - 0.24;
    ledSeg.position.set(arcCenterX + Math.cos(mid) * ledR, 0.24, arcCenterZ + Math.sin(mid) * ledR);
    ledSeg.rotation.y = -mid + Math.PI / 2;
    coveGroup.add(ledSeg);
  }

  root.add(curvedWallGroup);
  nodeGroups.set('Curved_Courtyard_Wall', curvedWallGroup);

  coveLight.position.set(5.4, 2.2, -3.2);
  coveGroup.add(coveLight);

  // Warm interior architectural ceiling wash so living room glows through 3x4 walnut sliding doors
  const interiorWarmLight = new THREE.PointLight('#FFD7A0', 2.2, 12, 1.6);
  interiorWarmLight.position.set(-1.6, 3.05, -2.6);
  coveGroup.add(interiorWarmLight);

  root.add(coveGroup);
  nodeGroups.set('Cove_LED_Strip_Main', coveGroup);

  // =========================================================================
  // 3. LIVING ROOM ARCHITECTURE (North Wall, West Wall, Floating Roof Slab)
  // =========================================================================
  const northWallGroup = new THREE.Group();
  const northWallMain = registerMesh(
    createFacePaintableBox(9.2, 3.5, 0.34, plasterMat, {
      nodeId: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      islandId: 'north_wall_main',
      defaultMaterialId: 'polyhaven:smooth_ivory_plaster_1k',
    }),
  );
  northWallMain.position.set(-1.8, 1.88, -6.35);
  northWallGroup.add(northWallMain);

  // Recessed feature niche panel on North wall (distinct island so user can paint accent niche!)
  const northFeatureNiche = registerMesh(
    createFacePaintableBox(3.4, 2.4, 0.14, getMat('polyhaven:fluted_walnut_ripado_1k'), {
      nodeId: 'Living_Wall_North',
      materialSlot: 'Revit_Wood_Accent',
      islandId: 'north_wall_niche',
      defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
    }),
  );
  northFeatureNiche.position.set(-0.2, 1.75, -6.12);
  northWallGroup.add(northFeatureNiche);
  root.add(northWallGroup);
  nodeGroups.set('Living_Wall_North', northWallGroup);

  const westWallGroup = new THREE.Group();
  const westWallMain = registerMesh(
    createFacePaintableBox(0.34, 3.5, 6.8, plasterMat, {
      nodeId: 'Living_Wall_West',
      materialSlot: 'Revit_Plaster_Interior',
      islandId: 'west_wall_main',
      defaultMaterialId: 'polyhaven:smooth_ivory_plaster_1k',
    }),
  );
  westWallMain.position.set(-6.25, 1.88, -3.1);
  westWallGroup.add(westWallMain);
  root.add(westWallGroup);
  nodeGroups.set('Living_Wall_West', westWallGroup);

  // South jamb piers framing the sliding walnut grid door (never a freestanding door!)
  const jambLeft = registerMesh(
    createFacePaintableBox(1.9, 3.5, 0.36, plasterMat, {
      nodeId: 'Living_Wall_West',
      materialSlot: 'Revit_Plaster_Interior',
      islandId: 'door_jamb_left',
      defaultMaterialId: 'polyhaven:smooth_ivory_plaster_1k',
    }),
  );
  jambLeft.position.set(-5.3, 1.88, 0.08);
  westWallGroup.add(jambLeft);

  const jambRight = registerMesh(
    createFacePaintableBox(1.6, 3.5, 0.36, plasterMat, {
      nodeId: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      islandId: 'door_jamb_right',
      defaultMaterialId: 'polyhaven:smooth_ivory_plaster_1k',
    }),
  );
  jambRight.position.set(2.0, 1.88, 0.08);
  northWallGroup.add(jambRight);

  const doorHeader = registerMesh(
    createFacePaintableBox(5.6, 0.72, 0.36, plasterMat, {
      nodeId: 'Living_Wall_North',
      materialSlot: 'Revit_Plaster_Interior',
      islandId: 'door_lintel',
      defaultMaterialId: 'polyhaven:smooth_ivory_plaster_1k',
    }),
  );
  doorHeader.position.set(-1.55, 3.27, 0.08);
  northWallGroup.add(doorHeader);

  // Floating Roof Slab & Soffit
  const roofGroup = new THREE.Group();
  const stuccoMat = getMat('ambientcg:architectural_stucco_1k');
  const bronzeMat = getMat('polyhaven:anodized_bronze_1k');

  const roofSlab = registerMesh(
    createFacePaintableBox(10.6, 0.34, 8.2, stuccoMat, {
      nodeId: 'Pergola_Canopy_Roof',
      materialSlot: 'Revit_Concrete_Slab',
      islandId: 'roof_slab',
      defaultMaterialId: 'ambientcg:architectural_stucco_1k',
    }),
  );
  roofSlab.position.set(-1.6, 3.8, -2.5);
  roofGroup.add(roofSlab);

  const fasciaTrim = registerMesh(
    createFacePaintableBox(10.72, 0.12, 8.32, bronzeMat, {
      nodeId: 'Pergola_Canopy_Roof',
      materialSlot: 'Revit_Metal_Bronze',
      islandId: 'roof_fascia',
      defaultMaterialId: 'polyhaven:anodized_bronze_1k',
    }),
  );
  fasciaTrim.position.set(-1.6, 3.98, -2.5);
  roofGroup.add(fasciaTrim);
  root.add(roofGroup);
  nodeGroups.set('Pergola_Canopy_Roof', roofGroup);

  // =========================================================================
  // 4. RECESSED WALNUT SLIDING GRID DOOR (3x4 MULLIONS + CLEAR GLASS)
  // =========================================================================
  const doorRoot = new THREE.Group();
  const walnutMat = getMat('polyhaven:fluted_walnut_ripado_1k');
  const glassMat = getMat('polyhaven:clear_arch_glass_1k');

  // Top & bottom anodized bronze tracks spanning X: -4.35 .. +1.20 at Z = 0.08
  const topTrack = registerMesh(
    createFacePaintableBox(5.55, 0.07, 0.18, bronzeMat, {
      nodeId: 'Sliding_Grid_Door_3x4',
      materialSlot: 'Revit_Metal_Bronze',
      islandId: 'door_track_top',
      defaultMaterialId: 'polyhaven:anodized_bronze_1k',
    }),
  );
  topTrack.position.set(-1.57, 2.88, 0.08);
  doorRoot.add(topTrack);

  const bottomTrack = registerMesh(
    createFacePaintableBox(5.55, 0.04, 0.18, bronzeMat, {
      nodeId: 'Sliding_Grid_Door_3x4',
      materialSlot: 'Revit_Metal_Bronze',
      islandId: 'door_track_bottom',
      defaultMaterialId: 'polyhaven:anodized_bronze_1k',
    }),
  );
  bottomTrack.position.set(-1.57, 0.14, 0.08);
  doorRoot.add(bottomTrack);

  const buildGridSash = (width: number, height: number, islandPrefix: string, isMovable: boolean) => {
    const sash = new THREE.Group();
    const frameThick = 0.075;
    const depth = 0.065;

    // Outer perimeter stiles & rails
    const leftStile = registerMesh(
      createFacePaintableBox(frameThick, height, depth, walnutMat, {
        nodeId: 'Sliding_Grid_Door_3x4',
        materialSlot: 'Revit_Door_WalnutMullion',
        islandId: `${islandPrefix}_frame`,
        defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
        isDoorLeaf: isMovable,
      }),
    );
    leftStile.position.set(-width / 2 + frameThick / 2, height / 2, 0);
    sash.add(leftStile);

    const rightStile = registerMesh(
      createFacePaintableBox(frameThick, height, depth, walnutMat, {
        nodeId: 'Sliding_Grid_Door_3x4',
        materialSlot: 'Revit_Door_WalnutMullion',
        islandId: `${islandPrefix}_frame`,
        defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
        isDoorLeaf: isMovable,
      }),
    );
    rightStile.position.set(width / 2 - frameThick / 2, height / 2, 0);
    sash.add(rightStile);

    const topRail = registerMesh(
      createFacePaintableBox(width, frameThick, depth, walnutMat, {
        nodeId: 'Sliding_Grid_Door_3x4',
        materialSlot: 'Revit_Door_WalnutMullion',
        islandId: `${islandPrefix}_frame`,
        defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
        isDoorLeaf: isMovable,
      }),
    );
    topRail.position.set(0, height - frameThick / 2, 0);
    sash.add(topRail);

    const bottomRail = registerMesh(
      createFacePaintableBox(width, frameThick * 1.4, depth, walnutMat, {
        nodeId: 'Sliding_Grid_Door_3x4',
        materialSlot: 'Revit_Door_WalnutMullion',
        islandId: `${islandPrefix}_frame`,
        defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
        isDoorLeaf: isMovable,
      }),
    );
    bottomRail.position.set(0, (frameThick * 1.4) / 2, 0);
    sash.add(bottomRail);

    // 3x4 interior mullions (2 vertical + 3 horizontal dividers = 3 columns x 4 rows)
    const mullionW = 0.036;
    for (let c = 1; c <= 2; c++) {
      const mx = -width / 2 + (width / 3) * c;
      const vMul = registerMesh(
        createFacePaintableBox(mullionW, height - frameThick * 2, depth * 0.85, walnutMat, {
          nodeId: 'Sliding_Grid_Door_3x4',
          materialSlot: 'Revit_Door_WalnutMullion',
          islandId: `${islandPrefix}_mullions`,
          defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
          isDoorLeaf: isMovable,
        }),
      );
      vMul.position.set(mx, height / 2, 0);
      sash.add(vMul);
    }
    for (let r = 1; r <= 3; r++) {
      const my = (height / 4) * r;
      const hMul = registerMesh(
        createFacePaintableBox(width - frameThick * 1.6, mullionW, depth * 0.85, walnutMat, {
          nodeId: 'Sliding_Grid_Door_3x4',
          materialSlot: 'Revit_Door_WalnutMullion',
          islandId: `${islandPrefix}_mullions`,
          defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
          isDoorLeaf: isMovable,
        }),
      );
      hMul.position.set(0, my, 0);
      sash.add(hMul);
    }

    // Clear architectural glazing pane
    const glassPane = registerMesh(
      createSingleMatMesh(
        new THREE.BoxGeometry(width - frameThick * 1.6, height - frameThick * 2, 0.015),
        glassMat,
        {
          nodeId: 'Sliding_Grid_Door_3x4',
          materialSlot: 'Revit_Glass_Clear',
          islandId: `${islandPrefix}_glass`,
          defaultMaterialId: 'polyhaven:clear_arch_glass_1k',
          isDoorLeaf: isMovable,
        },
        false,
        false,
      ),
    );
    glassPane.position.set(0, height / 2, 0);
    glassPane.renderOrder = 3;
    sash.add(glassPane);

    // Brushed bronze pull handle
    const handle = registerMesh(
      createFacePaintableBox(0.032, 0.52, 0.11, bronzeMat, {
        nodeId: 'Sliding_Grid_Door_3x4',
        materialSlot: 'Revit_Metal_Bronze',
        islandId: `${islandPrefix}_handle`,
        defaultMaterialId: 'polyhaven:anodized_bronze_1k',
        isDoorLeaf: isMovable,
      }),
    );
    handle.position.set(isMovable ? -width / 2 + 0.13 : width / 2 - 0.13, 1.12, 0);
    sash.add(handle);

    return sash;
  };

  // Fixed left sash + movable right sliding sash
  const fixedSash = buildGridSash(2.8, 2.72, 'sash_fixed', false);
  fixedSash.position.set(-2.95, 0.15, 0.04);
  doorRoot.add(fixedSash);

  const movableSash = buildGridSash(2.8, 2.72, 'sash_sliding', true);
  slidingDoorLeaf.add(movableSash);
  slidingDoorLeaf.position.set(-0.2, 0.15, 0.11);
  doorRoot.add(slidingDoorLeaf);

  root.add(doorRoot);
  nodeGroups.set('Sliding_Grid_Door_3x4', doorRoot);

  // Side architectural Door-111 (high-poly Revit leaf representation on West wall interior)
  const door111Group = new THREE.Group();
  const door111Panel = registerMesh(
    createFacePaintableBox(0.08, 2.42, 1.04, getMat('ambientcg:dark_espresso_walnut_1k'), {
      nodeId: 'Door-111',
      materialSlot: 'Revit_Door_Hardware',
      islandId: 'door_111_leaf',
      defaultMaterialId: 'ambientcg:dark_espresso_walnut_1k',
    }),
  );
  door111Panel.position.set(-6.04, 1.35, -4.4);
  door111Group.add(door111Panel);
  const door111Trim = registerMesh(
    createFacePaintableBox(0.11, 2.48, 0.08, bronzeMat, {
      nodeId: 'Door-111',
      materialSlot: 'Revit_Door_Hardware',
      islandId: 'door_111_trim',
      defaultMaterialId: 'polyhaven:anodized_bronze_1k',
    }),
  );
  door111Trim.position.set(-6.03, 1.38, -3.86);
  door111Group.add(door111Trim);
  root.add(door111Group);
  nodeGroups.set('Door-111', door111Group);

  // =========================================================================
  // 5. KITCHEN ISLAND / WALNUT CREDENZA WITH CREAM VEINED MARBLE TOP
  // =========================================================================
  const kitchenGroup = new THREE.Group();
  const marbleMat = getMat('polyhaven:cream_veined_marble_2k');
  const brassMat = getMat('ambientcg:brushed_brass_1k');
  const steelMat = getMat('polyhaven:brushed_steel_1k');

  const islandBase = registerMesh(
    createFacePaintableBox(3.1, 0.84, 0.96, walnutMat, {
      nodeId: 'Kitchen_Island_Credenza',
      materialSlot: 'Revit_Wood_WalnutCredenza',
      islandId: 'island_base',
      defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
    }),
  );
  islandBase.position.set(-3.3, 0.55, -4.2);
  kitchenGroup.add(islandBase);

  // Marble waterfall countertop (separate island & slot!)
  const islandTop = registerMesh(
    createFacePaintableBox(3.26, 0.09, 1.06, marbleMat, {
      nodeId: 'Kitchen_Island_Credenza',
      materialSlot: 'Revit_Marble_Counter',
      islandId: 'island_marble_top',
      defaultMaterialId: 'polyhaven:cream_veined_marble_2k',
    }),
  );
  islandTop.position.set(-3.3, 1.01, -4.2);
  kitchenGroup.add(islandTop);

  // Waterfall side slabs
  for (const sx of [-1.59, 1.59]) {
    const sideSlab = registerMesh(
      createFacePaintableBox(0.08, 0.92, 1.06, marbleMat, {
        nodeId: 'Kitchen_Island_Credenza',
        materialSlot: 'Revit_Marble_Counter',
        islandId: 'island_marble_top',
        defaultMaterialId: 'polyhaven:cream_veined_marble_2k',
      }),
    );
    sideSlab.position.set(-3.3 + sx, 0.59, -4.2);
    kitchenGroup.add(sideSlab);
  }

  // Stainless recessed sink rim + curved brass faucet
  const sinkBasin = registerMesh(
    createFacePaintableBox(0.68, 0.03, 0.44, steelMat, {
      nodeId: 'Kitchen_Island_Credenza',
      materialSlot: 'Revit_Metal_Steel',
      islandId: 'island_sink',
      defaultMaterialId: 'polyhaven:brushed_steel_1k',
    }),
  );
  sinkBasin.position.set(-2.6, 1.06, -4.2);
  kitchenGroup.add(sinkBasin);

  const faucetCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-2.6, 1.06, -4.48),
    new THREE.Vector3(-2.6, 1.38, -4.48),
    new THREE.Vector3(-2.6, 1.44, -4.34),
    new THREE.Vector3(-2.6, 1.31, -4.24),
  ]);
  const faucetMesh = registerMesh(
    createSingleMatMesh(new THREE.TubeGeometry(faucetCurve, 18, 0.018, 8, false), brassMat, {
      nodeId: 'Kitchen_Island_Credenza',
      materialSlot: 'Revit_Metal_Brass',
      islandId: 'island_faucet',
      defaultMaterialId: 'ambientcg:brushed_brass_1k',
    }),
  );
  kitchenGroup.add(faucetMesh);

  root.add(kitchenGroup);
  nodeGroups.set('Kitchen_Island_Credenza', kitchenGroup);

  // =========================================================================
  // 6. HERO COURTYARD MODULAR SOFA, COFFEE TABLE, RUG & OLIVE TREE
  // =========================================================================
  const sofaGroup = new THREE.Group();
  const boucleMat = getMat('polyhaven:cream_boucle_1k');
  const oliveVelvetMat = getMat('ambientcg:olive_velvet_1k');
  const cognacMat = getMat('polyhaven:cognac_leather_1k');
  const espressoMat = getMat('ambientcg:dark_espresso_walnut_1k');

  // Woven rug under living area (offset Y cleanly above chevron floor!)
  const rugMesh = registerMesh(
    createFacePaintableBox(3.8, 0.025, 2.7, getMat('polyhaven:woven_wool_rug_1k'), {
      nodeId: 'Living_Hero_Sofa',
      materialSlot: 'Revit_Fabric_Rug',
      islandId: 'living_rug',
      defaultMaterialId: 'polyhaven:woven_wool_rug_1k',
    }, false, true),
  );
  rugMesh.position.set(-0.2, 0.145, -2.5);
  sofaGroup.add(rugMesh);

  // Sofa walnut plinth base
  const sofaBase = registerMesh(
    createFacePaintableBox(2.85, 0.16, 1.02, espressoMat, {
      nodeId: 'Living_Hero_Sofa',
      materialSlot: 'Revit_Wood_SofaBase',
      islandId: 'sofa_frame',
      defaultMaterialId: 'ambientcg:dark_espresso_walnut_1k',
    }),
  );
  sofaBase.position.set(-0.2, 0.24, -3.55);
  sofaGroup.add(sofaBase);

  // 3 independent seat cushions (separate islands!)
  for (let i = 0; i < 3; i++) {
    const cushion = registerMesh(
      createFacePaintableBox(0.88, 0.24, 0.92, boucleMat, {
        nodeId: 'Living_Hero_Sofa',
        materialSlot: 'Revit_Fabric_Boucle',
        islandId: `sofa_seat_${i}`,
        defaultMaterialId: 'polyhaven:cream_boucle_1k',
      }),
    );
    cushion.position.set(-1.1 + i * 0.9, 0.44, -3.53);
    sofaGroup.add(cushion);
  }

  // Backrest + armrests
  const sofaBack = registerMesh(
    createFacePaintableBox(2.82, 0.56, 0.24, boucleMat, {
      nodeId: 'Living_Hero_Sofa',
      materialSlot: 'Revit_Fabric_Boucle',
      islandId: 'sofa_backrest',
      defaultMaterialId: 'polyhaven:cream_boucle_1k',
    }),
  );
  sofaBack.position.set(-0.2, 0.68, -3.96);
  sofaGroup.add(sofaBack);

  for (const ax of [-1.42, 1.02]) {
    const arm = registerMesh(
      createFacePaintableBox(0.22, 0.44, 1.0, boucleMat, {
        nodeId: 'Living_Hero_Sofa',
        materialSlot: 'Revit_Fabric_Boucle',
        islandId: 'sofa_arms',
        defaultMaterialId: 'polyhaven:cream_boucle_1k',
      }),
    );
    arm.position.set(ax, 0.54, -3.55);
    sofaGroup.add(arm);
  }

  // Accent throw pillows (separate islands)
  const pillow1 = registerMesh(
    createFacePaintableBox(0.42, 0.36, 0.14, oliveVelvetMat, {
      nodeId: 'Living_Hero_Sofa',
      materialSlot: 'Revit_Fabric_Velvet',
      islandId: 'sofa_pillow_olive',
      defaultMaterialId: 'ambientcg:olive_velvet_1k',
    }),
  );
  pillow1.position.set(-1.02, 0.72, -3.72);
  pillow1.rotation.set(-0.18, 0.24, 0.08);
  sofaGroup.add(pillow1);

  const pillow2 = registerMesh(
    createFacePaintableBox(0.38, 0.34, 0.14, cognacMat, {
      nodeId: 'Living_Hero_Sofa',
      materialSlot: 'Revit_Fabric_Leather',
      islandId: 'sofa_pillow_cognac',
      defaultMaterialId: 'polyhaven:cognac_leather_1k',
    }),
  );
  pillow2.position.set(0.66, 0.71, -3.72);
  pillow2.rotation.set(-0.16, -0.28, -0.06);
  sofaGroup.add(pillow2);

  root.add(sofaGroup);
  nodeGroups.set('Living_Hero_Sofa', sofaGroup);

  // Coffee Table (Travertine top + Walnut plinth cylinders)
  const tableGroup = new THREE.Group();
  const tableTop = registerMesh(
    createFacePaintableBox(1.42, 0.07, 0.78, travertineMat, {
      nodeId: 'Living_Coffee_Table',
      materialSlot: 'Revit_Stone_Travertine',
      islandId: 'table_top',
      defaultMaterialId: 'ambientcg:roman_travertine_2k',
    }),
  );
  tableTop.position.set(-0.2, 0.48, -2.15);
  tableGroup.add(tableTop);

  for (const lx of [-0.62, 0.22]) {
    const leg = registerMesh(
      createSingleMatMesh(new THREE.CylinderGeometry(0.14, 0.16, 0.32, 16), walnutMat, {
        nodeId: 'Living_Coffee_Table',
        materialSlot: 'Revit_Wood_TableLegs',
        islandId: 'table_legs',
        defaultMaterialId: 'polyhaven:fluted_walnut_ripado_1k',
      }),
    );
    leg.position.set(lx, 0.3, -2.15);
    tableGroup.add(leg);
  }
  root.add(tableGroup);
  nodeGroups.set('Living_Coffee_Table', tableGroup);

  // Sculptural Courtyard Olive Tree in Terracotta Ceramic Pot
  const oliveGroup = buildOliveTreeGroup(materialsById, maxAnisotropy, clippingPlanes, registerMesh, 'Courtyard_Olive_Feature');
  oliveGroup.position.set(-3.2, 0.09, 3.2);
  root.add(oliveGroup);
  nodeGroups.set('Courtyard_Olive_Feature', oliveGroup);

  // =========================================================================
  // 7. SUNKEN TURQUOISE POOL CAVITY + COPING + WATER + UNDERWATER LEDS
  // =========================================================================
  const poolGroup = new THREE.Group();
  const poolTileMat = buildThreeMaterial(
    {
      ...materialsById.get('polyhaven:honed_limestone_1k')!,
      id: 'sadeem:pool_mosaic_tile',
      baseColor: '#199EB8',
      secondaryColor: '#0E788E',
      roughness: 0.22,
    },
    maxAnisotropy,
    clippingPlanes,
  );
  poolTileMat.emissive = new THREE.Color('#0B5568');
  poolTileMat.emissiveIntensity = 0.28;

  // Pool cavity floor & interior walls (X: 1.4..7.2 -> width 5.8, Z: 0.4..5.2 -> depth 4.8)
  const poolFloor = registerMesh(
    createFacePaintableBox(5.8, 0.16, 4.8, poolTileMat, {
      nodeId: 'Sunken_Pool_Cavity',
      materialSlot: 'Revit_Pool_Tile',
      islandId: 'pool_floor',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }, false, true),
  );
  poolFloor.position.set(4.3, -1.05, 2.8);
  poolGroup.add(poolFloor);

  // 4 interior basin walls
  const basinNorth = registerMesh(
    createFacePaintableBox(5.8, 1.16, 0.16, poolTileMat, {
      nodeId: 'Sunken_Pool_Cavity',
      materialSlot: 'Revit_Pool_Tile',
      islandId: 'pool_walls',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }, false, true),
  );
  basinNorth.position.set(4.3, -0.46, 0.42);
  poolGroup.add(basinNorth);

  const basinSouth = registerMesh(
    createFacePaintableBox(5.8, 1.16, 0.16, poolTileMat, {
      nodeId: 'Sunken_Pool_Cavity',
      materialSlot: 'Revit_Pool_Tile',
      islandId: 'pool_walls',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }, false, true),
  );
  basinSouth.position.set(4.3, -0.46, 5.18);
  poolGroup.add(basinSouth);

  const basinWest = registerMesh(
    createFacePaintableBox(0.16, 1.16, 4.8, poolTileMat, {
      nodeId: 'Sunken_Pool_Cavity',
      materialSlot: 'Revit_Pool_Tile',
      islandId: 'pool_walls',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }, false, true),
  );
  basinWest.position.set(1.42, -0.46, 2.8);
  poolGroup.add(basinWest);

  const basinEast = registerMesh(
    createFacePaintableBox(0.16, 1.16, 4.8, poolTileMat, {
      nodeId: 'Sunken_Pool_Cavity',
      materialSlot: 'Revit_Pool_Tile',
      islandId: 'pool_walls',
      defaultMaterialId: 'polyhaven:honed_limestone_1k',
    }, false, true),
  );
  basinEast.position.set(7.18, -0.46, 2.8);
  poolGroup.add(basinEast);

  // Travertine coping stones around pool perimeter
  const copingSpecs: Array<[number, number, number, number, number]> = [
    [6.36, 0.08, 0.34, 4.3, 0.3],
    [6.36, 0.08, 0.34, 4.3, 5.3],
    [0.34, 0.08, 4.8, 1.32, 2.8],
    [0.34, 0.08, 4.8, 7.28, 2.8],
  ];
  for (const [cw, ch, cd, cx, cz] of copingSpecs) {
    const cStone = registerMesh(
      createFacePaintableBox(cw, ch, cd, travertineMat, {
        nodeId: 'Sunken_Pool_Cavity',
        materialSlot: 'Revit_Stone_Travertine',
        islandId: 'pool_coping',
        defaultMaterialId: 'ambientcg:roman_travertine_2k',
      }),
    );
    cStone.position.set(cx, 0.13, cz);
    poolGroup.add(cStone);
  }

  // Turquoise Pool Water Surface (slightly recessed below coping, luminous caustics)
  const waterMat = getMat('polyhaven:pool_water_caustics_1k');
  waterMat.color = new THREE.Color('#34C8E8');
  waterMat.opacity = 0.72;
  waterMat.emissive = new THREE.Color('#137D99');
  waterMat.emissiveIntensity = 0.32;
  poolWaterMesh = registerMesh(
    createSingleMatMesh(
      new THREE.PlaneGeometry(5.6, 4.6, 1, 1),
      waterMat,
      {
        nodeId: 'Sunken_Pool_Cavity',
        materialSlot: 'Revit_Pool_Water',
        islandId: 'pool_water',
        defaultMaterialId: 'polyhaven:pool_water_caustics_1k',
        isPoolWater: true,
      },
      false,
      true,
    ),
  );
  poolWaterMesh.rotation.x = -Math.PI / 2;
  poolWaterMesh.position.set(4.3, 0.02, 2.8);
  poolWaterMesh.renderOrder = 2;
  poolGroup.add(poolWaterMesh);

  root.add(poolGroup);
  nodeGroups.set('Sunken_Pool_Cavity', poolGroup);

  // Pool Underwater LEDs
  const poolLedGroup = new THREE.Group();
  const poolLedMat = getMat('sadeem:pool_underwater_led');
  for (const lz of [1.6, 2.8, 4.0]) {
    const strip = registerMesh(
      createFacePaintableBox(0.06, 0.12, 0.42, poolLedMat, {
        nodeId: 'Pool_Underwater_Lights',
        materialSlot: 'Sadeem_Emissive_Pool',
        islandId: `pool_led_${lz}`,
        defaultMaterialId: 'sadeem:pool_underwater_led',
      }, false, false),
    );
    strip.position.set(1.52, -0.52, lz);
    poolLedGroup.add(strip);
  }
  poolLight.position.set(3.8, -0.2, 2.8);
  poolLedGroup.add(poolLight);
  root.add(poolLedGroup);
  nodeGroups.set('Pool_Underwater_Lights', poolLedGroup);

  root.add(furnitureContainer);

  return {
    root,
    paintableMeshes,
    nodeGroups,
    slidingDoorLeaf,
    poolWaterMesh,
    coveLight,
    poolLight,
    furnitureContainer,
  };
}

function buildOliveTreeGroup(
  materialsById: Map<string, PBRMaterialItem>,
  maxAnisotropy: number,
  clippingPlanes: THREE.Plane[],
  registerMesh: (m: THREE.Mesh) => THREE.Mesh,
  nodeId: string,
  furnitureId?: string,
): THREE.Group {
  const group = new THREE.Group();
  const potMat = buildThreeMaterial(
    materialsById.get('ambientcg:terracotta_ceramic_pot_1k')!,
    maxAnisotropy,
    clippingPlanes,
  );
  const barkMat = buildThreeMaterial(
    materialsById.get('ambientcg:dark_espresso_walnut_1k')!,
    maxAnisotropy,
    clippingPlanes,
  );
  const leafMat = buildThreeMaterial(
    materialsById.get('ambientcg:olive_foliage_1k')!,
    maxAnisotropy,
    clippingPlanes,
  );

  // Ribbed ceramic pot via LatheGeometry (pivoted at y=0)
  const potPoints = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.24, 0),
    new THREE.Vector2(0.35, 0.25),
    new THREE.Vector2(0.38, 0.54),
    new THREE.Vector2(0.32, 0.66),
    new THREE.Vector2(0.28, 0.66),
    new THREE.Vector2(0.27, 0.58),
  ];
  const potGeo = new THREE.LatheGeometry(potPoints, 20);
  const potMesh = registerMesh(
    createSingleMatMesh(potGeo, potMat, {
      nodeId,
      materialSlot: 'Revit_Ceramic_Pot',
      islandId: 'olive_pot',
      defaultMaterialId: 'ambientcg:terracotta_ceramic_pot_1k',
      furnitureId,
    }),
  );
  group.add(potMesh);

  // Sculpted branching trunk
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.55, 0),
    new THREE.Vector3(0.06, 0.95, 0.04),
    new THREE.Vector3(-0.04, 1.35, -0.02),
    new THREE.Vector3(0.02, 1.62, 0.03),
  ]);
  const trunkMesh = registerMesh(
    createSingleMatMesh(new THREE.TubeGeometry(trunkCurve, 12, 0.055, 8, false), barkMat, {
      nodeId,
      materialSlot: 'Revit_Wood_Bark',
      islandId: 'olive_trunk',
      defaultMaterialId: 'ambientcg:dark_espresso_walnut_1k',
      furnitureId,
    }),
  );
  group.add(trunkMesh);

  // Organic layered foliage canopy clusters
  const canopyOffsets: Array<[number, number, number, number]> = [
    [0, 1.72, 0, 0.42],
    [0.26, 1.56, 0.16, 0.3],
    [-0.25, 1.62, -0.12, 0.32],
    [0.12, 1.88, -0.18, 0.28],
    [-0.14, 1.48, 0.24, 0.26],
  ];
  canopyOffsets.forEach(([x, y, z, r], idx) => {
    const cluster = registerMesh(
      createSingleMatMesh(new THREE.DodecahedronGeometry(r, 1), leafMat, {
        nodeId,
        materialSlot: 'Revit_Foliage_Olive',
        islandId: `olive_canopy_${idx}`,
        defaultMaterialId: 'ambientcg:olive_foliage_1k',
        furnitureId,
      }),
    );
    cluster.position.set(x, y, z);
    cluster.scale.set(1.15, 0.85, 1.05);
    group.add(cluster);
  });

  return group;
}

/**
 * Builds composite 3-10 part procedural furniture groups pivoted flush at bottom-center (y=0).
 */
export function buildPlacedFurnitureGroup(
  placed: PlacedFurnitureItem,
  catalogItem: FurnitureCatalogItem,
  materialsById: Map<string, PBRMaterialItem>,
  maxAnisotropy: number,
  clippingPlanes: THREE.Plane[],
): { group: THREE.Group; meshes: THREE.Mesh[] } {
  const group = new THREE.Group();
  group.name = placed.id;
  const meshes: THREE.Mesh[] = [];
  const register = (m: THREE.Mesh) => {
    meshes.push(m);
    return m;
  };
  const getMat = (id: string) =>
    buildThreeMaterial(
      materialsById.get(id) ?? Array.from(materialsById.values())[0],
      maxAnisotropy,
      clippingPlanes,
    );

  const baseMeta = (islandId: string, matId: string): Omit<PaintableMeshMeta, 'paintable'> => ({
    nodeId: placed.id,
    materialSlot: `Furniture_${catalogItem.kind}`,
    islandId,
    defaultMaterialId: matId,
    furnitureId: placed.id,
  });

  switch (catalogItem.kind) {
    case 'olive_pot': {
      const tree = buildOliveTreeGroup(
        materialsById,
        maxAnisotropy,
        clippingPlanes,
        register,
        placed.id,
        placed.id,
      );
      group.add(tree);
      break;
    }

    case 'lounge_chair': {
      const wood = getMat('polyhaven:fluted_walnut_ripado_1k');
      const fabric = getMat('polyhaven:cream_boucle_1k');
      // 4 angled wood legs
      for (const [lx, lz] of [
        [-0.34, -0.32],
        [0.34, -0.32],
        [-0.34, 0.32],
        [0.34, 0.32],
      ]) {
        const leg = register(
          createSingleMatMesh(
            new THREE.CylinderGeometry(0.025, 0.02, 0.32, 10),
            wood,
            baseMeta('chair_legs', 'polyhaven:fluted_walnut_ripado_1k'),
          ),
        );
        leg.position.set(lx, 0.16, lz);
        group.add(leg);
      }
      const seat = register(
        createFacePaintableBox(0.78, 0.18, 0.74, fabric, baseMeta('chair_seat', 'polyhaven:cream_boucle_1k')),
      );
      seat.position.set(0, 0.38, 0);
      group.add(seat);

      const back = register(
        createFacePaintableBox(0.76, 0.44, 0.16, fabric, baseMeta('chair_back', 'polyhaven:cream_boucle_1k')),
      );
      back.position.set(0, 0.62, -0.3);
      back.rotation.x = -0.18;
      group.add(back);
      break;
    }

    case 'floor_lamp': {
      const brass = getMat('ambientcg:brushed_brass_1k');
      const marble = getMat('polyhaven:cream_veined_marble_2k');
      const led = getMat('sadeem:cove_led_3000k');
      const base = register(
        createSingleMatMesh(
          new THREE.CylinderGeometry(0.18, 0.2, 0.07, 20),
          marble,
          baseMeta('lamp_base', 'polyhaven:cream_veined_marble_2k'),
        ),
      );
      base.position.y = 0.035;
      group.add(base);

      const stem = register(
        createSingleMatMesh(
          new THREE.CylinderGeometry(0.016, 0.02, 1.48, 12),
          brass,
          baseMeta('lamp_stem', 'ambientcg:brushed_brass_1k'),
        ),
      );
      stem.position.y = 0.78;
      group.add(stem);

      const shade = register(
        createSingleMatMesh(
          new THREE.CylinderGeometry(0.16, 0.24, 0.28, 20),
          led,
          baseMeta('lamp_shade', 'sadeem:cove_led_3000k'),
        ),
      );
      shade.position.y = 1.54;
      group.add(shade);
      break;
    }

    case 'pool_lounger': {
      const oak = getMat('ambientcg:nordic_oak_planks_2k');
      const linen = getMat('ambientcg:warm_linen_1k');
      const frame = register(
        createFacePaintableBox(0.74, 0.1, 1.96, oak, baseMeta('lounger_frame', 'ambientcg:nordic_oak_planks_2k')),
      );
      frame.position.set(0, 0.28, 0);
      group.add(frame);

      for (const [lx, lz] of [
        [-0.31, -0.82],
        [0.31, -0.82],
        [-0.31, 0.82],
        [0.31, 0.82],
      ]) {
        const leg = register(
          createFacePaintableBox(0.06, 0.24, 0.06, oak, baseMeta('lounger_legs', 'ambientcg:nordic_oak_planks_2k')),
        );
        leg.position.set(lx, 0.12, lz);
        group.add(leg);
      }

      const mattress = register(
        createFacePaintableBox(0.68, 0.09, 1.32, linen, baseMeta('lounger_cushion', 'ambientcg:warm_linen_1k')),
      );
      mattress.position.set(0, 0.37, 0.26);
      group.add(mattress);

      const backrest = register(
        createFacePaintableBox(0.68, 0.09, 0.62, linen, baseMeta('lounger_back', 'ambientcg:warm_linen_1k')),
      );
      backrest.position.set(0, 0.51, -0.62);
      backrest.rotation.x = 0.45;
      group.add(backrest);
      break;
    }

    case 'bookshelf': {
      const wood = getMat('ambientcg:dark_espresso_walnut_1k');
      const ceramic = getMat('ambientcg:terracotta_ceramic_pot_1k');
      for (const sx of [-0.84, 0.84]) {
        const side = register(
          createFacePaintableBox(0.06, 2.1, 0.4, wood, baseMeta('shelf_sides', 'ambientcg:dark_espresso_walnut_1k')),
        );
        side.position.set(sx, 1.05, 0);
        group.add(side);
      }
      for (let i = 0; i < 5; i++) {
        const shelf = register(
          createFacePaintableBox(1.74, 0.045, 0.4, wood, baseMeta(`shelf_${i}`, 'ambientcg:dark_espresso_walnut_1k')),
        );
        shelf.position.set(0, 0.12 + i * 0.48, 0);
        group.add(shelf);
      }
      const vase = register(
        createSingleMatMesh(
          new THREE.CylinderGeometry(0.07, 0.1, 0.28, 14),
          ceramic,
          baseMeta('shelf_vase', 'ambientcg:terracotta_ceramic_pot_1k'),
        ),
      );
      vase.position.set(-0.4, 1.24, 0);
      group.add(vase);
      break;
    }

    case 'dining_chair': {
      const wood = getMat('polyhaven:fluted_walnut_ripado_1k');
      const linen = getMat('ambientcg:warm_linen_1k');
      for (const [lx, lz] of [
        [-0.22, -0.22],
        [0.22, -0.22],
        [-0.22, 0.22],
        [0.22, 0.22],
      ]) {
        const leg = register(
          createSingleMatMesh(
            new THREE.CylinderGeometry(0.018, 0.014, 0.44, 10),
            wood,
            baseMeta('dchair_legs', 'polyhaven:fluted_walnut_ripado_1k'),
          ),
        );
        leg.position.set(lx, 0.22, lz);
        group.add(leg);
      }
      const seat = register(
        createFacePaintableBox(0.48, 0.06, 0.48, linen, baseMeta('dchair_seat', 'ambientcg:warm_linen_1k')),
      );
      seat.position.set(0, 0.46, 0);
      group.add(seat);
      const back = register(
        createFacePaintableBox(0.48, 0.34, 0.05, wood, baseMeta('dchair_back', 'polyhaven:fluted_walnut_ripado_1k')),
      );
      back.position.set(0, 0.68, -0.22);
      group.add(back);
      break;
    }

    case 'side_table': {
      const bronze = getMat('polyhaven:anodized_bronze_1k');
      const marble = getMat('polyhaven:cream_veined_marble_2k');
      const col = register(
        createSingleMatMesh(
          new THREE.CylinderGeometry(0.08, 0.14, 0.5, 16),
          bronze,
          baseMeta('side_base', 'polyhaven:anodized_bronze_1k'),
        ),
      );
      col.position.y = 0.25;
      group.add(col);
      const top = register(
        createSingleMatMesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.04, 22),
          marble,
          baseMeta('side_top', 'polyhaven:cream_veined_marble_2k'),
        ),
      );
      top.position.y = 0.52;
      group.add(top);
      break;
    }

    case 'ceramic_planter': {
      const ceramic = getMat('ambientcg:terracotta_ceramic_pot_1k');
      const foliage = getMat('ambientcg:olive_foliage_1k');
      const bowl = register(
        createSingleMatMesh(
          new THREE.CylinderGeometry(0.32, 0.2, 0.32, 20),
          ceramic,
          baseMeta('planter_bowl', 'ambientcg:terracotta_ceramic_pot_1k'),
        ),
      );
      bowl.position.y = 0.16;
      group.add(bowl);
      const bush = register(
        createSingleMatMesh(
          new THREE.DodecahedronGeometry(0.24, 1),
          foliage,
          baseMeta('planter_bush', 'ambientcg:olive_foliage_1k'),
        ),
      );
      bush.position.y = 0.38;
      bush.scale.set(1.2, 0.75, 1.2);
      group.add(bush);
      break;
    }

    case 'coffee_table':
    default: {
      const travertine = getMat('ambientcg:roman_travertine_2k');
      const plinth = register(
        createFacePaintableBox(0.92, 0.31, 0.52, travertine, baseMeta('ct_plinth', 'ambientcg:roman_travertine_2k')),
      );
      plinth.position.y = 0.155;
      group.add(plinth);
      const top = register(
        createFacePaintableBox(1.28, 0.07, 0.74, travertine, baseMeta('ct_top', 'ambientcg:roman_travertine_2k')),
      );
      top.position.y = 0.345;
      group.add(top);
      break;
    }
  }

  // Contact shadow disc beneath furniture
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(Math.max(catalogItem.dimensionsM[0], catalogItem.dimensionsM[2]) * 0.55, 20),
    new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.012;
  group.add(shadowDisc);

  group.position.set(...placed.position);
  group.rotation.set(
    THREE.MathUtils.degToRad(placed.rotationDeg[0]),
    THREE.MathUtils.degToRad(placed.rotationDeg[1]),
    THREE.MathUtils.degToRad(placed.rotationDeg[2]),
  );
  group.scale.set(...placed.scale);
  group.visible = placed.visible;

  return { group, meshes };
}
