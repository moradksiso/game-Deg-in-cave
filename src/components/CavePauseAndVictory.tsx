import React from 'react';
import { BookOpen, Gem, LifeBuoy, Play, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { getLevelDef } from '../data/caveConfig';
import { STORY_CHAPTERS } from '../data/storyData';
import { CaveHudSnapshot } from '../types/cave';

interface CavePauseModalProps {
  hud: CaveHudSnapshot;
  onResume: () => void;
  onOpenJournal: () => void;
  onRescue: () => void;
  onRegenerate: () => void;
  onBackToTitle: () => void;
}

const Stat: React.FC<{ label: string; value: React.ReactNode; color?: string }> = ({ label, value, color }) => (
  <div className="p-3 rounded-lg bg-[#141d2b] border border-[#38bdf8]/25">
    <div className="text-[#94a3b8] text-[11px]">{label}</div>
    <div className="text-base font-black tabular-nums" style={{ color: color ?? '#fff' }}>
      {value}
    </div>
  </div>
);

export const CavePauseModal: React.FC<CavePauseModalProps> = ({
  hud,
  onResume,
  onOpenJournal,
  onRescue,
  onRegenerate,
  onBackToTitle,
}) => (
  <div dir="rtl" className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/75">
    <div className="w-full max-w-md rounded-xl bg-[#0d131d] border border-[#38bdf8]/55 p-6 shadow-2xl text-[#f8fafc]">
      <h2 className="text-xl font-black text-[#38bdf8]">اللعبة متوقفة</h2>
      <p className="text-xs text-[#94a3b8] mt-1">
        المرحلة {hud.level}: {hud.levelNameAr} — اخترق حماية الجوهرة في الأعماق
      </p>

      <div className="grid grid-cols-3 gap-2 my-5 text-xs">
        <Stat label="الكتل المحفورة" value={hud.blocksMined} />
        <Stat label="مسافة الجوهرة" value={`${hud.gemDistanceMeters}م`} color="#38bdf8" />
        <Stat label="التوابيت" value={`${hud.storyFound.length}/${STORY_CHAPTERS.length}`} color="#c084fc" />
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3 rounded-md bg-[#fbbf24] hover:bg-[#fcd34d] text-[#0f172a] font-black text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          متابعة الحفر
        </button>
        <button
          type="button"
          onClick={onOpenJournal}
          className="w-full py-2.5 rounded-md bg-[#2a1f14] hover:bg-[#3b2b1a] border border-[#a16207]/60 text-xs font-bold text-[#fde68a] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          مذكرات القافلة المفقودة
        </button>
        <button
          type="button"
          onClick={onRescue}
          className="w-full py-2.5 rounded-md bg-[#2a1215] hover:bg-[#3b1a1e] border border-[#f87171]/40 text-xs font-bold text-[#fecaca] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <LifeBuoy className="w-4 h-4" />
          إنقاذ طارئ إلى المعسكر (تفقد خامات الحقيبة)
        </button>
        <button
          type="button"
          onClick={onRegenerate}
          className="w-full py-2.5 rounded-md bg-[#162032] hover:bg-[#1f2d45] border border-[#38bdf8]/35 text-xs font-bold text-[#e0f2fe] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          إعادة توليد كهف هذه المرحلة
        </button>
        <button
          type="button"
          onClick={onBackToTitle}
          className="w-full py-2.5 rounded-md bg-[#121822] hover:bg-[#1a2230] border border-[#334155] text-xs font-bold text-[#cbd5e1] cursor-pointer"
        >
          العودة للشاشة الرئيسية (يتم الحفظ تلقائياً)
        </button>
      </div>
    </div>
  </div>
);

interface CaveVictoryModalProps {
  hud: CaveHudSnapshot;
  onNextLevel: () => void;
  onContinueExploring: () => void;
  onNewGame: () => void;
}

export const CaveVictoryModal: React.FC<CaveVictoryModalProps> = ({ hud, onNextLevel, onContinueExploring, onNewGame }) => {
  const mins = Math.floor(hud.elapsedSeconds / 60);
  const secs = hud.elapsedSeconds % 60;
  const isFinal = hud.level >= hud.maxLevel;
  const reward = getLevelDef(hud.level).gemReward;
  const nextDef = !isFinal ? getLevelDef(hud.level + 1) : null;

  return (
    <div dir="rtl" className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80">
      <div className="w-full max-w-lg rounded-xl bg-[#0b1522] border-2 border-[#fbbf24] p-7 shadow-2xl text-[#f8fafc] text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-xl bg-[#162c42] border border-[#38bdf8] flex items-center justify-center">
          {isFinal ? <Trophy className="w-9 h-9 text-[#fbbf24]" /> : <Gem className="w-9 h-9 text-[#38bdf8]" />}
        </div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fbbf24]/20 border border-[#fbbf24]/50 text-xs font-bold text-[#fef08a] mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          {isFinal ? 'أكملت جميع المراحل!' : `اكتملت المرحلة ${hud.level}`}
        </div>
        <h2 className="text-2xl font-black text-[#fbbf24]">
          {isFinal ? 'أعدت قلب الجبل إلى النور!' : 'عثرت على الجوهرة الأسطورية!'}
        </h2>
        <p className="text-xs md:text-sm text-[#cbd5e1] mt-2">
          {isFinal
            ? hud.storyFound.length === 5
              ? 'وفت قافلة سليم بوعدها أخيراً، وعاد الماء إلى الوادي. أنت أسطورة المنقبين!'
              : 'لقد هزمت الجبل… لكن بعض توابيت القافلة ما زالت مدفونة بأسرارها.'
            : `مكافأة الجوهرة: +${reward} ذهب. المرحلة التالية: ${nextDef?.nameAr} — ${nextDef?.descAr}`}
        </p>

        <div className="grid grid-cols-3 gap-3 my-6 text-xs">
          <Stat label="الذهب" value={hud.gold} color="#fbbf24" />
          <Stat label="التوابيت" value={`${hud.storyFound.length}/5`} color="#c084fc" />
          <Stat label="الزمن الكلي" value={`${mins}:${secs.toString().padStart(2, '0')}`} color="#34d399" />
        </div>

        <div className="flex flex-wrap gap-3 justify-center">
          {!isFinal ? (
            <button
              type="button"
              onClick={onNextLevel}
              className="px-6 py-3 rounded-md bg-[#fbbf24] hover:bg-[#fcd34d] text-[#0f172a] font-black text-sm cursor-pointer"
            >
              انزل إلى المرحلة {hud.level + 1}
            </button>
          ) : (
            <button
              type="button"
              onClick={onNewGame}
              className="px-6 py-3 rounded-md bg-[#fbbf24] hover:bg-[#fcd34d] text-[#0f172a] font-black text-sm cursor-pointer"
            >
              ابدأ مغامرة جديدة
            </button>
          )}
          <button
            type="button"
            onClick={onContinueExploring}
            className="px-5 py-3 rounded-md bg-[#162335] hover:bg-[#1f3149] border border-[#38bdf8]/50 text-xs font-bold text-[#e0f2fe] cursor-pointer"
          >
            مواصلة الحفر هنا
          </button>
        </div>
      </div>
    </div>
  );
};
