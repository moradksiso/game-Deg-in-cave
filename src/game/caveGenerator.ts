import { CAMP_Y, GRID_X, GRID_Y, GRID_Z, LevelDef, SANCTUARY_Y } from '../data/caveConfig';
import { BlockType, MachineKind } from '../types/cave';

export interface MachinePlacement {
  kind: MachineKind;
  x: number;
  y: number;
  z: number;
  /** Yaw (radians) so the machine's front panel faces the camp centre */
  facing: number;
}

export interface GeneratedCaveData {
  grid: Uint8Array;
  naturalAir: Uint8Array;
  spawnGrid: { x: number; y: number; z: number };
  campPosGrid: { x: number; y: number; z: number };
  gemGrid: { x: number; y: number; z: number };
  machines: MachinePlacement[];
  lavaCells: Array<{ x: number; y: number; z: number }>;
  coffinGrid: { x: number; y: number; z: number };
}

export function gridIndex(x: number, y: number, z: number): number {
  return x + z * GRID_X + y * GRID_X * GRID_Z;
}

export function inBounds(x: number, y: number, z: number): boolean {
  return x >= 0 && x < GRID_X && y >= 0 && y < GRID_Y && z >= 0 && z < GRID_Z;
}

const HOST_STONES = new Set<number>([
  BlockType.Dirt,
  BlockType.Limestone,
  BlockType.Basalt,
  BlockType.Obsidian,
]);

const randInt = (min: number, max: number) => Math.floor(min + Math.random() * (max - min + 1));

