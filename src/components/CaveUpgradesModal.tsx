import React from 'react';
import { Coins, Compass, Flashlight, Footprints, Hammer, Package, Pickaxe, X } from 'lucide-react';
import {
  BACKPACK_TIERS,
  BOOTS_TIERS,
  LANTERN_TIERS,
  PICKAXE_TIERS,
} from '../data/caveConfig';
import { CaveHudSnapshot } from '../types/cave';

interface CaveUpgradesModalProps {
  hud: CaveHudSnapshot;
  onClose: () => void;
  onSellAll: () => void;
  onBuyUpgrade: (category: 'pickaxe' | 'backpack' | 'lantern' | 'boots') => void;
}

export const CaveUpgradesModal: React.FC<CaveUpgradesModalProps> = ({
  hud,
  onClose,
  onSellAll,
  onBuyUpgrade,
}) => {
  const totalValue = hud.inventory.reduce((sum, i) => sum + i.count * i.unitValue, 0);

  const categories = [
    {
      key: 'pickaxe' as const,
      title: 'الفأس والمعول',
      icon: <Pickaxe className="w-4 h-4 text-[#fbbf24]" />,
      current: PICKAXE_TIERS.find((p) => p.tier === hud.pickaxeTier)!,
      next: PICKAXE_TIERS.find((p) => p.tier === hud.pickaxeTier + 1),
    },
    {
      key: 'backpack' as const,
      title: 'حقيبة الخامات',
      icon: <Package className="w-4 h-4 text-[#34d399]" />,
      current: BACKPACK_TIERS.find((p) => p.tier === hud.backpackTier)!,
      next: BACKPACK_TIERS.find((p) => p.tier === hud.backpackTier + 1),
    },
    {
      key: 'lantern' as const,
      title: 'مصباح الرأس والكشاف',
      icon: <Flashlight className="w-4 h-4 text-[#38bdf8]" />,
      current: LANTERN_TIERS.find((p) => p.tier === hud.lanternTier)!,
      next: LANTERN_TIERS.find((p) => p.tier === hud.lanternTier + 1),
    },
    {
      key: 'boots' as const,
      title: 'أحذية التسلق',
      icon: <Footprints className="w-4 h-4 text-[#fb923c]" />,
      current: BOOTS_TIERS.find((p) => p.tier === hud.bootsTier)!,
      next: BOOTS_TIERS.find((p) => p.tier === hud.bootsTier + 1),
    },
  ];

  return (
    <div dir="rtl" className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-4xl max-h-[88vh] flex flex-col bg-[#0d131d] border border-[#38bdf8]/55 shadow-2xl text-[#f8fafc]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#38bdf8]/25 bg-[#080c14]">
          <div className="flex items-center gap-2.5">
            <Hammer className="w-5 h-5 text-[#fbbf24]" />
            <div>
              <h2 className="text-lg font-black text-[#fbbf24]">سندان المعسكر — البيع والتطوير</h2>
              <p className="text-xs text-[#94a3b8]">
                بع الخامات المستخرجة وطوّر معداتك لاختراق جدار الكريستال والوصول للجوهرة الأسطورية
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#162032] border border-[#fbbf24]/45 text-sm font-black text-[#fef08a] tabular-nums">
              <Coins className="w-4 h-4 text-[#fbbf24]" />
              <span>{hud.gold} ذهب</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 hover:bg-[#1e293b] text-[#94a3b8] hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto casa-scroll space-y-6">
          {/* Sell Ores Panel */}
          <div className="p-4 bg-[#121c2b] border border-[#34d399]/40 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-extrabold text-[#34d399] flex items-center gap-2">
                <Compass className="w-4 h-4" />
                <span>خامات الحقيبة ({hud.backpackCount}/{hud.backpackCapacity})</span>
              </div>
              {hud.inventory.length === 0 ? (
                <div className="text-xs text-[#94a3b8] mt-1">
                  الحقيبة فارغة حالياً — ابحث عن الذهب والزمرد والياقوت داخل الكهف!
                </div>
              ) : (
                <div className="flex flex-wrap gap-2 mt-2">
                  {hud.inventory.map((item) => (
                    <span
                      key={item.blockType}
                      className="px-2.5 py-1 bg-[#0b121c] border border-[#34d399]/35 text-xs font-semibold tabular-nums"
                    >
                      {item.nameAr} ×{item.count} ({item.count * item.unitValue} ذهب)
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onSellAll}
              disabled={totalValue === 0}
              className={`px-5 py-2.5 text-xs font-extrabold border ${
                totalValue > 0
                  ? 'bg-[#10b981] hover:bg-[#34d399] border-[#6ee7b7] text-[#052e16] cursor-pointer'
                  : 'bg-[#1a2332] border-[#334155] text-[#64748b] cursor-not-allowed'
              }`}
            >
              بيع جميع الخامات (+{totalValue} ذهب)
            </button>
          </div>

          {/* Upgrade Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {categories.map((cat) => (
              <div
                key={cat.key}
                className="p-4 bg-[#121926] border border-[#38bdf8]/30 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#94a3b8]">
                      {cat.icon}
                      <span>{cat.title}</span>
                    </div>
                    <span className="text-[11px] font-bold text-[#38bdf8] tabular-nums">
                      المستوى {cat.current.tier}
                    </span>
                  </div>
                  <div className="text-base font-extrabold text-white mt-1">{cat.current.nameAr}</div>
                  <p className="text-xs text-[#cbd5e1] mt-1">{cat.current.descAr}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#1e293b]">
                  {cat.next ? (
                    <button
                      type="button"
                      onClick={() => onBuyUpgrade(cat.key)}
                      disabled={hud.gold < cat.next.cost}
                      className={`w-full py-2.5 px-3 text-xs font-extrabold border text-center ${
                        hud.gold >= cat.next.cost
                          ? 'bg-[#fbbf24] hover:bg-[#fcd34d] border-[#fef08a] text-[#0f172a] cursor-pointer'
                          : 'bg-[#1a2230] border-[#334155] text-[#64748b] cursor-not-allowed'
                      }`}
                    >
                      ترقية إلى: {cat.next.nameAr} ({cat.next.cost} ذهب)
                    </button>
                  ) : (
                    <div className="text-xs font-bold text-[#34d399]">تم الوصول لأقصى مستوى!</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
