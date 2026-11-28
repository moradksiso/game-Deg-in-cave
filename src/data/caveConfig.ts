import { BlockInfo, BlockType, ToolDef, ToolKind, UpgradeCategory, UpgradeTier } from '../types/cave';

export const GRID_X = 23;
export const GRID_Y = 34;
export const GRID_Z = 23;
export const BLOCK_SIZE = 1.6; // Each voxel is 1.6m cube for spacious first-person cave feel

export const CAMP_Y = 29;
export const SANCTUARY_Y = 3;
export const MACHINE_REACH = 4.2;

const b = (
  id: BlockType,
  nameAr: string,
  hardness: number,
  minTier: number,
  value: number,
  colorHex: number,
  isSolid = true,
  isClimbable = false
): BlockInfo => ({ id, nameAr, hardness, minTier, value, colorHex, isSolid, isClimbable });

export const BLOCK_CATALOG: Record<BlockType, BlockInfo> = {
  [BlockType.Air]: b(BlockType.Air, 'هواء', 0, 1, 0, 0x000000, false),
  [BlockType.Dirt]: b(BlockType.Dirt, 'تراب وطين', 2, 1, 0, 0x7c5338),
  [BlockType.Limestone]: b(BlockType.Limestone, 'صخر جيري', 4, 1, 0, 0x8b8579),
  [BlockType.Basalt]: b(BlockType.Basalt, 'بازلت صلب', 8, 2, 0, 0x3b3e47),
  [BlockType.Obsidian]: b(BlockType.Obsidian, 'سبج بركاني', 20, 4, 0, 0x2a1838),
  [BlockType.CopperOre]: b(BlockType.CopperOre, 'عرق نحاس', 4, 1, 15, 0xd97742),
  [BlockType.GoldOre]: b(BlockType.GoldOre, 'عرق ذهب', 5, 1, 35, 0xf59e0b),
  [BlockType.EmeraldOre]: b(BlockType.EmeraldOre, 'زمرد الكهف', 7, 2, 75, 0x10b981),
  [BlockType.RubyOre]: b(BlockType.RubyOre, 'ياقوت الأعماق', 10, 3, 140, 0xf43f5e),
  [BlockType.AmethystOre]: b(BlockType.AmethystOre, 'جمشت بنفسجي', 13, 3, 210, 0xa855f7),
  [BlockType.SapphireOre]: b(BlockType.SapphireOre, 'صفير أزرق', 18, 4, 320, 0x3b82f6),
  [BlockType.DiamondOre]: b(BlockType.DiamondOre, 'ألماس نقي', 26, 5, 520, 0xe0f2fe),
  [BlockType.CrystalWall]: b(BlockType.CrystalWall, 'جدار الكريستال الحارس', 14, 3, 0, 0x22d3ee),
  [BlockType.VoidCrystal]: b(BlockType.VoidCrystal, 'كريستال الفراغ', 30, 5, 0, 0x9333ea),
  [BlockType.Bedrock]: b(BlockType.Bedrock, 'صخر أبدي', 9999, 99, 0, 0x18181b),
  [BlockType.CampFloor]: b(BlockType.CampFloor, 'أرضية المعسكر', 9999, 99, 0, 0x57534e),
  [BlockType.WoodSupport]: b(BlockType.WoodSupport, 'دعامة خشبية', 9999, 99, 0, 0x78350f),
  [BlockType.Ladder]: b(BlockType.Ladder, 'سلم خشبي', 1, 1, 0, 0xb45309, false, true),
  [BlockType.LegendaryGem]: b(BlockType.LegendaryGem, 'الجوهرة الأسطورية', 12, 3, 0, 0x38bdf8),
  [BlockType.Machine]: b(BlockType.Machine, 'آلة', 9999, 99, 0, 0x475569),
  [BlockType.Lava]: b(BlockType.Lava, 'حمم بركانية', 9999, 99, 0, 0xf97316, false),
  [BlockType.Coffin]: b(BlockType.Coffin, 'تابوت قديم', 6, 1, 0, 0x7c2d12),
};

