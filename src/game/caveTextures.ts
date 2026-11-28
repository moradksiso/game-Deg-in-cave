import * as THREE from 'three';
import { BlockType } from '../types/cave';

export interface BlockTextureSet {
  map: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

export interface CaveTextureBundle {
  blocks: Partial<Record<BlockType, BlockTextureSet>>;
  cracks: THREE.CanvasTexture[];
  lava: THREE.CanvasTexture;
  dispose: () => void;
}

const SIZE = 128;

/* ---------------- noise helpers ---------------- */

function makeValueNoise(size: number, cells: number): Float32Array {
  const lattice = new Float32Array((cells + 1) * (cells + 1));
  for (let i = 0; i < lattice.length; i++) lattice[i] = Math.random();
  // make tileable
  for (let i = 0; i <= cells; i++) {
    lattice[i * (cells + 1) + cells] = lattice[i * (cells + 1)];
    lattice[cells * (cells + 1) + i] = lattice[i];
  }
  const out = new Float32Array(size * size);
  const smooth = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells;
      const fy = (y / size) * cells;
      const ix = Math.floor(fx);
      const iy = Math.floor(fy);
      const tx = smooth(fx - ix);
      const ty = smooth(fy - iy);
      const a = lattice[iy * (cells + 1) + ix];
      const b = lattice[iy * (cells + 1) + ix + 1];
      const c = lattice[(iy + 1) * (cells + 1) + ix];
      const d = lattice[(iy + 1) * (cells + 1) + ix + 1];
      out[y * size + x] = a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty;
    }
  }
  return out;
}

function fbm(size: number, octaves: number[]): Float32Array {
  const out = new Float32Array(size * size);
  let total = 0;
  octaves.forEach((cells, i) => {
    const w = 1 / (i + 1);
    total += w;
    const n = makeValueNoise(size, cells);
    for (let k = 0; k < out.length; k++) out[k] += n[k] * w;
  });
  for (let k = 0; k < out.length; k++) out[k] /= total;
  return out;
}

const hexToRgb = (hex: string): [number, number, number] => {
  const v = parseInt(hex.replace('#', ''), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
};

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

interface StoneOptions {
  dark: string;
  mid: string;
  light: string;
  octaves?: number[];
  bands?: number; // strata band strength
  cracks?: number;
  bevel?: number;
  pebbles?: { color: string; count: number; min: number; max: number };
  sheen?: boolean;
}

function newCanvas(): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  return [canvas, canvas.getContext('2d')!];
}

