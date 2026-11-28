import React from 'react';
import { Gem, Play, RotateCcw, Sparkles } from 'lucide-react';
import { CaveHudSnapshot } from '../types/cave';

interface CavePauseModalProps {
  hud: CaveHudSnapshot;
  onResume: () => void;
  onNewCave: () => void;
  onBackToTitle: () => void;
}

export const CavePauseModal: React.FC<CavePauseModalProps> = ({
  hud,
  onResume,
  onNewCave,
  onBackToTitle,
}) => {
  return (
    <div dir="rtl" className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
      <div className="w-full max-w-md bg-[#0d131d] border border-[#38bdf8]/55 p-6 shadow-2xl text-[#f8fafc]">
        <h2 className="text-xl font-black text-[#38bdf8]">اللعبة متوقفة مؤقتاً</h2>
        <p className="text-xs text-[#94a3b8] mt-1">
          هدفك: اختراق جدار الكريستال في العمق واستخراج الجوهرة الأسطورية
        </p>

        <div className="grid grid-cols-2 gap-3 my-5 text-xs">
          <div className="p-3 bg-[#141d2b] border border-[#38bdf8]/25">
            <div className="text-[#94a3b8]">الكتل المحفورة</div>
            <div className="text-base font-black text-white tabular-nums">{hud.blocksMined}</div>
          </div>
          <div className="p-3 bg-[#141d2b] border border-[#38bdf8]/25">
            <div className="text-[#94a3b8]">مسافة الجوهرة</div>
            <div className="text-base font-black text-[#38bdf8] tabular-nums">{hud.gemDistanceMeters}م</div>
          </div>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-[#fbbf24] hover:bg-[#fcd34d] text-[#0f172a] font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>متابعة الحفر</span>
          </button>

          <button
            type="button"
            onClick={onNewCave}
            className="w-full py-2.5 bg-[#162032] hover:bg-[#1f2d45] border border-[#38bdf8]/35 text-xs font-bold text-[#e0f2fe] inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>توليد كهف جديد</span>
          </button>

          <button
            type="button"
            onClick={onBackToTitle}
            className="w-full py-2.5 bg-[#121822] hover:bg-[#1a2230] border border-[#334155] text-xs font-bold text-[#cbd5e1] cursor-pointer"
          >
            العودة للشاشة الرئيسية
          </button>
        </div>
      </div>
    </div>
  );
};

interface CaveVictoryModalProps {
  hud: CaveHudSnapshot;
  onContinueExploring: () => void;
  onPlayNewCave: () => void;
}

export const CaveVictoryModal: React.FC<CaveVictoryModalProps> = ({
  hud,
  onContinueExploring,
  onPlayNewCave,
}) => {
  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = hud.elapsedSeconds % 60;

  return (
    <div dir="rtl" className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80">
      <div className="w-full max-w-lg bg-[#0b1522] border-2 border-[#fbbf24] p-7 shadow-2xl text-[#f8fafc] text-center">
        <div className="w-16 h-16 mx-auto mb-4 bg-[#162c42] border border-[#38bdf8] flex items-center justify-center">
          <Gem className="w-9 h-9 text-[#38bdf8]" />
        </div>

        <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#fbbf24]/20 border border-[#fbbf24]/50 text-xs font-bold text-[#fef08a] mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>مهمة مكتملة!</span>
        </div>

        <h2 className="text-2xl font-black text-[#fbbf24]">
          لقد عثرت على الجوهرة الأسطورية!
        </h2>
        <p className="text-xs md:text-sm text-[#cbd5e1] mt-2">
          نجحت في شق طريقك عبر الطبقات الصخرية المظلمة وكشف سر قدس الكريستال في أعماق الجبل.
        </p>

        <div className="grid grid-cols-3 gap-3 my-6 text-xs">
          <div className="p-3 bg-[#112033] border border-[#38bdf8]/30">
            <div className="text-[#94a3b8]">الثروة الكلية</div>
            <div className="text-base font-black text-[#fbbf24] tabular-nums">{hud.gold} ذهب</div>
          </div>
          <div className="p-3 bg-[#112033] border border-[#38bdf8]/30">
            <div className="text-[#94a3b8]">الكتل المحفورة</div>
            <div className="text-base font-black text-white tabular-nums">{hud.blocksMined}</div>
          </div>
          <div className="p-3 bg-[#112033] border border-[#38bdf8]/30">
            <div className="text-[#94a3b8]">الزمن المستغرق</div>
            <div className="text-base font-black text-[#34d399] tabular-nums">
              {mins}:{secs.toString().padStart(2, '0')}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 justify-center">
          <button
            type="button"
            onClick={onPlayNewCave}
            className="px-6 py-3 bg-[#fbbf24] hover:bg-[#fcd34d] text-[#0f172a] font-black text-sm cursor-pointer"
          >
            استكشاف كهف جديد
          </button>
          <button
            type="button"
            onClick={onContinueExploring}
            className="px-5 py-3 bg-[#162335] hover:bg-[#1f3149] border border-[#38bdf8]/50 text-xs font-bold text-[#e0f2fe] cursor-pointer"
          >
            مواصلة الحفر في هذا الكهف
          </button>
        </div>
      </div>
    </div>
  );
};
