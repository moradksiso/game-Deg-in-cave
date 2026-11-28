import React from 'react';
import { Coins, Hammer, Store, Wrench, X } from 'lucide-react';
import {
  BLOCK_CATALOG,
  ORE_TYPES,
  TOOL_DEFS,
  TOOL_ORDER,
  UPGRADE_ORDER,
  UPGRADE_TRACKS,
} from '../data/caveConfig';
import { BlockType, CaveHudSnapshot, MachineKind, ToolKind, UpgradeCategory } from '../types/cave';

interface Props {
  kind: MachineKind;
  hud: CaveHudSnapshot;
  onClose: () => void;
  onSellAll: () => void;
  onSellOne: (bt: BlockType) => void;
  onBuyUpgrade: (cat: UpgradeCategory) => void;
  onBuyTool: (kind: ToolKind) => void;
}

const UPGRADE_ICONS: Record<UpgradeCategory, string> = {
  pickaxe: '⛏️',
  gloves: '🧤',
  backpack: '🎒',
  lantern: '🔦',
  boots: '🥾',
  armor: '🛡️',
  scanner: '📡',
  license: '📜',
};

const TOOL_ICONS: Record<ToolKind, string> = {
  torch: '🔥',
  ladder: '🪜',
  dynamite: '🧨',
  potion: '🧪',
  recall: '💠',
};

const hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;

const THEME: Record<MachineKind, { title: string; sub: string; accent: string; icon: React.ReactNode }> = {
  sell: {
    title: 'آلة البيع',
    sub: 'حوّل خاماتك إلى ذهب — الأسعار تتأثر برخصة التاجر',
    accent: '#34d399',
    icon: <Store className="w-6 h-6" />,
  },
  upgrade: {
    title: 'آلة التطوير',
    sub: 'طوّر معداتك لتحفر أعمق وأسرع وتنجو من مخاطر الكهف',
    accent: '#fbbf24',
    icon: <Hammer className="w-6 h-6" />,
  },
  tools: {
    title: 'آلة الأدوات',
    sub: 'اشترِ المستلزمات قبل النزول إلى الأعماق',
    accent: '#38bdf8',
    icon: <Wrench className="w-6 h-6" />,
  },
};

