import { CAMP_Y, GRID_X, GRID_Y, GRID_Z, SANCTUARY_Y } from '../data/caveConfig';
import { BlockType } from '../types/cave';

export interface GeneratedCaveData {
  grid: Uint8Array;
  spawnGrid: { x: number; y: number; z: number };
  campPosGrid: { x: number; y: number; z: number };
  gemGrid: { x: number; y: number; z: number };
  naturalCaves: Array<{ x: number; y: number; z: number }>;
}

export function gridIndex(x: number, y: number, z: number): number {
  return x + z * GRID_X + y * GRID_X * GRID_Z;
}

export function inBounds(x: number, y: number, z: number): boolean {
  return x >= 0 && x < GRID_X && y >= 0 && y < GRID_Y && z >= 0 && z < GRID_Z;
}

export function generateCaveWorld(): GeneratedCaveData {
  const grid = new Uint8Array(GRID_X * GRID_Y * GRID_Z);
  const cx = Math.floor(GRID_X / 2);
  const cz = Math.floor(GRID_Z / 2);

  // 1. Fill base strata by depth
  for (let y = 0; y < GRID_Y; y++) {
    for (let z = 0; z < GRID_Z; z++) {
      for (let x = 0; x < GRID_X; x++) {
        // Outer mountain walls & floor = Bedrock
        if (
          y === 0 ||
          x === 0 ||
          x === GRID_X - 1 ||
          z === 0 ||
          z === GRID_Z - 1
        ) {
          grid[gridIndex(x, y, z)] = BlockType.Bedrock;
          continue;
        }

        if (y >= CAMP_Y) {
          grid[gridIndex(x, y, z)] = BlockType.Air;
          continue;
        }

        // Depth strata with subtle organic waviness
        const wave = Math.sin(x * 0.45) * 1.4 + Math.cos(z * 0.45) * 1.4;
        const effY = y + wave;

        if (effY >= 21) {
          grid[gridIndex(x, y, z)] = BlockType.Dirt;
        } else if (effY >= 11) {
          grid[gridIndex(x, y, z)] = BlockType.Limestone;
        } else {
          grid[gridIndex(x, y, z)] = BlockType.Basalt;
        }
      }
    }
  }

  // 2. Build Base Camp Platform & Cave Entrance Shaft (Y = CAMP_Y..GRID_Y-1)
  for (let z = cx - 4; z <= cz + 4; z++) {
    for (let x = cx - 4; x <= cx + 4; x++) {
      if (inBounds(x, CAMP_Y - 1, z)) {
        grid[gridIndex(x, CAMP_Y - 1, z)] = BlockType.CampFloor;
      }
    }
  }
  // Wooden archway supports around camp
  [
    [cx - 3, cz - 3],
    [cx + 3, cz - 3],
    [cx - 3, cz + 3],
    [cx + 3, cz + 3],
  ].forEach(([wx, wz]) => {
    for (let wy = CAMP_Y; wy <= CAMP_Y + 2; wy++) {
      grid[gridIndex(wx, wy, wz)] = BlockType.WoodSupport;
    }
  });

  // Starter Digging Pit in front of camp (so player immediately sees a dark cave tunnel sloping down!)
  for (let step = 0; step < 5; step++) {
    const px = cx;
    const py = CAMP_Y - 1 - step;
    const pz = cz - 2 - step;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = 0; dy <= 2; dy++) {
        if (inBounds(px + dx, py + dy, pz)) {
          grid[gridIndex(px + dx, py + dy, pz)] = BlockType.Air;
        }
      }
    }
  }

  // 3. Carve natural echoing 3D underground cave pockets so exploration feels genuinely cavernous
  const naturalCaves: Array<{ x: number; y: number; z: number }> = [];
  const pocketSeeds = [
    { x: cx - 3, y: 23, z: cz - 4, r: 2.8 },
    { x: cx + 4, y: 19, z: cz + 2, r: 3.1 },
    { x: cx - 4, y: 14, z: cz + 3, r: 3.2 },
    { x: cx + 3, y: 10, z: cz - 4, r: 2.9 },
  ];
  for (const p of pocketSeeds) {
    naturalCaves.push({ x: p.x, y: p.y, z: p.z });
    for (let dy = -3; dy <= 3; dy++) {
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          const dist = Math.hypot(dx, dy * 1.15, dz);
          if (dist <= p.r + Math.sin(dx + dz) * 0.45) {
            const gx = p.x + dx;
            const gy = p.y + dy;
            const gz = p.z + dz;
            if (inBounds(gx, gy, gz) && grid[gridIndex(gx, gy, gz)] !== BlockType.Bedrock && gy < CAMP_Y - 1) {
              grid[gridIndex(gx, gy, gz)] = BlockType.Air;
            }
          }
        }
      }
    }
  }

  // 4. Seed Ore Veins (Gold, Emerald, Ruby)
  for (let y = 2; y < CAMP_Y - 1; y++) {
    for (let z = 1; z < GRID_Z - 1; z++) {
      for (let x = 1; x < GRID_X - 1; x++) {
        const cur = grid[gridIndex(x, y, z)];
        if (cur === BlockType.Air || cur === BlockType.Bedrock || cur === BlockType.CampFloor) continue;
        const r = Math.random();
        if (y >= 17 && cur === BlockType.Dirt && r < 0.055) {
          grid[gridIndex(x, y, z)] = BlockType.GoldOre;
        } else if (y >= 10 && y <= 23 && cur === BlockType.Limestone) {
          if (r < 0.055) grid[gridIndex(x, y, z)] = BlockType.GoldOre;
          else if (r < 0.095) grid[gridIndex(x, y, z)] = BlockType.EmeraldOre;
        } else if (y < 14 && cur === BlockType.Basalt) {
          if (r < 0.045) grid[gridIndex(x, y, z)] = BlockType.EmeraldOre;
          else if (r < 0.09) grid[gridIndex(x, y, z)] = BlockType.RubyOre;
        }
      }
    }
  }

  // 5. Build the Legendary Crystal Sanctuary Vault deep underground
  // Offset slightly from center so the Gem Resonance Radar guides the explorer!
  const gemX = cx + (Math.random() > 0.5 ? 4 : -4);
  const gemZ = cz + (Math.random() > 0.5 ? 4 : -4);
  const gemY = SANCTUARY_Y;

  for (let dy = -1; dy <= 3; dy++) {
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        const gx = gemX + dx;
        const gy = gemY + dy;
        const gz = gemZ + dz;
        if (!inBounds(gx, gy, gz) || gy === 0) continue;

        const onShell =
          Math.abs(dx) === 3 || Math.abs(dz) === 3 || dy === 3;
        if (dy === -1) {
          grid[gridIndex(gx, gy, gz)] = BlockType.CrystalWall;
        } else if (onShell) {
          grid[gridIndex(gx, gy, gz)] = BlockType.CrystalWall;
        } else {
          grid[gridIndex(gx, gy, gz)] = BlockType.Air;
        }
      }
    }
  }

  // Ancient Crystal Pedestal & The Legendary Gem at center of Sanctuary!
  grid[gridIndex(gemX, gemY, gemZ)] = BlockType.CrystalWall;
  grid[gridIndex(gemX, gemY + 1, gemZ)] = BlockType.LegendaryGem;

  return {
    grid,
    spawnGrid: { x: cx, y: CAMP_Y, z: cz + 2 },
    campPosGrid: { x: cx, y: CAMP_Y, z: cz + 2 },
    gemGrid: { x: gemX, y: gemY + 1, z: gemZ },
    naturalCaves,
  };
}
