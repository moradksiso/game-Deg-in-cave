import * as THREE from 'three';
import { BlockType } from '../types/cave';

export interface CaveTextureBundle {
  blocks: Record<BlockType, THREE.CanvasTexture>;
  dispose: () => void;
}

function makeBlockTexture(
  baseHex: string,
  specks: Array<{ color: string; count: number; size: number }>,
  veinColor: string | null,
  maxAnisotropy: number,
  borderColor?: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 128, 128);

  // Stratified rock bands
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = y % 32 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, 128, 8);
  }

  for (const s of specks) {
    ctx.fillStyle = s.color;
    for (let i = 0; i < s.count; i++) {
      const x = Math.floor(Math.random() * (128 - s.size));
      const y = Math.floor(Math.random() * (128 - s.size));
      ctx.fillRect(x, y, s.size, s.size);
    }
  }

  if (veinColor) {
    ctx.fillStyle = veinColor;
    const spots = [
      [22, 26, 18, 14],
      [78, 22, 22, 16],
      [44, 68, 24, 18],
      [88, 84, 20, 20],
      [18, 92, 16, 14],
    ];
    spots.forEach(([x, y, w, h]) => {
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(x + 3, y + 3, 5, 4);
      ctx.fillStyle = veinColor;
    });
  }

  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 124, 124);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createCaveTextures(maxAnisotropy: number): CaveTextureBundle {
  const dirt = makeBlockTexture(
    '#6d472e',
    [
      { color: '#52331f', count: 160, size: 6 },
      { color: '#8b5e3c', count: 120, size: 5 },
    ],
    null,
    maxAnisotropy
  );

  const limestone = makeBlockTexture(
    '#7b756a',
    [
      { color: '#615c53', count: 180, size: 8 },
      { color: '#968f82', count: 140, size: 6 },
    ],
    null,
    maxAnisotropy,
    'rgba(40,36,32,0.35)'
  );

  const basalt = makeBlockTexture(
    '#2c303a',
    [
      { color: '#1b1e25', count: 200, size: 8 },
      { color: '#454b59', count: 120, size: 5 },
    ],
    null,
    maxAnisotropy,
    'rgba(10,12,18,0.5)'
  );

  const goldOre = makeBlockTexture(
    '#746e63',
    [{ color: '#555048', count: 140, size: 7 }],
    '#fbbf24',
    maxAnisotropy
  );

  const emeraldOre = makeBlockTexture(
    '#3e4450',
    [{ color: '#262b33', count: 140, size: 7 }],
    '#10b981',
    maxAnisotropy
  );

  const rubyOre = makeBlockTexture(
    '#2a2d36',
    [{ color: '#181b22', count: 140, size: 7 }],
    '#f43f5e',
    maxAnisotropy
  );

  const crystalWall = makeBlockTexture(
    '#0e4a5c',
    [
      { color: '#16687f', count: 140, size: 8 },
      { color: '#67e8f9', count: 70, size: 5 },
    ],
    '#22d3ee',
    maxAnisotropy,
    'rgba(165,243,252,0.45)'
  );

  const bedrock = makeBlockTexture(
    '#141418',
    [{ color: '#070709', count: 220, size: 8 }],
    null,
    maxAnisotropy
  );

  const campFloor = makeBlockTexture(
    '#5e564d',
    [{ color: '#463f38', count: 130, size: 6 }],
    null,
    maxAnisotropy,
    'rgba(212,155,67,0.28)'
  );

  const woodSupport = makeBlockTexture(
    '#784522',
    [{ color: '#542e14', count: 120, size: 6 }],
    null,
    maxAnisotropy,
    '#3e200b'
  );

  const ladder = makeBlockTexture(
    '#a36229',
    [{ color: '#6b3b12', count: 90, size: 4 }],
    null,
    maxAnisotropy
  );

  const legendaryGem = makeBlockTexture(
    '#0ea5e9',
    [
      { color: '#67e8f9', count: 120, size: 8 },
      { color: '#fef08a', count: 60, size: 6 },
    ],
    '#fde047',
    maxAnisotropy,
    '#fef08a'
  );

  const blocks: Record<BlockType, THREE.CanvasTexture> = {
    [BlockType.Air]: dirt,
    [BlockType.Dirt]: dirt,
    [BlockType.Limestone]: limestone,
    [BlockType.Basalt]: basalt,
    [BlockType.GoldOre]: goldOre,
    [BlockType.EmeraldOre]: emeraldOre,
    [BlockType.RubyOre]: rubyOre,
    [BlockType.CrystalWall]: crystalWall,
    [BlockType.Bedrock]: bedrock,
    [BlockType.CampFloor]: campFloor,
    [BlockType.WoodSupport]: woodSupport,
    [BlockType.Ladder]: ladder,
    [BlockType.LegendaryGem]: legendaryGem,
  };

  return {
    blocks,
    dispose: () => {
      const seen = new Set<THREE.Texture>();
      Object.values(blocks).forEach((t) => {
        if (!seen.has(t)) {
          seen.add(t);
          t.dispose();
        }
      });
    },
  };
}
