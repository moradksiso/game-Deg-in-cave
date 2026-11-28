import React from 'react';
import {
  ArrowDown,
  ChevronDown,
  ChevronUp,
  Coins,
  Flame,
  Hammer,
  Home,
  MousePointerClick,
  Package,
  Pause,
  Radar,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { PICKAXE_TIERS } from '../data/caveConfig';
import { CaveHudSnapshot, CaveToast } from '../types/cave';

interface CaveHUDProps {
  hud: CaveHudSnapshot;
  toasts: CaveToast[];
  dockCollapsed: boolean;
  onToggleDock: () => void;
  onOpenUpgrades: () => void;
  onRecallCamp: () => void;
  onToggleMute: () => void;
  onPause: () => void;
  onLockPointer: () => void;
}

export const CaveHUD: React.FC<CaveHUDProps> = ({
  hud,
  toasts,
  dockCollapsed,
  onToggleDock,
  onOpenUpgrades,
  onRecallCamp,
  onToggleMute,
  onPause,
  onLockPointer,
}) => {
  const pickName = PICKAXE_TIERS.find((p) => p.tier === hud.pickaxeTier)?.nameAr ?? '';

  return (
    <div dir="rtl" className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
      {/* Center Crosshair & Target Block Readout */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
        <div className="relative w-5 h-5 flex items-center justify-center">
          <div className="w-3.5 h-0.5 bg-white/90" />
          <div className="absolute w-0.5 h-3.5 bg-white/90" />
        </div>

        {hud.target && (
          <div className="mt-4 px-3 py-1 bg-[#0b0f17]/90 border border-[#38bdf8]/45 text-center min-w-[130px]">
            <div className="text-xs font-bold text-[#f8fafc]">{hud.target.nameAr}</div>
            {!hud.target.canMine ? (
              <div className="text-[10px] font-semibold text-[#f87171]">
                {hud.target.minTierNeeded >= 90 ? 'صخر غير قابل للكسر' : `يتطلب فأس مستوى ${hud.target.minTierNeeded}`}
              </div>
            ) : (
              hud.target.damageRatio > 0 && (
                <div className="w-full h-1.5 bg-[#1e293b] mt-1 overflow-hidden">
                  <div
                    className="h-full bg-[#fbbf24]"
                    style={{ width: `${Math.round(hud.target.damageRatio * 100)}%` }}
                  />
                </div>
              )
            )}
          </div>
        )}
      </div>

      {/* Top-Right (RTL primary) Status Cluster */}
      <div className="absolute top-4 right-4 flex flex-col gap-2">
        <div className="flex items-stretch bg-[#0c111a]/92 border border-[#38bdf8]/40 shadow-lg">
          {/* Gold */}
          <div className="px-3.5 py-2 border-l border-[#38bdf8]/20 flex items-center gap-2">
            <Coins className="w-4 h-4 text-[#fbbf24]" />
            <div>
              <div className="text-[10px] text-[#94a3b8]">الذهب</div>
              <div className="text-base font-black text-[#fef08a] tabular-nums leading-none">
                {hud.gold}
              </div>
            </div>
          </div>

          {/* Backpack */}
          <div className="px-3.5 py-2 border-l border-[#38bdf8]/20 flex items-center gap-2">
            <Package className="w-4 h-4 text-[#34d399]" />
            <div>
              <div className="text-[10px] text-[#94a3b8]">الحقيبة</div>
              <div className="text-sm font-bold text-[#f8fafc] tabular-nums leading-none">
                {hud.backpackCount}/{hud.backpackCapacity}
              </div>
            </div>
          </div>

          {/* Depth */}
          <div className="px-3.5 py-2 flex items-center gap-2">
            <ArrowDown className="w-4 h-4 text-[#38bdf8]" />
            <div>
              <div className="text-[10px] text-[#94a3b8]">العمق</div>
              <div className="text-sm font-bold text-[#bae6fd] tabular-nums leading-none">
                {hud.depthMeters}م
              </div>
            </div>
          </div>
        </div>

        {/* Legendary Gem Resonance Radar */}
        <div className="px-3.5 py-2 bg-[#0c1b29]/92 border border-[#38bdf8]/55 flex items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 text-[#38bdf8] font-bold">
            <Radar className="w-4 h-4" />
            <span>الجوهرة الأسطورية: {hud.gemDistanceMeters}م</span>
          </div>
          <span className="font-extrabold text-[#fef08a]">{hud.gemDirectionHintAr}</span>
        </div>

        <div className="px-3 py-1 bg-[#0c111a]/88 border border-[#38bdf8]/25 text-[11px] text-[#cbd5e1] self-start">
          الأداة الحالية: <span className="text-[#fbbf24] font-bold">{pickName}</span>
        </div>
      </div>

      {/* Top-Left Utility Buttons */}
      <div className="absolute top-4 left-4 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          onClick={onPause}
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#0c111a]/92 hover:bg-[#182233] border border-[#38bdf8]/40 text-xs font-bold text-[#f8fafc] cursor-pointer"
        >
          <Pause className="w-4 h-4 text-[#38bdf8]" />
          <span>إيقاف (Esc)</span>
        </button>

        <button
          type="button"
          onClick={onToggleMute}
          className="p-2 bg-[#0c111a]/92 hover:bg-[#182233] border border-[#38bdf8]/40 text-[#f8fafc] cursor-pointer"
          title="Mute/Unmute (M)"
        >
          {hud.muted ? <VolumeX className="w-4 h-4 text-[#f87171]" /> : <Volume2 className="w-4 h-4 text-[#38bdf8]" />}
        </button>

        {!hud.pointerLocked && (
          <button
            type="button"
            onClick={onLockPointer}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#172c42]/92 hover:bg-[#1f3b59] border border-[#38bdf8]/60 text-xs font-bold text-[#bae6fd] cursor-pointer"
          >
            <MousePointerClick className="w-4 h-4" />
            <span>اضغط هنا أو على الشاشة للنظر بالماوس</span>
          </button>
        )}
      </div>

      {/* Toasts */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5">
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
            <div key={t.id} className={`px-4 py-1.5 bg-[#0c111a]/95 border text-xs font-bold shadow-lg ${border}`}>
              {t.text}
            </div>
          );
        })}
      </div>

      {/* Collapsible Bottom Action Dock */}
      <div
        className="fixed left-1/2 -translate-x-1/2 transition-transform duration-200 pointer-events-auto flex flex-col items-center"
        style={{
          bottom: '14px',
          maxWidth: 'min(900px, 95vw)',
          transform: dockCollapsed ? 'translate(-50%, calc(100% - 26px))' : 'translate(-50%, 0)',
        }}
      >
        <button
          type="button"
          onClick={onToggleDock}
          className="inline-flex items-center gap-1 px-3 py-1 bg-[#0c111a]/92 border border-b-0 border-[#38bdf8]/40 text-[11px] font-semibold text-[#38bdf8] cursor-pointer"
        >
          {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          <span>{dockCollapsed ? 'إظهار الأدوات (H)' : 'إخفاء الشريط (H)'}</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-2.5 px-4 py-2.5 bg-[#0c111a]/95 border border-[#38bdf8]/45 shadow-2xl text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-[#161f2e] border border-[#f59e0b]/40 text-[#fef08a]">
            <Flame className="w-4 h-4 text-[#f59e0b]" />
            <span>مشاعل (F): <strong className="tabular-nums">{hud.torchesLeft}</strong></span>
          </div>

          <div className="px-2.5 py-1.5 bg-[#161f2e] border border-[#b45309]/50 text-[#fed7aa]">
            <span>سلالم (R): <strong className="tabular-nums">{hud.laddersLeft}</strong></span>
          </div>

          <button
            type="button"
            onClick={onRecallCamp}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#15293d] hover:bg-[#1e3a57] border border-[#38bdf8]/50 font-bold text-[#e0f2fe] cursor-pointer"
          >
            <Home className="w-4 h-4 text-[#38bdf8]" />
            <span>عودة للمعسكر (B)</span>
          </button>

          <button
            type="button"
            onClick={onOpenUpgrades}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#fbbf24] hover:bg-[#fcd34d] text-[#0f172a] font-extrabold cursor-pointer"
          >
            <Hammer className="w-4 h-4" />
            <span>التطوير والبيع (U)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
