export type GameScreen = 'title' | 'playing' | 'paused' | 'victory' | 'story';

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
  Machine = 13,
  CopperOre = 14,
  AmethystOre = 15,
  SapphireOre = 16,
  DiamondOre = 17,
  Obsidian = 18,
  VoidCrystal = 19,
  Lava = 20,
  Coffin = 21,
}

export type MachineKind = 'sell' | 'upgrade' | 'tools';

export type UpgradeCategory =
  | 'pickaxe'
  | 'backpack'
  | 'lantern'
  | 'boots'
  | 'armor'
  | 'gloves'
  | 'scanner'
  | 'license';

export type ToolKind = 'torch' | 'ladder' | 'dynamite' | 'potion' | 'recall';

export interface BlockInfo {
  id: BlockType;
  nameAr: string;
  hardness: number; // HP before breaking
  minTier: number; // Pickaxe tier required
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

export interface ToolDef {
  kind: ToolKind;
  nameAr: string;
  descAr: string;
  key: string;
  packSize: number;
  cost: number;
  max: number;
}

export interface InventoryItem {
  blockType: BlockType;
  nameAr: string;
  count: number;
  unitValue: number;
  colorHex: number;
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
  machine: MachineKind | null;
}

export interface CaveHudSnapshot {
  screen: GameScreen;
  level: number;
  maxLevel: number;
  levelNameAr: string;
  gold: number;
  depthMeters: number;
  maxDepthMeters: number;
  gemDistanceMeters: number;
  gemDirectionHintAr: string;
  gemFound: boolean;
  tiers: Record<UpgradeCategory, number>;
  backpackCount: number;
  backpackCapacity: number;
  inventory: InventoryItem[];
  tools: Record<ToolKind, number>;
  health: number;
  maxHealth: number;
  hurtFlash: number;
  inLava: boolean;
  scannerCooldown: number;
  scannerCooldownMax: number;
  sellMultiplier: number;
  nearCamp: boolean;
  pointerLocked: boolean;
  target: TargetBlockInfo | null;
  blocksMined: number;
  elapsedSeconds: number;
  totalEarned: number;
  muted: boolean;
  hasSave: boolean;
  storyFound: number[];
  coffinFoundThisLevel: boolean;
  coffinDistanceMeters: number; // -1 when too far to sense
  activeStoryChapter: number | null;
}

export interface CaveToast {
  id: number;
  text: string;
  tone: 'gold' | 'emerald' | 'crimson' | 'cyan';
}
