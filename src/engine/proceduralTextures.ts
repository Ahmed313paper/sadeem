import * as THREE from 'three';
import { MaterialOverride, PBRMaterialItem } from '../types/sadeem';

interface CachedTexturePair {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
}

const texturePairCache = new Map<string, CachedTexturePair>();
const swatchUrlCache = new Map<string, string>();

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) + 1;
}

function drawMaterialPattern(
  ctx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  size: number,
  mat: PBRMaterialItem,
): void {
  const rand = seededRand(hashString(mat.id));
  const [r1, g1, b1] = hexToRgb(mat.baseColor);
  const [r2, g2, b2] = hexToRgb(mat.secondaryColor ?? mat.baseColor);

  // Base fill
  ctx.fillStyle = mat.baseColor;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  switch (mat.pattern) {
    case 'plaster':
    case 'microcement': {
      const patches = mat.pattern === 'microcement' ? 90 : 55;
      for (let i = 0; i < patches; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const rad = 16 + rand() * 44;
        const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
        const alpha = mat.pattern === 'microcement' ? 0.14 : 0.08;
        grad.addColorStop(0, `rgba(${r2},${g2},${b2},${alpha})`);
        grad.addColorStop(1, `rgba(${r2},${g2},${b2},0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.fill();

        const bVal = Math.floor(110 + rand() * 35);
        bCtx.fillStyle = `rgba(${bVal},${bVal},${bVal},0.16)`;
        bCtx.beginPath();
        bCtx.arc(x, y, rad * 0.7, 0, Math.PI * 2);
        bCtx.fill();
      }
      // Fine plaster grain
      for (let i = 0; i < 600; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const shade = rand() > 0.5 ? 255 : 0;
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.025)`;
        ctx.fillRect(x, y, 2, 2);
        bCtx.fillStyle = `rgba(${shade},${shade},${shade},0.08)`;
        bCtx.fillRect(x, y, 2, 2);
      }
      break;
    }

    case 'chevron_wood': {
      const cols = 4;
      const rows = 8;
      const colW = size / cols;
      const rowH = size / rows;
      for (let c = 0; c < cols; c++) {
        const dir = c % 2 === 0 ? 1 : -1;
        for (let r = -1; r <= rows + 1; r++) {
          const x0 = c * colW;
          const y0 = r * rowH;
          const mix = 0.25 + rand() * 0.75;
          const rr = Math.round(r1 * mix + r2 * (1 - mix));
          const gg = Math.round(g1 * mix + g2 * (1 - mix));
          const bb = Math.round(b1 * mix + b2 * (1 - mix));
          ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
          ctx.beginPath();
          ctx.moveTo(x0, y0);
          ctx.lineTo(x0 + colW, y0 + dir * rowH * 0.8);
          ctx.lineTo(x0 + colW, y0 + rowH + dir * rowH * 0.8);
          ctx.lineTo(x0, y0 + rowH);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = 'rgba(30,18,10,0.28)';
          ctx.lineWidth = 1.2;
          ctx.stroke();

          bCtx.strokeStyle = '#303030';
          bCtx.lineWidth = 1.6;
          bCtx.beginPath();
          bCtx.moveTo(x0, y0);
          bCtx.lineTo(x0 + colW, y0 + dir * rowH * 0.8);
          bCtx.stroke();
        }
      }
      break;
    }

    case 'wood_planks': {
      const planks = 6;
      const plankH = size / planks;
      for (let p = 0; p < planks; p++) {
        const y = p * plankH;
        const mix = 0.35 + rand() * 0.65;
        ctx.fillStyle = `rgb(${Math.round(r1 * mix + r2 * (1 - mix))},${Math.round(
          g1 * mix + g2 * (1 - mix),
        )},${Math.round(b1 * mix + b2 * (1 - mix))})`;
        ctx.fillRect(0, y, size, plankH - 1.5);

        // Grain streaks
        for (let g = 0; g < 16; g++) {
          const gy = y + rand() * plankH;
          ctx.strokeStyle = `rgba(${r2},${g2},${b2},0.18)`;
          ctx.lineWidth = 0.8 + rand() * 1.4;
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(size * 0.33, gy + (rand() - 0.5) * 4, size * 0.66, gy + (rand() - 0.5) * 4, size, gy);
          ctx.stroke();
        }

        // Plank seam
        ctx.fillStyle = 'rgba(20,12,6,0.35)';
        ctx.fillRect(0, y + plankH - 1.5, size, 1.5);
        bCtx.fillStyle = '#252525';
        bCtx.fillRect(0, y + plankH - 2, size, 2);
      }
      break;
    }

    case 'fluted_wood': {
      const flutes = 16;
      const fw = size / flutes;
      for (let i = 0; i < flutes; i++) {
        const x = i * fw;
        const grad = ctx.createLinearGradient(x, 0, x + fw, 0);
        grad.addColorStop(0, `rgb(${r2},${g2},${b2})`);
        grad.addColorStop(0.35, `rgb(${r1},${g1},${b1})`);
        grad.addColorStop(0.75, `rgb(${Math.min(255, r1 + 16)},${Math.min(255, g1 + 12)},${Math.min(255, b1 + 8)})`);
        grad.addColorStop(1, `rgb(${Math.max(0, r2 - 14)},${Math.max(0, g2 - 12)},${Math.max(0, b2 - 10)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(x, 0, fw, size);

        const bGrad = bCtx.createLinearGradient(x, 0, x + fw, 0);
        bGrad.addColorStop(0, '#222222');
        bGrad.addColorStop(0.5, '#E0E0E0');
        bGrad.addColorStop(1, '#222222');
        bCtx.fillStyle = bGrad;
        bCtx.fillRect(x, 0, fw, size);
      }
      break;
    }

    case 'marble': {
      // Soft mineral clouds + delicate organic veins
      for (let i = 0; i < 24; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const rad = 24 + rand() * 56;
        const grad = ctx.createRadialGradient(x, y, 4, x, y, rad);
        grad.addColorStop(0, `rgba(${r2},${g2},${b2},0.16)`);
        grad.addColorStop(1, `rgba(${r2},${g2},${b2},0)`);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }
      for (let v = 0; v < 9; v++) {
        let vx = rand() * size;
        let vy = 0;
        ctx.strokeStyle = `rgba(${r2},${g2},${b2},${0.25 + rand() * 0.35})`;
        ctx.lineWidth = 0.7 + rand() * 1.8;
        ctx.beginPath();
        ctx.moveTo(vx, vy);
        for (let step = 0; step < 12; step++) {
          vx += (rand() - 0.35) * 32;
          vy += size / 11;
          ctx.lineTo(vx, vy);
        }
        ctx.stroke();
      }
      break;
    }

    case 'travertine':
    case 'limestone': {
      const tiles = mat.pattern === 'limestone' ? 3 : 2;
      const tw = size / tiles;
      for (let ty = 0; ty < tiles; ty++) {
        for (let tx = 0; tx < tiles; tx++) {
          const v = 0.92 + rand() * 0.14;
          ctx.fillStyle = `rgb(${Math.min(255, Math.round(r1 * v))},${Math.min(
            255,
            Math.round(g1 * v),
          )},${Math.min(255, Math.round(b1 * v))})`;
          ctx.fillRect(tx * tw + 1, ty * tw + 1, tw - 2, tw - 2);
        }
      }
      // Horizontal travertine strata
      const strata = mat.pattern === 'travertine' ? 42 : 18;
      for (let i = 0; i < strata; i++) {
        const y = rand() * size;
        ctx.fillStyle = `rgba(${r2},${g2},${b2},${0.18 + rand() * 0.22})`;
        ctx.fillRect(0, y, size, 1 + rand() * 3.5);
        bCtx.fillStyle = `rgba(90,90,90,0.35)`;
        bCtx.fillRect(rand() * size, y, 20 + rand() * 70, 1.5);
      }
      ctx.strokeStyle = 'rgba(70,64,56,0.28)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < tiles; i++) {
        ctx.beginPath();
        ctx.moveTo(i * tw, 0);
        ctx.lineTo(i * tw, size);
        ctx.moveTo(0, i * tw);
        ctx.lineTo(size, i * tw);
        ctx.stroke();
      }
      break;
    }

    case 'concrete': {
      // Formwork panels + subtle tie holes
      const half = size / 2;
      ctx.strokeStyle = 'rgba(40,45,50,0.24)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(1, 1, size - 2, half - 1);
      ctx.strokeRect(1, half, size - 2, half - 1);
      const holes = [
        [size * 0.2, half * 0.5],
        [size * 0.8, half * 0.5],
        [size * 0.2, half * 1.5],
        [size * 0.8, half * 1.5],
      ];
      for (const [hx, hy] of holes) {
        ctx.fillStyle = 'rgba(45,48,52,0.45)';
        ctx.beginPath();
        ctx.arc(hx, hy, 4, 0, Math.PI * 2);
        ctx.fill();
        bCtx.fillStyle = '#202020';
        bCtx.beginPath();
        bCtx.arc(hx, hy, 4.5, 0, Math.PI * 2);
        bCtx.fill();
      }
      for (let i = 0; i < 450; i++) {
        ctx.fillStyle = `rgba(${r2},${g2},${b2},0.16)`;
        ctx.fillRect(rand() * size, rand() * size, 3, 3);
      }
      break;
    }

    case 'asphalt': {
      for (let i = 0; i < 1600; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const light = rand() > 0.5;
        ctx.fillStyle = light ? 'rgba(210,215,220,0.16)' : `rgba(${r2},${g2},${b2},0.35)`;
        ctx.fillRect(x, y, 2, 2);
        const bv = light ? 185 : 70;
        bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
        bCtx.fillRect(x, y, 2, 2);
      }
      break;
    }

    case 'brick':
    case 'stone_split': {
      const rows = mat.pattern === 'brick' ? 8 : 6;
      const cols = mat.pattern === 'brick' ? 4 : 3;
      const bh = size / rows;
      const bw = size / cols;
      // Mortar background
      ctx.fillStyle = mat.secondaryColor ?? '#D6CEC2';
      ctx.fillRect(0, 0, size, size);
      bCtx.fillStyle = '#282828';
      bCtx.fillRect(0, 0, size, size);

      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * (bw / 2);
        for (let c = -1; c <= cols; c++) {
          const x = c * bw + offset;
          const y = r * bh;
          const v = 0.85 + rand() * 0.25;
          ctx.fillStyle = `rgb(${Math.min(255, Math.round(r1 * v))},${Math.min(
            255,
            Math.round(g1 * v),
          )},${Math.min(255, Math.round(b1 * v))})`;
          ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          bCtx.fillStyle = `rgb(${Math.round(180 + rand() * 45)},${Math.round(180 + rand() * 45)},${Math.round(
            180 + rand() * 45,
          )})`;
          bCtx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        }
      }
      break;
    }

    case 'metal_brushed':
    case 'metal_matte': {
      const streaks = mat.pattern === 'metal_brushed' ? 240 : 60;
      for (let i = 0; i < streaks; i++) {
        const y = rand() * size;
        ctx.fillStyle =
          rand() > 0.5 ? `rgba(255,255,255,0.08)` : `rgba(${r2},${g2},${b2},0.18)`;
        ctx.fillRect(0, y, size, 1);
        bCtx.fillStyle = rand() > 0.5 ? '#969696' : '#6A6A6A';
        bCtx.fillRect(0, y, size, 1);
      }
      break;
    }

    case 'boucle':
    case 'linen':
    case 'rug':
    case 'velvet':
    case 'leather': {
      const step = mat.pattern === 'rug' ? 4 : 6;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const alt = ((x + y) / step) % 2 === 0;
          ctx.fillStyle = alt
            ? `rgba(${r2},${g2},${b2},0.22)`
            : `rgba(255,255,255,0.08)`;
          ctx.fillRect(x, y, step - 1, step - 1);
          bCtx.fillStyle = alt ? '#A8A8A8' : '#646464';
          bCtx.fillRect(x, y, step - 1, step - 1);
        }
      }
      break;
    }

    case 'grass':
    case 'foliage': {
      for (let i = 0; i < 1100; i++) {
        const x = rand() * size;
        const y = rand() * size;
        ctx.strokeStyle = rand() > 0.45 ? `rgba(${r2},${g2},${b2},0.5)` : `rgba(${Math.min(255, r1 + 26)},${Math.min(255, g1 + 30)},${b1},0.45)`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 7, y - 5 - rand() * 7);
        ctx.stroke();
      }
      break;
    }

    case 'water': {
      // Turquoise pool caustics net
      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, mat.baseColor);
      grad.addColorStop(1, '#1E96AD');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = 'rgba(180, 248, 255, 0.34)';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 24; i++) {
        const cx = rand() * size;
        const cy = rand() * size;
        const rx = 18 + rand() * 34;
        const ry = 12 + rand() * 24;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.stroke();

        bCtx.strokeStyle = 'rgba(220,220,220,0.4)';
        bCtx.lineWidth = 3;
        bCtx.beginPath();
        bCtx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        bCtx.stroke();
      }
      break;
    }

    case 'glass':
    case 'ceramic':
    case 'emissive':
    default: {
      if (mat.pattern === 'ceramic') {
        for (let i = 0; i < 350; i++) {
          ctx.fillStyle = `rgba(${r2},${g2},${b2},0.14)`;
          ctx.fillRect(rand() * size, rand() * size, 2, 2);
        }
      }
      break;
    }
  }
}

export function getOrCreateTexturePair(
  mat: PBRMaterialItem,
  maxAnisotropy: number,
): CachedTexturePair {
  const existing = texturePairCache.get(mat.id);
  if (existing) return existing;

  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;

  const ctx = albedoCanvas.getContext('2d')!;
  const bCtx = bumpCanvas.getContext('2d')!;
  drawMaterialPattern(ctx, bCtx, size, mat);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  albedo.needsUpdate = true;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  bump.needsUpdate = true;

  const pair = { albedo, bump };
  texturePairCache.set(mat.id, pair);
  return pair;
}

/**
 * Creates a calibrated Three.js MeshStandardMaterial matching glTF 2.0 / Godot 4.8 StandardMaterial3D.
 */
export function buildThreeMaterial(
  mat: PBRMaterialItem,
  maxAnisotropy: number,
  clippingPlanes: THREE.Plane[],
  override?: MaterialOverride,
): THREE.MeshStandardMaterial {
  const pair = getOrCreateTexturePair(mat, maxAnisotropy);
  const scaleX = override ? override.uvScale[0] : mat.defaultUvScale[0];
  const scaleY = override ? override.uvScale[1] : mat.defaultUvScale[1];
  const rotRad = override ? THREE.MathUtils.degToRad(override.uvRotationDeg) : 0;
  const offX = override ? override.uvOffset[0] : 0;
  const offY = override ? override.uvOffset[1] : 0;

  // Clone texture references only when UV differs from base so draw calls stay lightweight
  const needsCustomUv = Boolean(override);
  const albedoMap = needsCustomUv ? pair.albedo.clone() : pair.albedo;
  const bumpMap = needsCustomUv ? pair.bump.clone() : pair.bump;
  albedoMap.needsUpdate = true;
  bumpMap.needsUpdate = true;

  albedoMap.repeat.set(scaleX, scaleY);
  albedoMap.rotation = rotRad;
  albedoMap.offset.set(offX, offY);
  bumpMap.repeat.set(scaleX, scaleY);
  bumpMap.rotation = rotRad;
  bumpMap.offset.set(offX, offY);

  const roughness = THREE.MathUtils.clamp(
    mat.roughness * (override ? override.roughnessMult : 1.0),
    0.04,
    1.0,
  );
  const metalness = THREE.MathUtils.clamp(
    mat.metalness * (override ? override.metallicMult : 1.0),
    0.0,
    1.0,
  );
  const bumpScale = (override ? override.normalStrength : mat.normalStrength) * 0.08;

  const isEmissive = override
    ? override.emissionEnabled
    : Boolean(mat.emissiveColor && (mat.emissiveEnergy ?? 0) > 0);
  const emissiveHex = override ? override.emissionColor : mat.emissiveColor ?? '#000000';
  const emissiveIntensity = isEmissive
    ? override
      ? override.emissionEnergy
      : mat.emissiveEnergy ?? 1.5
    : 0;

  const isGlass = mat.pattern === 'glass';
  const isWater = mat.pattern === 'water';

  const threeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(override ? override.tint : '#FFFFFF'),
    map: isGlass ? null : albedoMap,
    bumpMap: isGlass ? null : bumpMap,
    bumpScale,
    roughness,
    metalness,
    transparent: Boolean(mat.transparent),
    opacity: mat.opacity ?? 1.0,
    depthWrite: isGlass ? false : true,
    emissive: new THREE.Color(isEmissive ? emissiveHex : '#000000'),
    emissiveIntensity,
    envMapIntensity: isGlass ? 1.4 : mat.metalness > 0.5 ? 1.25 : 0.85,
    side: isGlass || isWater ? THREE.DoubleSide : THREE.FrontSide,
    clippingPlanes,
    clipShadows: true,
  });

  if (isGlass) {
    threeMat.color.set(override && override.tint !== '#FFFFFF' ? override.tint : mat.baseColor);
  }

  threeMat.userData = {
    sadeemMaterialId: mat.id,
    overrideId: override?.id ?? null,
  };

  return threeMat;
}

/**
 * Generates a crisp 96x96 spherical PBR material preview swatch data URL.
 */
export function getMaterialSwatchUrl(mat: PBRMaterialItem): string {
  const cached = swatchUrlCache.get(mat.id);
  if (cached) return cached;
  if (typeof document === 'undefined') return '';

  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Dark studio backdrop
  ctx.fillStyle = '#0D1218';
  ctx.fillRect(0, 0, size, size);

  // Subtle architectural grid lines behind sphere
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  for (let i = 16; i < size; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Generate pattern tile on temp canvas
  const patCanvas = document.createElement('canvas');
  patCanvas.width = 96;
  patCanvas.height = 96;
  const pCtx = patCanvas.getContext('2d')!;
  const bCanvas = document.createElement('canvas');
  bCanvas.width = 96;
  bCanvas.height = 96;
  drawMaterialPattern(pCtx, bCanvas.getContext('2d')!, 96, mat);

  // Clip circle for material sphere
  const cx = size / 2;
  const cy = size / 2;
  const r = 36;

  // Soft drop shadow
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r - 2, r * 0.78, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  ctx.drawImage(patCanvas, cx - r, cy - r, r * 2, r * 2);

  // Spherical PBR lighting shading
  const shadeGrad = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, r * 1.15);
  shadeGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
  shadeGrad.addColorStop(0.55, 'rgba(0,0,0,0.05)');
  shadeGrad.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = shadeGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Specular highlight inversely proportional to roughness
  const specAlpha = Math.max(0.05, (1 - mat.roughness) * (mat.metalness > 0.5 ? 0.85 : 0.58));
  const specRad = 8 + mat.roughness * 18;
  const specGrad = ctx.createRadialGradient(cx - 13, cy - 14, 1, cx - 13, cy - 14, specRad);
  specGrad.addColorStop(0, `rgba(255,255,255,${specAlpha})`);
  specGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = specGrad;
  ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

  // Emissive inner glow for LEDs
  if (mat.emissiveColor && (mat.emissiveEnergy ?? 0) > 0) {
    const emGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    emGrad.addColorStop(0, mat.emissiveColor);
    emGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = emGrad;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  ctx.restore();

  // Subtle rim ring
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const url = canvas.toDataURL('image/png');
  swatchUrlCache.set(mat.id, url);
  return url;
}
