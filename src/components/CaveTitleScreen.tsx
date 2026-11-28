import React from 'react';
import { Compass, Pickaxe, Volume2, VolumeX } from 'lucide-react';

interface CaveTitleScreenProps {
  muted: boolean;
  hasSave: boolean;
  level: number;
  storyFound: number;
  onStart: () => void;
  onNewGame: () => void;
  onToggleMute: () => void;
}

export const CaveTitleScreen: React.FC<CaveTitleScreenProps> = ({
  muted,
  hasSave,
  level,
  storyFound,
  onStart,
  onNewGame,
  onToggleMute,
}) => {
  return (
    <div dir="rtl" className="fixed inset-0 z-20 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Edge gradient on right side (RTL) leaving 3D cave shaft clearly visible */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(-95deg, rgba(8,10,16,0.88) 0%, rgba(8,10,16,0.5) 45%, rgba(8,10,16,0.1) 100%)',
        }}
      />

      {/* Top Row */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-[#0e131d]/92 border border-[#38bdf8]/40 text-xs font-bold text-[#bae6fd]">
          <Compass className="w-4 h-4 text-[#38bdf8]" />
          <span>مغامرة حفر 3D من المنظور الأول</span>
        </div>

        <button
          type="button"
          onClick={onToggleMute}
          className="pointer-events-auto inline-flex items-center gap-2 px-3 py-2 bg-[#0e131d]/92 hover:bg-[#1a2333] border border-[#38bdf8]/40 text-xs font-semibold text-[#e0f2fe] cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#f87171]" /> : <Volume2 className="w-4 h-4 text-[#38bdf8]" />}
          <span>{muted ? 'الصوت مكتوم' : 'الصوت مفعّل'}</span>
        </button>
      </div>

      {/* Hero Title Lockup */}
      <div className="relative z-10 max-w-xl my-auto">
        <svg
          viewBox="0 0 520 190"
          style={{ direction: 'ltr' }}
          className="w-full max-w-[500px] h-auto mb-4 drop-shadow-[0_6px_22px_rgba(0,0,0,0.8)]"
          aria-label="كهف الجوهرة الأسطورية"
        >
          {/* Radiant Legendary Gem Crest */}
          <g transform="translate(462, 62)">
            <polygon
              points="0,-42 32,-10 20,38 -20,38 -32,-10"
              fill="#0ea5e9"
              fillOpacity="0.24"
              stroke="#38bdf8"
              strokeWidth="2.5"
            />
            <polygon
              points="0,-28 20,-6 12,24 -12,24 -20,-6"
              fill="#38bdf8"
              fillOpacity="0.45"
              stroke="#fef08a"
              strokeWidth="1.8"
            />
            <polygon points="0,-16 10,0 0,14 -10,0" fill="#fef08a" />
          </g>

          <text
            x="408"
            y="42"
            fill="#38bdf8"
            fontSize="16"
            fontWeight="700"
            textAnchor="end"
            letterSpacing="1"
          >
            رحلة الأعماق والمناجم
          </text>

          <text
            x="408"
            y="102"
            fill="#f8fafc"
            fontSize="44"
            fontWeight="900"
            textAnchor="end"
          >
            كهف الجوهرة
          </text>
          <text
            x="408"
            y="152"
            fill="#fbbf24"
            fontSize="46"
            fontWeight="900"
            textAnchor="end"
          >
            الأسطورية
          </text>

          <line x1="120" y1="170" x2="408" y2="170" stroke="#38bdf8" strokeWidth="2" strokeOpacity="0.5" />
        </svg>

        <p className="text-[#cbd5e1] text-sm md:text-base leading-relaxed max-w-md mb-6">
          خمس مراحل تزداد عمقاً وخطورة. استخرج النحاس والذهب والزمرد والياقوت والجمشت والصفير والألماس،
          بعها في آلة البيع وطوّر معداتك في آلة التطوير، واحذر برك الحمم. وفي الطريق… ابحث عن توابيت
          قافلة سليم المفقودة لتكشف سر لعنة الجبل.
        </p>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStart}
            className="pointer-events-auto inline-flex items-center gap-3 px-8 py-4 rounded-lg bg-[#fbbf24] hover:bg-[#fcd34d] text-[#0f172a] font-black text-base shadow-xl transition-colors cursor-pointer"
          >
            <Pickaxe className="w-5 h-5" />
            <span>{hasSave ? `متابعة — المرحلة ${level}` : 'ابدأ الحفر الآن'}</span>
          </button>
          {hasSave && (
            <button
              type="button"
              onClick={onNewGame}
              className="pointer-events-auto px-5 py-4 rounded-lg bg-[#0e131d]/92 hover:bg-[#1a2333] border border-[#38bdf8]/40 text-sm font-bold text-[#e0f2fe] cursor-pointer"
            >
              لعبة جديدة
            </button>
          )}
        </div>
        {hasSave && (
          <div className="mt-3 text-xs text-[#c4b5fd]">توابيت القافلة المكتشفة: {storyFound}/5</div>
        )}
      </div>

      {/* Single Flat Controls Hint */}
      <div className="relative z-10 text-xs text-[#cbd5e1] bg-[#0b0f17]/88 border border-[#38bdf8]/25 rounded-md px-4 py-2.5 self-start">
        <span>WASD حركة · الماوس للنظر · كليك للحفر · Space قفز · E استخدام الآلة · F شعلة · R سلم · X ديناميت · C علاج · G ماسح · B حجر العودة</span>
      </div>
    </div>
  );
};