export const ORE_TYPES: BlockType[] = [
  BlockType.CopperOre,
  BlockType.GoldOre,
  BlockType.EmeraldOre,
  BlockType.RubyOre,
  BlockType.AmethystOre,
  BlockType.SapphireOre,
  BlockType.DiamondOre,
];

export const isOre = (bt: BlockType): boolean => ORE_TYPES.includes(bt);

/* ------------------------------------------------------------------ */
/*  Upgrades (bought only at the Upgrade Machine)                      */
/* ------------------------------------------------------------------ */

export const UPGRADE_TRACKS: Record<UpgradeCategory, { titleAr: string; tiers: UpgradeTier[] }> = {
  pickaxe: {
    titleAr: 'الفأس',
    tiers: [
      { tier: 1, nameAr: 'فأس حديدي بدائي', descAr: 'يحفر التراب والصخر الجيري والنحاس والذهب', cost: 0, statValue: 1 },
      { tier: 2, nameAr: 'فأس الفولاذ المقوى', descAr: 'يكسر البازلت ويستخرج الزمرد (قوة ×2.2)', cost: 110, statValue: 2.2 },
      { tier: 3, nameAr: 'فأس الكوبالت', descAr: 'يخترق جدار الكريستال ويستخرج الياقوت والجمشت (قوة ×3.5)', cost: 320, statValue: 3.5 },
      { tier: 4, nameAr: 'فأس الماس', descAr: 'يحطم السبج البركاني ويستخرج الصفير (قوة ×5.5)', cost: 700, statValue: 5.5 },
      { tier: 5, nameAr: 'فأس البلازما', descAr: 'يشق كريستال الفراغ ويستخرج الألماس (قوة ×8.5)', cost: 1400, statValue: 8.5 },
      { tier: 6, nameAr: 'فأس الأعماق الأسطوري', descAr: 'أقصى قوة حفر في الجبل (قوة ×13)', cost: 2600, statValue: 13 },
    ],
  },
  gloves: {
    titleAr: 'قفازات الحفر',
    tiers: [
      { tier: 1, nameAr: 'قفازات قماشية', descAr: 'سرعة ضربات عادية', cost: 0, statValue: 0.27 },
      { tier: 2, nameAr: 'قفازات جلدية', descAr: 'ضربات أسرع بنسبة 20%', cost: 140, statValue: 0.22 },
      { tier: 3, nameAr: 'قفازات معدنية', descAr: 'ضربات أسرع بنسبة 40%', cost: 420, statValue: 0.18 },
      { tier: 4, nameAr: 'قفازات هيدروليكية', descAr: 'ضربات خاطفة بسرعة مضاعفة', cost: 1100, statValue: 0.13 },
    ],
  },
  backpack: {
    titleAr: 'الحقيبة',
    tiers: [
      { tier: 1, nameAr: 'حقيبة قماشية (8)', descAr: 'تحمل حتى 8 خامات', cost: 0, statValue: 8 },
      { tier: 2, nameAr: 'حقيبة مستكشف (16)', descAr: 'تحمل حتى 16 خاماً', cost: 90, statValue: 16 },
      { tier: 3, nameAr: 'حقيبة منجم معززة (28)', descAr: 'تحمل حتى 28 خاماً', cost: 260, statValue: 28 },
      { tier: 4, nameAr: 'مخزن متنقل (45)', descAr: 'تحمل حتى 45 خاماً', cost: 600, statValue: 45 },
      { tier: 5, nameAr: 'حقيبة الأبعاد (70)', descAr: 'تحمل حتى 70 خاماً في رحلة واحدة', cost: 1300, statValue: 70 },
    ],
  },
  lantern: {
    titleAr: 'المصباح',
    tiers: [
      { tier: 1, nameAr: 'مصباح يدوي خافت', descAr: 'مدى إضاءة أساسي', cost: 0, statValue: 18 },
      { tier: 2, nameAr: 'فانوس كاشف قوي', descAr: 'إضاءة أوسع تكشف العروق', cost: 80, statValue: 28 },
      { tier: 3, nameAr: 'كشاف هالوجين', descAr: 'يضيء القاعات العميقة بوضوح', cost: 240, statValue: 40 },
      { tier: 4, nameAr: 'كشاف الشمس المصغرة', descAr: 'نور ساطع يبدد ظلام الأعماق', cost: 650, statValue: 55 },
    ],
  },
  boots: {
    titleAr: 'الأحذية',
    tiers: [
      { tier: 1, nameAr: 'أحذية تسلق عادية', descAr: 'سرعة وقفز أساسيان', cost: 0, statValue: 1.0 },
      { tier: 2, nameAr: 'أحذية استكشاف مرنة', descAr: '+20% سرعة وقفز أعلى', cost: 100, statValue: 1.2 },
      { tier: 3, nameAr: 'أحذية النابض', descAr: '+40% سرعة وقفز عالٍ', cost: 300, statValue: 1.4 },
      { tier: 4, nameAr: 'أحذية الريح', descAr: '+60% سرعة وقفز خارق', cost: 750, statValue: 1.6 },
    ],
  },
  armor: {
    titleAr: 'الدرع',
    tiers: [
      { tier: 1, nameAr: 'سترة عمال المناجم', descAr: 'صحة 100', cost: 0, statValue: 100 },
      { tier: 2, nameAr: 'درع جلدي مبطّن', descAr: 'صحة 140 ومقاومة 15% للحمم والسقوط', cost: 160, statValue: 140 },
      { tier: 3, nameAr: 'درع حديدي', descAr: 'صحة 190 ومقاومة 30%', cost: 480, statValue: 190 },
      { tier: 4, nameAr: 'درع مقاوم للنار', descAr: 'صحة 260 ومقاومة 50%', cost: 1200, statValue: 260 },
    ],
  },
  scanner: {
    titleAr: 'ماسح الخامات (G)',
    tiers: [
      { tier: 1, nameAr: 'ماسح بدائي', descAr: 'يكشف الخامات حتى 7م عبر الجدران', cost: 0, statValue: 7 },
      { tier: 2, nameAr: 'ماسح صوتي', descAr: 'يكشف الخامات حتى 11م', cost: 150, statValue: 11 },
      { tier: 3, nameAr: 'ماسح مغناطيسي', descAr: 'يكشف الخامات حتى 16م', cost: 420, statValue: 16 },
      { tier: 4, nameAr: 'ماسح كمي', descAr: 'يكشف الخامات حتى 24م', cost: 950, statValue: 24 },
    ],
  },
  license: {
    titleAr: 'رخصة التاجر',
    tiers: [
      { tier: 1, nameAr: 'بدون رخصة', descAr: 'سعر البيع الأساسي', cost: 0, statValue: 1.0 },
      { tier: 2, nameAr: 'رخصة برونزية', descAr: '+15% على سعر بيع الخامات', cost: 200, statValue: 1.15 },
      { tier: 3, nameAr: 'رخصة فضية', descAr: '+30% على سعر بيع الخامات', cost: 550, statValue: 1.3 },
      { tier: 4, nameAr: 'رخصة ذهبية', descAr: '+50% على سعر بيع الخامات', cost: 1300, statValue: 1.5 },
    ],
  },
};

