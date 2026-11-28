import React, { useState } from 'react';
import { BookOpen, Lock, Skull, X } from 'lucide-react';
import { TOOL_DEFS } from '../data/caveConfig';
import { STORY_CHAPTERS, STORY_INTRO_AR, STORY_TITLE_AR, getStoryChapter } from '../data/storyData';
import { ToolKind } from '../types/cave';

const parchment: React.CSSProperties = {
  background: 'linear-gradient(160deg, #2a1f14 0%, #1a130c 60%, #120d08 100%)',
  border: '2px solid #a16207',
  boxShadow: '0 0 60px rgba(168,85,247,0.25), inset 0 0 60px rgba(0,0,0,0.6)',
};

interface StoryModalProps {
  chapter: number;
  foundCount: number;
  onContinue: () => void;
}

export const CaveStoryModal: React.FC<StoryModalProps> = ({ chapter, foundCount, onContinue }) => {
  const c = getStoryChapter(chapter);
  if (!c) return null;
  const rewards = (Object.keys(c.rewardTools) as ToolKind[]).map(
    (k) => `${TOOL_DEFS[k].nameAr} +${c.rewardTools[k]}`
  );
  return (
    <div dir="rtl" className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/85">
      <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto casa-scroll rounded-xl p-6 md:p-8 text-[#f5e6c8]" style={parchment}>
        <div className="flex items-center gap-2 text-xs font-bold text-[#c084fc] mb-2">
          <Skull className="w-4 h-4" />
          <span>
            {STORY_TITLE_AR} — {foundCount}/{STORY_CHAPTERS.length}
          </span>
        </div>
        <h2 className="text-2xl font-black text-[#fbbf24]">{c.titleAr}</h2>
        <div className="text-sm text-[#d6b98c] mt-1 mb-5">تابوت: {c.ownerAr}</div>

        <div className="space-y-4 text-sm md:text-[15px] leading-loose">
          {c.paragraphsAr.map((p, i) => (
            <p key={i} className={p.startsWith('«') ? 'pr-3 border-r-2 border-[#a16207]/60 text-[#fff3d6] italic' : ''}>
              {p}
            </p>
          ))}
        </div>

        <div className="mt-6 p-3 rounded-lg bg-black/30 border border-[#a16207]/50 text-xs">
          <div className="font-bold text-[#fbbf24] mb-1">وجدت داخل التابوت:</div>
          <div className="text-[#f5e6c8]">
            {c.rewardGold} ذهب{rewards.length ? ` · ${rewards.join(' · ')}` : ''}
          </div>
          {foundCount === STORY_CHAPTERS.length && (
            <div className="mt-2 text-[#c084fc] font-bold">
              اكتملت القصة! بركة القافلة تمنحك +10% دائمة على أسعار البيع.
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onContinue}
          className="mt-6 w-full py-3 rounded-md bg-[#a16207] hover:bg-[#ca8a04] text-[#1a130c] font-black text-sm cursor-pointer"
        >
          أغلق التابوت وتابع الحفر
        </button>
      </div>
    </div>
  );
};

interface JournalProps {
  found: number[];
  onClose: () => void;
}

export const CaveJournalModal: React.FC<JournalProps> = ({ found, onClose }) => {
  const [open, setOpen] = useState<number | null>(found[found.length - 1] ?? null);
  const current = open !== null && found.includes(open) ? getStoryChapter(open) : undefined;
  return (
    <div dir="rtl" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85">
      <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl overflow-hidden text-[#f5e6c8]" style={parchment}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#a16207]/40">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#fbbf24]" />
            <h2 className="text-lg font-black text-[#fbbf24]">مذكرات: {STORY_TITLE_AR}</h2>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded hover:bg-black/30 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col md:flex-row min-h-0 flex-1">
          <div className="md:w-56 shrink-0 p-3 space-y-1.5 border-b md:border-b-0 md:border-l border-[#a16207]/30">
            {STORY_CHAPTERS.map((c) => {
              const has = found.includes(c.chapter);
              return (
                <button
                  key={c.chapter}
                  type="button"
                  disabled={!has}
                  onClick={() => setOpen(c.chapter)}
                  className={`w-full text-right px-3 py-2 rounded text-xs font-bold flex items-center gap-2 ${
                    has
                      ? open === c.chapter
                        ? 'bg-[#a16207] text-[#1a130c] cursor-pointer'
                        : 'bg-black/25 hover:bg-black/40 cursor-pointer'
                      : 'bg-black/20 text-[#6b5a44] cursor-not-allowed'
                  }`}
                >
                  {has ? <Skull className="w-3.5 h-3.5 shrink-0" /> : <Lock className="w-3.5 h-3.5 shrink-0" />}
                  <span className="truncate">{has ? c.titleAr : `تابوت مجهول — المرحلة ${c.chapter}`}</span>
                </button>
              );
            })}
          </div>
          <div className="flex-1 p-5 overflow-y-auto casa-scroll text-sm leading-loose">
            {current ? (
              <>
                <h3 className="text-lg font-black text-[#fbbf24]">{current.titleAr}</h3>
                <div className="text-xs text-[#d6b98c] mb-3">{current.ownerAr}</div>
                {current.paragraphsAr.map((p, i) => (
                  <p key={i} className="mb-3">
                    {p}
                  </p>
                ))}
              </>
            ) : (
              <p className="text-[#d6b98c]">{STORY_INTRO_AR} ابحث عن التوابيت المدفونة في كل مرحلة — الماسح (G) يكشفها بلون بنفسجي.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