function paintStone(ctx: CanvasRenderingContext2D, o: StoneOptions): void {
  const n = fbm(SIZE, o.octaves ?? [4, 8, 16, 32]);
  const dark = hexToRgb(o.dark);
  const mid = hexToRgb(o.mid);
  const light = hexToRgb(o.light);
  const img = ctx.createImageData(SIZE, SIZE);
  const bevel = o.bevel ?? 0.22;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      let v = n[y * SIZE + x];
      if (o.bands) v += Math.sin((y + n[y * SIZE + x] * 22) * 0.19) * o.bands;
      v = Math.min(1, Math.max(0, v));
      const c =
        v < 0.5
          ? [mix(dark[0], mid[0], v * 2), mix(dark[1], mid[1], v * 2), mix(dark[2], mid[2], v * 2)]
          : [mix(mid[0], light[0], (v - 0.5) * 2), mix(mid[1], light[1], (v - 0.5) * 2), mix(mid[2], light[2], (v - 0.5) * 2)];
      // bevel / edge occlusion
      const edge = Math.min(x, y, SIZE - 1 - x, SIZE - 1 - y);
      let shade = 1;
      if (edge < 6) shade = 1 - bevel * (1 - edge / 6);
      if ((x < 3 || y < 3) && edge < 3) shade += 0.08; // top-left highlight
      const i = (y * SIZE + x) * 4;
      img.data[i] = c[0] * shade;
      img.data[i + 1] = c[1] * shade;
      img.data[i + 2] = c[2] * shade;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  if (o.pebbles) {
    for (let i = 0; i < o.pebbles.count; i++) {
      const r = o.pebbles.min + Math.random() * (o.pebbles.max - o.pebbles.min);
      const x = 8 + Math.random() * (SIZE - 16);
      const y = 8 + Math.random() * (SIZE - 16);
      ctx.fillStyle = o.pebbles.color;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * (0.6 + Math.random() * 0.4), Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.beginPath();
      ctx.ellipse(x - r * 0.3, y - r * 0.3, r * 0.4, r * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (let c = 0; c < (o.cracks ?? 0); c++) {
    drawCrack(ctx, Math.random() * SIZE, Math.random() * SIZE, 18 + Math.random() * 30, 'rgba(0,0,0,0.45)', 1.2);
  }

  if (o.sheen) {
    const g = ctx.createLinearGradient(0, 0, SIZE, SIZE);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(200,170,255,0.10)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.55, 'rgba(200,170,255,0.10)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, SIZE, SIZE);
  }
}

function drawCrack(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  color: string,
  width: number
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  let ang = Math.random() * Math.PI * 2;
  let px = x;
  let py = y;
  const segs = 4 + Math.floor(Math.random() * 4);
  for (let s = 0; s < segs; s++) {
    ang += (Math.random() - 0.5) * 1.2;
    px += Math.cos(ang) * (len / segs);
    py += Math.sin(ang) * (len / segs);
    ctx.lineTo(px, py);
  }
  ctx.stroke();
}

/** Faceted gem crystal (used for ore spots) */
function drawGem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  base: string,
  light: string,
  dark: string
): void {
  const sides = 5 + Math.floor(Math.random() * 3);
  const rot = Math.random() * Math.PI;
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < sides; i++) {
    const a = rot + (i / sides) * Math.PI * 2;
    const rr = r * (0.75 + Math.random() * 0.35);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  // dark outline (sitting in rock)
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i ? ctx.lineTo(px + 1.5, py + 1.5) : ctx.moveTo(px + 1.5, py + 1.5)));
  ctx.closePath();
  ctx.fill();
  // facets
  for (let i = 0; i < sides; i++) {
    const [ax, ay] = pts[i];
    const [bx, by] = pts[(i + 1) % sides];
    ctx.fillStyle = i % 3 === 0 ? light : i % 3 === 1 ? base : dark;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.closePath();
    ctx.fill();
  }
  // specular glint
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(x - r * 0.3, y - r * 0.3, Math.max(1, r * 0.16), 0, Math.PI * 2);
  ctx.fill();
}

function oreTextures(
  stone: StoneOptions,
  base: string,
  light: string,
  dark: string,
  count: number,
  minR: number,
  maxR: number,
  maxAniso: number
): BlockTextureSet {
  const [canvas, ctx] = newCanvas();
  paintStone(ctx, stone);
  const [eCanvas, eCtx] = newCanvas();
  eCtx.fillStyle = '#000';
  eCtx.fillRect(0, 0, SIZE, SIZE);
  const spots: Array<[number, number, number]> = [];
  for (let i = 0; i < count; i++) {
    const r = minR + Math.random() * (maxR - minR);
    spots.push([r + 6 + Math.random() * (SIZE - 2 * r - 12), r + 6 + Math.random() * (SIZE - 2 * r - 12), r]);
  }
  spots.forEach(([x, y, r]) => {
    drawGem(ctx, x, y, r, base, light, dark);
    drawGem(eCtx, x, y, r * 0.9, base, light, base);
  });
  return { map: finish(canvas, maxAniso), emissiveMap: finish(eCanvas, maxAniso) };
}