export function generateCaveWorld(level: LevelDef): GeneratedCaveData {
  const grid = new Uint8Array(GRID_X * GRID_Y * GRID_Z);
  const naturalAir = new Uint8Array(GRID_X * GRID_Y * GRID_Z);
  const cx = Math.floor(GRID_X / 2);
  const cz = Math.floor(GRID_Z / 2);
  const phaseX = Math.random() * Math.PI * 2;
  const phaseZ = Math.random() * Math.PI * 2;

  const stoneFor = (effY: number): BlockType => {
    for (const s of level.strata) {
      if (effY >= s.above) return s.block;
    }
    return level.strata[level.strata.length - 1].block;
  };

  // 1. Base strata by depth (with organic waviness)
  for (let y = 0; y < GRID_Y; y++) {
    for (let z = 0; z < GRID_Z; z++) {
      for (let x = 0; x < GRID_X; x++) {
        const i = gridIndex(x, y, z);
        if (y === 0 || x === 0 || x === GRID_X - 1 || z === 0 || z === GRID_Z - 1) {
          grid[i] = BlockType.Bedrock;
          continue;
        }
        if (y >= CAMP_Y) {
          grid[i] = BlockType.Air;
          continue;
        }
        const wave =
          Math.sin(x * 0.45 + phaseX) * 1.4 +
          Math.cos(z * 0.45 + phaseZ) * 1.4 +
          Math.sin((x + z) * 0.21) * 0.8;
        grid[i] = stoneFor(y + wave);
      }
    }
  }

  // 2. Base camp floor
  for (let z = cz - 4; z <= cz + 4; z++) {
    for (let x = cx - 4; x <= cx + 4; x++) {
      if (inBounds(x, CAMP_Y - 1, z)) grid[gridIndex(x, CAMP_Y - 1, z)] = BlockType.CampFloor;
    }
  }
  // Wooden supports
  [
    [cx - 3, cz - 3],
    [cx + 3, cz - 3],
    [cx - 3, cz + 3],
    [cx + 3, cz + 3],
  ].forEach(([wx, wz]) => {
    for (let wy = CAMP_Y; wy <= CAMP_Y + 2; wy++) grid[gridIndex(wx, wy, wz)] = BlockType.WoodSupport;
  });

  // 3. Machines (solid, invisible grid cells – their visuals are built by the engine)
  const machines: MachinePlacement[] = [
    { kind: 'sell', x: cx - 3, y: CAMP_Y, z: cz, facing: Math.PI / 2 },
    { kind: 'upgrade', x: cx + 3, y: CAMP_Y, z: cz, facing: -Math.PI / 2 },
    { kind: 'tools', x: cx, y: CAMP_Y, z: cz + 4, facing: Math.PI },
  ];
  for (const m of machines) {
    grid[gridIndex(m.x, m.y, m.z)] = BlockType.Machine;
    grid[gridIndex(m.x, m.y + 1, m.z)] = BlockType.Machine;
  }

  // 4. Starter digging ramp in front of camp
  const protectedCells = new Set<number>();
  for (let step = 0; step < 5; step++) {
    const px = cx;
    const py = CAMP_Y - 1 - step;
    const pz = cz - 2 - step;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = 0; dy <= 2; dy++) {
        if (inBounds(px + dx, py + dy, pz)) {
          grid[gridIndex(px + dx, py + dy, pz)] = BlockType.Air;
          protectedCells.add(gridIndex(px + dx, py + dy, pz));
        }
      }
    }
  }

  // 5. Gem sanctuary location (decided early so caves & lava avoid it)
  const gemX = cx + (Math.random() > 0.5 ? 5 : -5) + randInt(-1, 1);
  const gemZ = cz + (Math.random() > 0.5 ? 5 : -5) + randInt(-1, 1);
  const gemY = SANCTUARY_Y;
  const nearGem = (x: number, y: number, z: number, pad: number) =>
    Math.abs(x - gemX) <= 3 + pad && Math.abs(z - gemZ) <= 3 + pad && y <= gemY + 3 + pad;

  const carve = (x: number, y: number, z: number) => {
    if (!inBounds(x, y, z) || y < 1 || y >= CAMP_Y - 1) return;
    if (x < 1 || x > GRID_X - 2 || z < 1 || z > GRID_Z - 2) return;
    if (nearGem(x, y, z, 1)) return;
    const i = gridIndex(x, y, z);
    if (grid[i] === BlockType.Bedrock || grid[i] === BlockType.CampFloor) return;
    grid[i] = BlockType.Air;
    naturalAir[i] = 1;
  };

  // 6. Natural cave pockets
  const pocketCentres: Array<{ x: number; y: number; z: number }> = [];
  let attempts = 0;
  while (pocketCentres.length < level.pockets && attempts < 200) {
    attempts++;
    const p = { x: randInt(4, GRID_X - 5), y: randInt(6, 24), z: randInt(4, GRID_Z - 5) };
    if (nearGem(p.x, p.y, p.z, 3)) continue;
    if (pocketCentres.some((q) => Math.hypot(q.x - p.x, (q.y - p.y) * 1.4, q.z - p.z) < 5)) continue;
    pocketCentres.push(p);
    const r = 2.4 + Math.random() * 1.2;
    for (let dy = -3; dy <= 3; dy++) {
      for (let dz = -4; dz <= 4; dz++) {
        for (let dx = -4; dx <= 4; dx++) {
          const dist = Math.hypot(dx, dy * 1.25, dz);
          if (dist <= r + Math.sin(dx * 1.3 + dz * 0.7) * 0.5) carve(p.x + dx, p.y + dy, p.z + dz);
        }
      }
    }
  }

  // 7. Worm tunnels linking pockets for exploration
  for (let i = 0; i < pocketCentres.length - 1; i++) {
    const a = pocketCentres[i];
    const bP = pocketCentres[i + 1];
    if (Math.random() < 0.35) continue;
    const steps = Math.ceil(Math.hypot(bP.x - a.x, bP.y - a.y, bP.z - a.z) * 1.6);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = Math.round(a.x + (bP.x - a.x) * t + Math.sin(t * 6 + i) * 1.2);
      const y = Math.round(a.y + (bP.y - a.y) * t);
      const z = Math.round(a.z + (bP.z - a.z) * t + Math.cos(t * 5 + i) * 1.2);
      carve(x, y, z);
      carve(x, y + 1, z);
    }
  }

  // 8. Ore veins (clustered: a hit also tries to grow into a neighbour)
  for (let y = 1; y < CAMP_Y - 1; y++) {
    for (let z = 1; z < GRID_Z - 1; z++) {
      for (let x = 1; x < GRID_X - 1; x++) {
        const i = gridIndex(x, y, z);
        if (!HOST_STONES.has(grid[i])) continue;
        let r = Math.random();
        for (const rule of level.ores) {
          if (y < rule.minY || y > rule.maxY) continue;
          if (r < rule.chance) {
            grid[i] = rule.block;
            if (Math.random() < 0.45) {
              const nx = x + randInt(-1, 1);
              const ny = y + randInt(-1, 1);
              const nz = z + randInt(-1, 1);
              if (inBounds(nx, ny, nz) && HOST_STONES.has(grid[gridIndex(nx, ny, nz)])) {
                grid[gridIndex(nx, ny, nz)] = rule.block;
              }
            }
            break;
          }
          r -= rule.chance;
        }
      }
    }
  }

  // 9. Lava pools (deeper levels)
  const lavaCells: Array<{ x: number; y: number; z: number }> = [];
  let pools = 0;
  attempts = 0;
  while (pools < level.lavaPools && attempts < 300) {
    attempts++;
    const px = randInt(3, GRID_X - 4);
    const pz = randInt(3, GRID_Z - 4);
    const py = randInt(3, 16);
    if (nearGem(px, py, pz, 2)) continue;
    if (Math.abs(px - cx) <= 2 && Math.abs(pz - (cz - 4)) <= 4 && py > 20) continue;
    pools++;
    const r = 1.2 + Math.random() * 1.3;
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        if (Math.hypot(dx, dz) > r) continue;
        const x = px + dx;
        const z = pz + dz;
        if (x < 1 || x > GRID_X - 2 || z < 1 || z > GRID_Z - 2) continue;
        const i = gridIndex(x, py, z);
        if (protectedCells.has(i) || grid[i] === BlockType.Bedrock) continue;
        grid[i] = BlockType.Lava;
        lavaCells.push({ x, y: py, z });
        // Air gap above so the glowing surface is visible
        for (let up = 1; up <= 2; up++) {
          const ui = gridIndex(x, py + up, z);
          if (py + up < CAMP_Y - 2 && grid[ui] !== BlockType.Bedrock) {
            grid[ui] = BlockType.Air;
            naturalAir[ui] = 1;
          }
        }
        // Solid basin underneath
        const bi = gridIndex(x, py - 1, z);
        if (grid[bi] === BlockType.Air) grid[bi] = BlockType.Basalt;
      }
    }
  }

  // 10. The Legendary Gem sanctuary vault
  for (let dy = -1; dy <= 3; dy++) {
    for (let dz = -3; dz <= 3; dz++) {
      for (let dx = -3; dx <= 3; dx++) {
        const gx = gemX + dx;
        const gy = gemY + dy;
        const gz = gemZ + dz;
        if (!inBounds(gx, gy, gz) || gy === 0) continue;
        if (gx <= 0 || gx >= GRID_X - 1 || gz <= 0 || gz >= GRID_Z - 1) continue;
        const onShell = Math.abs(dx) === 3 || Math.abs(dz) === 3 || dy === 3 || dy === -1;
        grid[gridIndex(gx, gy, gz)] = onShell ? level.shell : BlockType.Air;
      }
    }
  }
  // 11. Hidden crypt with the side-story coffin (buried, away from camp & gem)
  let coffin = { x: cx + 6, y: 14, z: cz - 6 };
  for (let k = 0; k < 200; k++) {
    const c = { x: randInt(3, GRID_X - 4), y: randInt(7, 21), z: randInt(3, GRID_Z - 4) };
    if (nearGem(c.x, c.y, c.z, 3)) continue;
    if (Math.abs(c.x - cx) <= 3 && Math.abs(c.z - cz) <= 7 && c.y > 18) continue;
    coffin = c;
    break;
  }
  for (let dy = 0; dy <= 1; dy++) {
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const i = gridIndex(coffin.x + dx, coffin.y + dy, coffin.z + dz);
        grid[i] = BlockType.Air;
        naturalAir[i] = 0;
      }
    }
  }
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const bi = gridIndex(coffin.x + dx, coffin.y - 1, coffin.z + dz);
      if (grid[bi] === BlockType.Air || grid[bi] === BlockType.Lava) grid[bi] = BlockType.Limestone;
    }
  }
  grid[gridIndex(coffin.x, coffin.y, coffin.z)] = BlockType.Coffin;

  // Pedestal + gem
  grid[gridIndex(gemX, gemY, gemZ)] = level.shell;
  grid[gridIndex(gemX, gemY + 1, gemZ)] = BlockType.LegendaryGem;

  return {
    grid,
    naturalAir,
    spawnGrid: { x: cx, y: CAMP_Y, z: cz + 2 },
    campPosGrid: { x: cx, y: CAMP_Y, z: cz + 2 },
    gemGrid: { x: gemX, y: gemY + 1, z: gemZ },
    machines,
    lavaCells,
    coffinGrid: coffin,
  };
}
