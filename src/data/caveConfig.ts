import { BlockInfo, BlockType, UpgradeTier } from '../types/cave';

export const GRID_X = 23;
export const GRID_Y = 34;
export const GRID_Z = 23;
export const BLOCK_SIZE = 1.6; // Each voxel is 1.6m cube for spacious first-person cave feel

export const CAMP_Y = 29;
export const SANCTUARY_Y = 3;

export const BLOCK_CATALOG: Record<BlockType, BlockInfo> = {
  [BlockType.Air]: {
    id: BlockType.Air,
    nameAr: 'هواء',
    hardness: 0,
    minTier: 1,
    value: 0,
    isSolid: false,
    colorHex: 0x000000,
  },
  [BlockType.Dirt]: {
    id: BlockType.Dirt,
    nameAr: 'تراب وطين',
    hardness: 2,
    minTier: 1,
    value: 0,
    isSolid: true,
    colorHex: 0x7c5338,
  },
  [BlockType.Limestone]: {
    id: BlockType.Limestone,
    nameAr: 'صخر جيري',
    hardness: 4,
    minTier: 1,
    value: 0,
    isSolid: true,
    colorHex: 0x8b8579,
  },
  [BlockType.Basalt]: {
    id: BlockType.Basalt,
    nameAr: 'بازلت صلب',
    hardness: 8,
    minTier: 2,
    value: 0,
    isSolid: true,
    colorHex: 0x3b3e47,
  },
  [BlockType.GoldOre]: {
    id: BlockType.GoldOre,
    nameAr: 'عرق ذهب',
    hardness: 5,
    minTier: 1,
    value: 35,
    isSolid: true,
    colorHex: 0xf59e0b,
  },
  [BlockType.EmeraldOre]: {
    id: BlockType.EmeraldOre,
    nameAr: 'زمرد الكهف',
    hardness: 7,
    minTier: 2,
    value: 75,
    isSolid: true,
    colorHex: 0x10b981,
  },
  [BlockType.RubyOre]: {
    id: BlockType.RubyOre,
    nameAr: 'ياقوت الأعماق',
    hardness: 10,
    minTier: 3,
    value: 140,
    isSolid: true,
    colorHex: 0xf43f5e,
  },
  [BlockType.CrystalWall]: {
    id: BlockType.CrystalWall,
    nameAr: 'جدار الكريستال الحارس',
    hardness: 14,
    minTier: 3,
    value: 0,
    isSolid: true,
    colorHex: 0x22d3ee,
  },
  [BlockType.Bedrock]: {
    id: BlockType.Bedrock,
    nameAr: 'صخر أبدي',
    hardness: 9999,
    minTier: 99,
    value: 0,
    isSolid: true,
    colorHex: 0x18181b,
  },
  [BlockType.CampFloor]: {
    id: BlockType.CampFloor,
    nameAr: 'أرضية المعسكر',
    hardness: 9999,
    minTier: 99,
    value: 0,
    isSolid: true,
    colorHex: 0x57534e,
  },
  [BlockType.WoodSupport]: {
    id: BlockType.WoodSupport,
    nameAr: 'دعامة خشبية',
    hardness: 9999,
    minTier: 99,
    value: 0,
    isSolid: true,
    colorHex: 0x78350f,
  },
  [BlockType.Ladder]: {
    id: BlockType.Ladder,
    nameAr: 'سلم خشبي',
    hardness: 1,
    minTier: 1,
    value: 0,
    isSolid: false,
    isClimbable: true,
    colorHex: 0xb45309,
  },
  [BlockType.LegendaryGem]: {
    id: BlockType.LegendaryGem,
    nameAr: 'الجوهرة الأسطورية',
    hardness: 12,
    minTier: 3,
    value: 5000,
    isSolid: true,
    colorHex: 0x38bdf8,
  },
};

export const PICKAXE_TIERS: UpgradeTier[] = [
  { tier: 1, nameAr: 'فأس حديدي بدائي', descAr: 'يحفر التراب والصخر الجيري والذهب', cost: 0, statValue: 1 },
  { tier: 2, nameAr: 'فأس الفولاذ المقوى', descAr: 'يكسر البازلت الصلب ويستخرج الزمرد (قوة ×2.2)', cost: 110, statValue: 2.2 },
  { tier: 3, nameAr: 'فأس الماس الأسطوري', descAr: 'يخترق جدار الكريستال ويستخرج الياقوت والجوهرة الأسطورية (قوة ×4)', cost: 320, statValue: 4.0 },
  { tier: 4, nameAr: 'فأس الأعماق المضيء', descAr: 'أقصى سرعة حفر وتنقيب في أعماق الجبل (قوة ×7)', cost: 720, statValue: 7.0 },
];

export const BACKPACK_TIERS: UpgradeTier[] = [
  { tier: 1, nameAr: 'حقيبة قماشية (8)', descAr: 'تحمل حتى 8 خامات قبل العودة للمعسكر', cost: 0, statValue: 8 },
  { tier: 2, nameAr: 'حقيبة مستكشف (16)', descAr: 'تحمل حتى 16 خاماً', cost: 90, statValue: 16 },
  { tier: 3, nameAr: 'حقيبة منجم معززة (28)', descAr: 'تحمل حتى 28 خاماً', cost: 240, statValue: 28 },
  { tier: 4, nameAr: 'مخزن متنقل فاخر (48)', descAr: 'تحمل حتى 48 خاماً في رحلة واحدة', cost: 520, statValue: 48 },
];

export const LANTERN_TIERS: UpgradeTier[] = [
  { tier: 1, nameAr: 'مصباح يدوي خافت', descAr: 'مدى إضاءة أساسي داخل الأنفاق', cost: 0, statValue: 18 },
  { tier: 2, nameAr: 'فانوس كاشف قوي', descAr: 'إضاءة أوسع تكشف العروق الثمينة', cost: 80, statValue: 28 },
  { tier: 3, nameAr: 'كشاف هالوجين ساطع', descAr: 'يضيء القاعات العميقة بوضوح تام', cost: 220, statValue: 42 },
];

export const BOOTS_TIERS: UpgradeTier[] = [
  { tier: 1, nameAr: 'أحذية تسلق عادية', descAr: 'سرعة حركة وقفز أساسية', cost: 0, statValue: 1.0 },
  { tier: 2, nameAr: 'أحذية استكشاف مرنة', descAr: '+25% سرعة حركة وقفز أعلى لتخطي الحفر', cost: 100, statValue: 1.25 },
  { tier: 3, nameAr: 'أحذية النابض الجبلية', descAr: '+45% سرعة وقفز عالٍ جداً', cost: 280, statValue: 1.45 },
];