function finish(canvas: HTMLCanvasElement, maxAniso: number, nearest = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

/* ---------------- stone presets ---------------- */

const DIRT: StoneOptions = {
  dark: '#3d2616',
  mid: '#6b4429',
  light: '#93653f',
  bands: 0.05,
  pebbles: { color: '#4a3020', count: 22, min: 2, max: 5 },
};
const LIMESTONE: StoneOptions = {
  dark: '#5a554c',
  mid: '#847e71',
  light: '#aaa392',
  bands: 0.12,
  cracks: 3,
};
const BASALT: StoneOptions = {
  dark: '#15171d',
  mid: '#2d313b',
  light: '#4b5160',
  cracks: 5,
  octaves: [6, 12, 24, 48],
};
const OBSIDIAN: StoneOptions = {
  dark: '#0a0610',
  mid: '#1e1229',
  light: '#3e2a55',
  octaves: [3, 6, 12],
  bevel: 0.35,
  sheen: true,
};

export function createCaveTextures(maxAniso: number): CaveTextureBundle {
  const all: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    all.push(t);
    return t;
  };
  const stoneTex = (o: StoneOptions) => {
    const [c, ctx] = newCanvas();
    paintStone(ctx, o);
    return { map: track(finish(c, maxAniso)) } as BlockTextureSet;
  };
  const ore = (...args: Parameters<typeof oreTextures>) => {
    const set = oreTextures(...args);
    track(set.map);
    if (set.emissiveMap) track(set.emissiveMap);
    return set;
  };

  const blocks: Partial<Record<BlockType, BlockTextureSet>> = {};
  blocks[BlockType.Dirt] = stoneTex(DIRT);
  blocks[BlockType.Limestone] = stoneTex(LIMESTONE);
  blocks[BlockType.Basalt] = stoneTex(BASALT);
  blocks[BlockType.Obsidian] = stoneTex(OBSIDIAN);
  blocks[BlockType.Bedrock] = stoneTex({
    dark: '#050507',
    mid: '#121217',
    light: '#24242c',
    cracks: 8,
    bevel: 0.1,
  });

  blocks[BlockType.CopperOre] = ore(LIMESTONE, '#d97742', '#fdba74', '#9a3412', 6, 5, 9, maxAniso);
  blocks[BlockType.GoldOre] = ore(LIMESTONE, '#f59e0b', '#fef08a', '#b45309', 6, 5, 10, maxAniso);
  blocks[BlockType.EmeraldOre] = ore(BASALT, '#10b981', '#a7f3d0', '#065f46', 5, 6, 11, maxAniso);
  blocks[BlockType.RubyOre] = ore(BASALT, '#f43f5e', '#fecdd3', '#9f1239', 5, 6, 11, maxAniso);
  blocks[BlockType.AmethystOre] = ore(BASALT, '#a855f7', '#e9d5ff', '#6b21a8', 5, 7, 12, maxAniso);
  blocks[BlockType.SapphireOre] = ore(OBSIDIAN, '#3b82f6', '#bfdbfe', '#1e3a8a', 5, 7, 12, maxAniso);
  blocks[BlockType.DiamondOre] = ore(OBSIDIAN, '#e0f2fe', '#ffffff', '#7dd3fc', 4, 8, 13, maxAniso);

  // Crystal guardian wall
  blocks[BlockType.CrystalWall] = ore(
    { dark: '#06303d', mid: '#0e5163', light: '#1b7b92', octaves: [4, 8], bevel: 0.3 },
    '#22d3ee',
    '#cffafe',
    '#0e7490',
    9,
    6,
    14,
    maxAniso
  );
  blocks[BlockType.VoidCrystal] = ore(
    { dark: '#0c0414', mid: '#1f0b33', light: '#3b1460', octaves: [3, 6], bevel: 0.35, sheen: true },
    '#9333ea',
    '#f0abfc',
    '#4c1d95',
    9,
    6,
    14,
    maxAniso
  );

  // Camp floor: stone tiles
  {
    const [c, ctx] = newCanvas();
    paintStone(ctx, { dark: '#3b3630', mid: '#5e564d', light: '#7c7266', bevel: 0.05 });
    ctx.strokeStyle = 'rgba(20,16,12,0.7)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 64);
      ctx.lineTo(SIZE, i * 64);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 64);
    ctx.moveTo(32, 64);
    ctx.lineTo(32, 128);
    ctx.moveTo(96, 64);
    ctx.lineTo(96, 128);
    ctx.stroke();
    blocks[BlockType.CampFloor] = { map: track(finish(c, maxAniso)) };
  }

  // Wood planks
  {
    const [c, ctx] = newCanvas();
    for (let p = 0; p < 4; p++) {
      const y0 = p * 32;
      const tone = ['#6b3b17', '#7a4520', '#5e3313', '#704019'][p];
      ctx.fillStyle = tone;
      ctx.fillRect(0, y0, SIZE, 32);
      for (let g = 0; g < 9; g++) {
        ctx.strokeStyle = 'rgba(40,20,5,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const gy = y0 + 3 + Math.random() * 26;
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(40, gy + 3, 80, gy - 3, SIZE, gy + 1);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(0, y0 + 30, SIZE, 2);
      ctx.fillStyle = '#2b1a0c';
      ctx.beginPath();
      ctx.arc(10, y0 + 16, 2.5, 0, Math.PI * 2);
      ctx.arc(SIZE - 10, y0 + 16, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    blocks[BlockType.WoodSupport] = { map: track(finish(c, maxAniso)) };
  }

  // Ladder (transparent background, rails + rungs)
  {
    const [c, ctx] = newCanvas();
    ctx.clearRect(0, 0, SIZE, SIZE);
    const wood = (x: number, y: number, w: number, h: number) => {
      const g = ctx.createLinearGradient(x, y, x + w, y + h);
      g.addColorStop(0, '#b7752f');
      g.addColorStop(1, '#7c4614');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(40,20,5,0.6)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    };
    wood(10, 0, 16, SIZE);
    wood(SIZE - 26, 0, 16, SIZE);
    for (let r = 0; r < 4; r++) wood(20, 12 + r * 32, SIZE - 40, 11);
    const t = finish(c, maxAniso);
    blocks[BlockType.Ladder] = { map: track(t) };
  }

  // Lava (also used as emissive)
  let lava: THREE.CanvasTexture;
  {
    const [c, ctx] = newCanvas();
    const n = fbm(SIZE, [3, 6, 12, 24]);
    const img = ctx.createImageData(SIZE, SIZE);
    for (let k = 0; k < n.length; k++) {
      const v = n[k];
      const hot = Math.pow(Math.max(0, Math.min(1, (v - 0.32) * 2.2)), 1.3);
      img.data[k * 4] = 60 + 195 * hot;
      img.data[k * 4 + 1] = 8 + 170 * hot * hot;
      img.data[k * 4 + 2] = 4 + 50 * hot * hot * hot;
      img.data[k * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    lava = track(finish(c, maxAniso));
    lava.wrapS = THREE.RepeatWrapping;
    lava.wrapT = THREE.RepeatWrapping;
    blocks[BlockType.Lava] = { map: lava, emissiveMap: lava };
  }

  // Crack overlays (3 stages)
  const cracks: THREE.CanvasTexture[] = [];
  for (let stage = 1; stage <= 3; stage++) {
    const [c, ctx] = newCanvas();
    ctx.clearRect(0, 0, SIZE, SIZE);
    const count = stage * 4;
    for (let k = 0; k < count; k++) {
      drawCrack(ctx, SIZE / 2 + (Math.random() - 0.5) * 30, SIZE / 2 + (Math.random() - 0.5) * 30, 30 + stage * 14, 'rgba(0,0,0,0.85)', 2 + stage * 0.6);
    }
    for (let k = 0; k < count * 2; k++) {
      drawCrack(ctx, Math.random() * SIZE, Math.random() * SIZE, 10 + stage * 6, 'rgba(0,0,0,0.6)', 1.2);
    }
    cracks.push(track(finish(c, maxAniso, true)));
  }

  return {
    blocks,
    cracks,
    lava,
    dispose: () => all.forEach((t) => t.dispose()),
  };
}

/** Canvas texture used on machine front panels / signs (Arabic text) */
export function makeSignTexture(
  title: string,
  subtitle: string,
  accent: string,
  icon: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 320);
  g.addColorStop(0, '#0b1220');
  g.addColorStop(1, '#020617');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 240, 304);
  // scanlines
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  for (let y = 0; y < 320; y += 4) ctx.fillRect(0, y, 256, 1);

  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText(icon, 128, 130);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(title, 128, 205);
  ctx.fillStyle = accent;
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(subtitle, 128, 250);
  ctx.fillStyle = 'rgba(248,250,252,0.6)';
  ctx.font = '18px sans-serif';
  ctx.fillText('اضغط E للاستخدام', 128, 290);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