export const CaveMachineModal: React.FC<Props> = ({ kind, hud, onClose, onSellAll, onSellOne, onBuyUpgrade, onBuyTool }) => {
  const theme = THEME[kind];
  const totalValue = hud.inventory.reduce((s, i) => s + i.count * i.unitValue, 0);

  return (
    <div dir="rtl" className="fixed inset-0 z-30 flex items-center justify-center p-3 bg-black/70 backdrop-blur-[2px]">
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-xl overflow-hidden bg-[#0b111b] shadow-2xl text-[#f8fafc]"
        style={{ border: `2px solid ${theme.accent}99`, boxShadow: `0 0 40px ${theme.accent}33` }}
      >
        {/* Header styled like a machine display */}
        <div
          className="flex items-center justify-between gap-3 px-5 py-4 border-b"
          style={{ borderColor: `${theme.accent}44`, background: `linear-gradient(90deg, #060a12, ${theme.accent}22)` }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg" style={{ background: `${theme.accent}22`, color: theme.accent }}>
              {theme.icon}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-black" style={{ color: theme.accent }}>
                {theme.title}
              </h2>
              <p className="text-xs text-[#94a3b8] truncate">{theme.sub}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#162032] border border-[#fbbf24]/45 text-sm font-black text-[#fef08a] tabular-nums">
              <Coins className="w-4 h-4 text-[#fbbf24]" />
              {hud.gold}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-md hover:bg-[#1e293b] text-[#94a3b8] hover:text-white cursor-pointer"
              title="إغلاق (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="p-5 overflow-y-auto casa-scroll">
          {kind === 'sell' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-[#0f1d1a] border border-[#34d399]/40">
                <div>
                  <div className="text-sm font-extrabold text-[#34d399]">
                    الحقيبة: {hud.backpackCount}/{hud.backpackCapacity}
                  </div>
                  <div className="text-xs text-[#94a3b8] mt-0.5">
                    مضاعف السعر الحالي: ×{hud.sellMultiplier.toFixed(2)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSellAll}
                  disabled={totalValue === 0}
                  className={`px-6 py-3 rounded-md text-sm font-black border ${
                    totalValue > 0
                      ? 'bg-[#10b981] hover:bg-[#34d399] border-[#6ee7b7] text-[#052e16] cursor-pointer'
                      : 'bg-[#1a2332] border-[#334155] text-[#64748b] cursor-not-allowed'
                  }`}
                >
                  بيع الكل (+{totalValue} ذهب)
                </button>
              </div>

              {hud.inventory.length === 0 ? (
                <div className="text-center text-sm text-[#94a3b8] py-6">
                  الحقيبة فارغة — انزل إلى الكهف واستخرج الخامات ثم عد إلى هنا.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {hud.inventory.map((item) => (
                    <div
                      key={item.blockType}
                      className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#111a27] border border-[#334155]"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="w-8 h-8 rounded rotate-45 border-2 border-white/30"
                          style={{ background: hex(item.colorHex), boxShadow: `0 0 12px ${hex(item.colorHex)}` }}
                        />
                        <div>
                          <div className="text-sm font-bold">{item.nameAr} ×{item.count}</div>
                          <div className="text-[11px] text-[#94a3b8] tabular-nums">{item.unitValue} ذهب للقطعة</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSellOne(item.blockType)}
                        className="px-3 py-1.5 rounded-md bg-[#064e3b] hover:bg-[#047857] border border-[#34d399]/50 text-xs font-bold cursor-pointer tabular-nums"
                      >
                        بيع (+{item.count * item.unitValue})
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="p-3 rounded-lg bg-[#0d1420] border border-[#1e293b]">
                <div className="text-xs font-bold text-[#94a3b8] mb-2">قائمة الأسعار</div>
                <div className="flex flex-wrap gap-2">
                  {ORE_TYPES.map((bt) => (
                    <span key={bt} className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-[#111827] text-[11px] tabular-nums">
                      <span className="w-2.5 h-2.5 rotate-45" style={{ background: hex(BLOCK_CATALOG[bt].colorHex) }} />
                      {BLOCK_CATALOG[bt].nameAr}: {Math.round(BLOCK_CATALOG[bt].value * hud.sellMultiplier)}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {kind === 'upgrade' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {UPGRADE_ORDER.map((cat) => {
                const track = UPGRADE_TRACKS[cat];
                const tier = hud.tiers[cat];
                const current = track.tiers.find((t) => t.tier === tier)!;
                const next = track.tiers.find((t) => t.tier === tier + 1);
                const affordable = next ? hud.gold >= next.cost : false;
                return (
                  <div key={cat} className="p-4 rounded-lg bg-[#111926] border border-[#334155] flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-bold text-[#94a3b8]">
                          <span className="text-lg">{UPGRADE_ICONS[cat]}</span>
                          {track.titleAr}
                        </div>
                        <div className="flex gap-1">
                          {track.tiers.map((t) => (
                            <span
                              key={t.tier}
                              className="w-3 h-1.5 rounded-sm"
                              style={{ background: t.tier <= tier ? '#fbbf24' : '#334155' }}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="text-sm font-extrabold text-white mt-1.5">{current.nameAr}</div>
                      <p className="text-[11px] text-[#cbd5e1] mt-0.5">{current.descAr}</p>
                    </div>
                    <div className="mt-3 pt-3 border-t border-[#1e293b]">
                      {next ? (
                        <button
                          type="button"
                          onClick={() => onBuyUpgrade(cat)}
                          disabled={!affordable}
                          className={`w-full py-2 px-3 rounded-md text-xs font-extrabold border text-center ${
                            affordable
                              ? 'bg-[#fbbf24] hover:bg-[#fcd34d] border-[#fef08a] text-[#0f172a] cursor-pointer'
                              : 'bg-[#1a2230] border-[#334155] text-[#64748b] cursor-not-allowed'
                          }`}
                        >
                          <div>ترقية: {next.nameAr} — {next.cost} ذهب</div>
                          <div className="font-medium opacity-80 mt-0.5">{next.descAr}</div>
                        </button>
                      ) : (
                        <div className="text-xs font-bold text-[#34d399]">✓ أقصى مستوى</div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {kind === 'tools' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {TOOL_ORDER.map((k) => {
                const def = TOOL_DEFS[k];
                const have = hud.tools[k];
                const full = have >= def.max;
                const affordable = hud.gold >= def.cost && !full;
                return (
                  <div key={k} className="p-4 rounded-lg bg-[#0f1a28] border border-[#334155] flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-3xl">{TOOL_ICONS[k]}</span>
                      <div className="min-w-0">
                        <div className="text-sm font-extrabold">
                          {def.nameAr} <span className="text-[10px] text-[#64748b]">({def.key})</span>
                        </div>
                        <div className="text-[11px] text-[#94a3b8]">{def.descAr}</div>
                        <div className="text-[11px] text-[#7dd3fc] tabular-nums mt-0.5">
                          لديك {have} / {def.max}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onBuyTool(k)}
                      disabled={!affordable}
                      className={`shrink-0 px-3 py-2 rounded-md text-xs font-black border tabular-nums ${
                        affordable
                          ? 'bg-[#0ea5e9] hover:bg-[#38bdf8] border-[#7dd3fc] text-[#04121f] cursor-pointer'
                          : 'bg-[#1a2230] border-[#334155] text-[#64748b] cursor-not-allowed'
                      }`}
                    >
                      {full ? 'ممتلئ' : `+${def.packSize} — ${def.cost} ذهب`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