export const UPGRADE_ORDER: UpgradeCategory[] = [
  'pickaxe',
  'gloves',
  'backpack',
  'lantern',
  'boots',
  'armor',
  'scanner',
  'license',
];

export const getTierDef = (cat: UpgradeCategory, tier: number): UpgradeTier =>
  UPGRADE_TRACKS[cat].tiers.find((t) => t.tier === tier) ?? UPGRADE_TRACKS[cat].tiers[0];

/* ------------------------------------------------------------------ */
/*  Tools (bought only at the Tools Machine)                           */
/* ------------------------------------------------------------------ */

export const TOOL_DEFS: Record<ToolKind, ToolDef> = {
  torch: { kind: 'torch', nameAr: 'مشاعل', descAr: 'تضيء الأنفاق المظلمة (حزمة من 5)', key: 'F', packSize: 5, cost: 12, max: 40 },
  ladder: { kind: 'ladder', nameAr: 'سلالم', descAr: 'للتسلق والعودة من الحفر (حزمة من 5)', key: 'R', packSize: 5, cost: 15, max: 40 },
  dynamite: { kind: 'dynamite', nameAr: 'ديناميت', descAr: 'يفجر منطقة 3×3×3 ويجمع الخامات', key: 'X', packSize: 1, cost: 45, max: 10 },
  potion: { kind: 'potion', nameAr: 'جرعة علاج', descAr: 'تستعيد 60 نقطة صحة فوراً', key: 'C', packSize: 1, cost: 35, max: 6 },
  recall: { kind: 'recall', nameAr: 'حجر العودة', descAr: 'ينقلك فوراً إلى المعسكر', key: 'B', packSize: 1, cost: 25, max: 8 },
};

