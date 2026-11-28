export type GameScreen = 'title' | 'playing' | 'paused' | 'victory';

export enum BlockType {
  Air = 0,
  Dirt = 1,
  Limestone = 2,
  Basalt = 3,
  GoldOre = 4,
  EmeraldOre = 5,
  RubyOre = 6,
  CrystalWall = 7,
  Bedrock = 8,
  CampFloor = 9,
  WoodSupport = 10,
  Ladder = 11,
  LegendaryGem = 12,
}

export interface BlockInfo {
  id: BlockType;
  nameAr: string;
  hardness: number; // HP before breaking
  minTier: number; // Pickaxe tier recommended (can still chip slowly if below, or blocked for Crystal)
  value: number; // Gold value if collectible ore
  isSolid: boolean;
  isClimbable?: boolean;
  colorHex: number;
}

export interface UpgradeTier {
  tier: number;
  nameAr: string;
  descAr: string;
  cost: number;
  statValue: number;
}

export interface InventoryItem {
  blockType: BlockType;
  nameAr: string;
  count: number;
  unitValue: number;
}

export interface TargetBlockInfo {
  gx: number;
  gy: number;
  gz: number;
  nx: number;
  ny: number;
  nz: number;
  blockType: BlockType;
  nameAr: string;
  damageRatio: number; // 0..1
  canMine: boolean;
  minTierNeeded: number;
}

export interface CaveHudSnapshot {
  screen: GameScreen;
  gold: number;
  depthMeters: number;
  maxDepthMeters: number;
  gemDistanceMeters: number;
  gemDirectionHintAr: string;
  gemFound: boolean;
  pickaxeTier: number;
  backpackTier: number;
  lanternTier: number;
  bootsTier: number;
  backpackCount: number;
  backpackCapacity: number;
  inventory: InventoryItem[];
  torchesLeft: number;
  laddersLeft: number;
  nearCamp: boolean;
  pointerLocked: boolean;
  target: TargetBlockInfo | null;
  blocksMined: number;
  elapsedSeconds: number;
  muted: boolean;
}

export interface CaveToast {
  id: number;
  text: string;
  tone: 'gold' | 'emerald' | 'crimson' | 'cyan';
}
