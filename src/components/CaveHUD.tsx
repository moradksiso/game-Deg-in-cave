import React from 'react';
import {
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Coins,
  Flame,
  Heart,
  Layers,
  MousePointerClick,
  Package,
  Pause,
  Radar,
  Skull,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { TOOL_DEFS, TOOL_ORDER, getTierDef } from '../data/caveConfig';
import { CaveHudSnapshot, CaveToast } from '../types/cave';

interface CaveHUDProps {
  hud: CaveHudSnapshot;
  toasts: CaveToast[];
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onLockPointer: () => void;
}

const TOOL_ICONS: Record<string, string> = {
  torch: '🔥',
  ladder: '🪜',
  dynamite: '🧨',
  potion: '🧪',
  recall: '💠',
};

export const CaveHUD: React.FC<CaveHUDProps> = ({
  hud,
  toasts,
  dockCollapsed,
  onToggleDock,
  onToggleMute,
  onPause,
  onLockPointer,
}) => {
  const pickName = getTierDef('pickaxe', hud.tiers.pickaxe).nameAr;
  const hpRatio = hud.health / hud.maxHealth;
  const bagFull = hud.backpackCount >= hud.backpackCapacity;
  const machineTarget = hud.target?.machine;

  return (
    <div dir="rtl" className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Damage / lava vignette */}
      <div
        className="absolute inset-0 transition-opacity duration-100"
        style={{
          opacity: Math.min(1, hud.hurtFlash + (hud.inLava ? 0.45 : 0) + (hpRatio < 0.3 ? 0.25 : 0)),
          background: hud.inLava
            ? 'radial-gradient(ellipse at center, rgba(255,120,0,0) 35%, rgba(255,80,0,0.55) 100%)'
            : 'radial-gradient(ellipse at center, rgba(220,38,38,0) 40%, rgba(220,38,38,0.6) 100%)',
        }}
      />

      {/* Crosshair & target readout */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="relative w-6 h-6 flex items-center justify-center">
          <div className="absolute w-1 h-1 rounded-full bg-white" />
          <div className="absolute w-4 h-4 rounded-full border border-white/60" />
        </div>

        {hud.target && (
          <div className="mt-4 px-3 py-1.5 rounded-md bg-[#0b0f17]/90 border border-[#38bdf8]/45 text-center min-w-[150px] backdrop-blur-sm">
            <div className="text-xs font-bold text-[#f8fafc]">{hud.target.nameAr}</div>
            {machineTarget ? (
              <div className="text-[11px] font-bold text-[#fbbf24] mt-0.5">اضغط E أو انقر للاستخدام</div>
            ) : !hud.target.canMine ? (
              <div className="text-[10px] font-semibold text-[#f87171]">
                {hud.target.minTierNeeded >= 90
                  ? 'لا يمكن كسره'
                  : `يتطلب ${getTierDef('pickaxe', hud.target.minTierNeeded).nameAr}`}
              </div>
            ) : (
              hud.target.damageRatio > 0 && (
                <div className="w-full h-1.5 rounded bg-[#1e293b] mt-1 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-[#fbbf24] to-[#f97316]"
                    style={{ width: `${Math.round(hud.target.damageRatio * 100)}%` }}
                  />
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Top-right status cluster */}
      <div className="absolute top-4 right-4 flex flex-col gap-2 w-[min(330px,80vw)]">
        <div className="flex items-center justify-between px-3 py-1.5 rounded-md bg-gradient-to-l from-[#1e1b4b]/95 to-[#0c111a]/95 border border-[#818cf8]/50 text-xs">
          <span className="flex items-center gap-1.5 font-black text-[#c7d2fe]">
            <Layers className="w-4 h-4" />
            المرحلة {hud.level}/{hud.maxLevel}
          </span>
          <span className="font-bold text-[#e0e7ff] truncate">{hud.levelNameAr}</span>
        </div>

        <div className="flex items-stretch rounded-md overflow-hidden bg-[#0c111a]/92 border border-[#38bdf8]/40 shadow-lg">
          <div className="flex-1 px-3 py-2 border-l border-[#38bdf8]/20 flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#fbbf24]" />
            <div>
              <div className="text-[10px] text-[#94a3b8]">الذهب</div>
              <div className="text-base font-black text-[#fef08a] tabular-nums leading-none">{hud.gold}</div>
            </div>
          </div>
          <div className={`flex-1 px-3 py-2 border-l border-[#38bdf8]/20 flex items-center gap-2 ${bagFull ? 'bg-[#7f1d1d]/50' : ''}`}>
            <Package className={`w-4 h-4 ${bagFull ? 'text-[#f87171]' : 'text-[#34d399]'}`} />
            <div>
              <div className="text-[10px] text-[#94a3b8]">الحقيبة</div>
              <div className="text-sm font-bold text-[#f8fafc] tabular-nums leading-none">
                {hud.backpackCount}/{hud.backpackCapacity}
              </div>
            </div>
          </div>
          <div className="flex-1 px-3 py-2 flex items-center gap-2">
            <ArrowDown className="w-4 h-4 text-[#38bdf8]" />
            <div>
              <div className="text-[10px] text-[#94a3b8]">العمق</div>
              <div className="text-sm font-bold text-[#bae6fd] tabular-nums leading-none">{hud.depthMeters}م</div>
            </div>
          </div>
        </div>

        {/* Health */}
        <div className="px-3 py-2 rounded-md bg-[#0c111a]/92 border border-[#f43f5e]/40">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="flex items-center gap-1 font-bold text-[#fda4af]">
              <Heart className="w-3.5 h-3.5 fill-current" /> الصحة
            </span>
            <span className="tabular-nums font-bold text-white">
              {hud.health}/{hud.maxHealth}
            </span>
          </div>
          <div className="h-2 rounded-full bg-[#1e293b] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-200"
              style={{
                width: `${Math.round(hpRatio * 100)}%`,
                background: hpRatio > 0.5 ? 'linear-gradient(90deg,#22c55e,#4ade80)' : hpRatio > 0.25 ? 'linear-gradient(90deg,#f59e0b,#fbbf24)' : 'linear-gradient(90deg,#dc2626,#f87171)',
              }}
            />
          </div>
        </div>

        {/* Gem radar */}
        <div className="px-3 py-2 rounded-md bg-[#0c1b29]/92 border border-[#38bdf8]/55 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-[#38bdf8] font-bold">
            <Radar className="w-4 h-4 animate-pulse" />
            <span>الجوهرة: {hud.gemDistanceMeters}م</span>
          </div>
          <span className="font-extrabold text-[#fef08a]">{hud.gemDirectionHintAr}</span>
        </div>

        {hud.coffinDistanceMeters >= 0 && (
          <div className="px-3 py-2 rounded-md bg-[#2e1065]/90 border border-[#c084fc]/60 flex items-center gap-2 text-xs text-[#f3e8ff] font-bold animate-pulse">
            <Skull className="w-4 h-4 text-[#c084fc]" />
            <span>همسات خافتة… تابوت قديم على بعد {hud.coffinDistanceMeters}م</span>
          </div>
        )}

        <div className="px-3 py-1 rounded-md bg-[#0c111a]/88 border border-[#38bdf8]/25 text-[11px] text-[#cbd5e1] self-start">
          الفأس: <span className="text-[#fbbf24] font-bold">{pickName}</span>
        </div>
      </div>

      {/* Top-left buttons */}
      <div className="absolute top-4 left-4 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={onPause}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#0c111a]/92 hover:bg-[#182233] border border-[#38bdf8]/40 text-xs font-bold text-[#f8fafc] cursor-pointer"
        >
          <Pause className="w-4 h-4 text-[#38bdf8]" />
          <span>إيقاف (Esc)</span>
        </button>
        <button
          type="button"
          onClick={onToggleMute}
          className="p-2 rounded-md bg-[#0c111a]/92 hover:bg-[#182233] border border-[#38bdf8]/40 text-[#f8fafc] cursor-pointer"
          title="Mute/Unmute (M)"
        >
          {hud.muted ? <VolumeX className="w-4 h-4 text-[#f87171]" /> : <Volume2 className="w-4 h-4 text-[#38bdf8]" />}
        </button>
        {!hud.pointerLocked && (
          <button
            type="button"
            onClick={onLockPointer}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#172c42]/92 hover:bg-[#1f3b59] border border-[#38bdf8]/60 text-xs font-bold text-[#bae6fd] cursor-pointer"
          >
            <MousePointerClick className="w-4 h-4" />
            <span>انقر للنظر بالماوس</span>
          </button>
        )}
      </div>

      {/* Toasts */}
      <div className="absolute top-16 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 max-w-[90vw]">
        {toasts.map((t) => {
          const border =
            t.tone === 'emerald'
              ? 'border-[#34d399] text-[#ecfdf5]'
              : t.tone === 'crimson'
                ? 'border-[#f87171] text-[#fef2f2]'
                : t.tone === 'cyan'
                  ? 'border-[#38bdf8] text-[#e0f2fe]'
                  : 'border-[#fbbf24] text-[#fef9c3]';
          return (
            <div key={t.id} className={`px-4 py-1.5 rounded-md bg-[#0c111a]/95 border text-xs font-bold shadow-lg text-center ${border}`}>
              {t.text}
            </div>
          );
        })}
      </div>

      {/* Bottom tools dock */}
      <div
        className="fixed left-1/2 transition-transform duration-200 pointer-events-auto flex flex-col items-center"
        style={{
          bottom: '14px',
          maxWidth: 'min(960px, 96vw)',
          transform: dockCollapsed ? 'translate(-50%, calc(100% - 26px))' : 'translate(-50%, 0)',
        }}
      >
        <button
          type="button"
          onClick={onToggleDock}
          className="inline-flex items-center gap-1 px-3 py-1 rounded-t-md bg-[#0c111a]/92 border border-b-0 border-[#38bdf8]/40 text-[11px] font-semibold text-[#38bdf8] cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'إظهار الأدوات (H)' : 'إخفاء الشريط (H)'}</span>
        </button>

        <div className="flex flex-wrap items-stretch justify-center gap-2 px-3 py-2.5 rounded-lg bg-[#0c111a]/95 border border-[#38bdf8]/45 shadow-2xl text-xs">
          {TOOL_ORDER.map((k) => {
            const def = TOOL_DEFS[k];
            const n = hud.tools[k];
            return (
              <div
                key={k}
                className={`relative flex flex-col items-center justify-center w-[62px] py-1.5 rounded-md border ${
                  n > 0 ? 'bg-[#161f2e] border-[#334155]' : 'bg-[#1a1010] border-[#7f1d1d]/60 opacity-70'
                }`}
                title={def.descAr}
              >
                <span className="absolute top-0.5 right-1 text-[9px] font-black text-[#94a3b8]">{def.key}</span>
                <span className="text-lg leading-none">{TOOL_ICONS[k]}</span>
                <span className="text-[10px] text-[#cbd5e1] mt-0.5">{def.nameAr}</span>
                <strong className="tabular-nums text-[#fef08a]">{n}</strong>
              </div>
            );
          })}
          <div
            className={`relative flex flex-col items-center justify-center w-[62px] py-1.5 rounded-md border ${
              hud.scannerCooldown > 0 ? 'bg-[#161f2e] border-[#334155] opacity-60' : 'bg-[#0f2a3a] border-[#38bdf8]/60'
            }`}
            title={getTierDef('scanner', hud.tiers.scanner).descAr}
          >
            <span className="absolute top-0.5 right-1 text-[9px] font-black text-[#94a3b8]">G</span>
            <span className="text-lg leading-none">📡</span>
            <span className="text-[10px] text-[#cbd5e1] mt-0.5">ماسح</span>
            <strong className="tabular-nums text-[#7dd3fc]">{hud.scannerCooldown > 0 ? `${hud.scannerCooldown}ث` : 'جاهز'}</strong>
          </div>
          <div className="flex flex-col justify-center px-3 py-1 rounded-md bg-[#1c1606] border border-[#fbbf24]/40 text-[11px] text-[#fde68a] max-w-[190px]">
            <span className="flex items-center gap-1 font-bold">
              <Flame className="w-3.5 h-3.5 text-[#f59e0b]" />
              {hud.nearCamp ? 'أنت في المعسكر' : 'آلات المعسكر'}
            </span>
            <span className="text-[10px] text-[#d6d3d1] leading-snug">
              {hud.nearCamp ? 'اقترب من آلة واضغط E للبيع والتطوير والأدوات' : 'البيع والتطوير يتمان فقط عند الآلات في المعسكر'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