export const TOOL_ORDER: ToolKind[] = ['torch', 'ladder', 'dynamite', 'potion', 'recall'];

export const STARTING_TOOLS: Record<ToolKind, number> = {
  torch: 12,
  ladder: 10,
  dynamite: 1,
  potion: 1,
  recall: 3,
};

export const STARTING_GOLD = 40;

/* ------------------------------------------------------------------ */
/*  Levels                                                             */
/* ------------------------------------------------------------------ */

export interface OreRule {
  block: BlockType;
  minY: number;
  maxY: number;
  chance: number;
}

export interface LevelDef {
  level: number;
  nameAr: string;
  descAr: string;
  strata: Array<{ above: number; block: BlockType }>;
  ores: OreRule[];
  pockets: number;
  lavaPools: number;
  shell: BlockType;
  gemReward: number;
  fogColor: number;
  fogDensity: number;
  hemiSky: number;
  hemiGround: number;
}

export const LEVELS: LevelDef[] = [
  {
    level: 1,
    nameAr: 'كهف المدخل الطيني',
    descAr: 'طبقات من التراب والصخر الجيري تخفي عروق النحاس والذهب',
    strata: [
      { above: 21, block: BlockType.Dirt },
      { above: 11, block: BlockType.Limestone },
      { above: -99, block: BlockType.Basalt },
    ],
    ores: [
      { block: BlockType.CopperOre, minY: 12, maxY: 28, chance: 0.05 },
      { block: BlockType.GoldOre, minY: 6, maxY: 26, chance: 0.045 },
      { block: BlockType.EmeraldOre, minY: 2, maxY: 18, chance: 0.035 },
      { block: BlockType.RubyOre, minY: 2, maxY: 11, chance: 0.03 },
    ],
    pockets: 4,
    lavaPools: 0,
    shell: BlockType.CrystalWall,
    gemReward: 800,
    fogColor: 0x07090e,
    fogDensity: 0.036,
    hemiSky: 0x4b6a88,
    hemiGround: 0x1a1410,
  },
  {
    level: 2,
    nameAr: 'أنفاق الجير الهامسة',
    descAr: 'كهوف أوسع وأول برك الحمم تظهر في القاع',
    strata: [
      { above: 24, block: BlockType.Dirt },
      { above: 14, block: BlockType.Limestone },
      { above: -99, block: BlockType.Basalt },
    ],
    ores: [
      { block: BlockType.CopperOre, minY: 14, maxY: 28, chance: 0.04 },
      { block: BlockType.GoldOre, minY: 8, maxY: 28, chance: 0.045 },
      { block: BlockType.EmeraldOre, minY: 4, maxY: 22, chance: 0.04 },
      { block: BlockType.RubyOre, minY: 2, maxY: 14, chance: 0.035 },
      { block: BlockType.AmethystOre, minY: 2, maxY: 10, chance: 0.022 },
    ],
    pockets: 5,
    lavaPools: 2,
    shell: BlockType.CrystalWall,
    gemReward: 1200,
    fogColor: 0x080a10,
    fogDensity: 0.038,
    hemiSky: 0x4a5f80,
    hemiGround: 0x1c1410,
  },
  {
    level: 3,
    nameAr: 'أعماق البازلت المظلمة',
    descAr: 'صخور بازلتية كثيفة وطبقة سبج في القاع تحمي الجوهرة',
    strata: [
      { above: 25, block: BlockType.Limestone },
      { above: 11, block: BlockType.Basalt },
      { above: -99, block: BlockType.Obsidian },
    ],
    ores: [
      { block: BlockType.GoldOre, minY: 14, maxY: 28, chance: 0.04 },
      { block: BlockType.EmeraldOre, minY: 8, maxY: 26, chance: 0.04 },
      { block: BlockType.RubyOre, minY: 4, maxY: 20, chance: 0.04 },
      { block: BlockType.AmethystOre, minY: 2, maxY: 16, chance: 0.03 },
      { block: BlockType.SapphireOre, minY: 2, maxY: 10, chance: 0.022 },
    ],
    pockets: 6,
    lavaPools: 4,
    shell: BlockType.Obsidian,
    gemReward: 1800,
    fogColor: 0x0a0a12,
    fogDensity: 0.04,
    hemiSky: 0x4b4f78,
    hemiGround: 0x22140c,
  },
  {
    level: 4,
    nameAr: 'قاعات السبج الملتهبة',
    descAr: 'أنهار من الحمم وكريستال الفراغ الغامض يحرس الجوهرة',
    strata: [
      { above: 24, block: BlockType.Basalt },
      { above: -99, block: BlockType.Obsidian },
    ],
    ores: [
      { block: BlockType.EmeraldOre, minY: 16, maxY: 28, chance: 0.035 },
      { block: BlockType.RubyOre, minY: 10, maxY: 28, chance: 0.04 },
      { block: BlockType.AmethystOre, minY: 4, maxY: 22, chance: 0.04 },
      { block: BlockType.SapphireOre, minY: 2, maxY: 16, chance: 0.035 },
      { block: BlockType.DiamondOre, minY: 2, maxY: 10, chance: 0.018 },
    ],
    pockets: 7,
    lavaPools: 6,
    shell: BlockType.VoidCrystal,
    gemReward: 2600,
    fogColor: 0x120808,
    fogDensity: 0.04,
    hemiSky: 0x6b4a5a,
    hemiGround: 0x2c120a,
  },
  {
    level: 5,
    nameAr: 'قلب الجبل الأسطوري',
    descAr: 'المرحلة الأخيرة: أخطر الحمم وأثمن الخامات وأقوى الحراسة',
    strata: [
      { above: 26, block: BlockType.Basalt },
      { above: -99, block: BlockType.Obsidian },
    ],
    ores: [
      { block: BlockType.RubyOre, minY: 14, maxY: 28, chance: 0.04 },
      { block: BlockType.AmethystOre, minY: 8, maxY: 28, chance: 0.04 },
      { block: BlockType.SapphireOre, minY: 2, maxY: 22, chance: 0.04 },
      { block: BlockType.DiamondOre, minY: 2, maxY: 14, chance: 0.032 },
    ],
    pockets: 8,
    lavaPools: 9,
    shell: BlockType.VoidCrystal,
    gemReward: 5000,
    fogColor: 0x0d0614,
    fogDensity: 0.042,
    hemiSky: 0x5a3f80,
    hemiGround: 0x2a0f18,
  },
];

export const MAX_LEVEL = LEVELS.length;
export const getLevelDef = (level: number): LevelDef =>
  LEVELS[Math.max(0, Math.min(LEVELS.length - 1, level - 1))];
