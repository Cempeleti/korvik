import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { Basket, Check, ShieldCheck, Tag } from '@phosphor-icons/react';

interface InterstitialCalcProps {
  onDone: () => void;
}

const STAGES = [
  { label: 'Сверяем скидки в Rimi, Maxima и Coop', icon: Tag },
  { label: 'Исключаем аллергены и стоп-продукты', icon: ShieldCheck },
  { label: 'Считаем целые упаковки под твой бюджет', icon: Basket },
];

export function InterstitialCalc({ onDone }: InterstitialCalcProps) {
  const [stageIdx, setStageIdx] = useState(0);

  useEffect(() => {
    const t1 = window.setTimeout(() => setStageIdx(1), 450);
    const t2 = window.setTimeout(() => setStageIdx(2), 950);
    const t3 = window.setTimeout(() => onDone(), 1500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onDone]);

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-[440px] flex-col items-center justify-center px-6 py-10 text-center">
      <motion.div
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
        className="flex h-20 w-20 items-center justify-center rounded-2xl bg-[#12372A] text-white shadow-lg"
      >
        <Basket size={36} weight="bold" />
      </motion.div>

      <h2 className="mt-6 text-2xl font-extrabold tracking-tight text-[#111614]">
        Собираем твой рацион…
      </h2>
      <p className="mt-1.5 text-sm font-medium text-[#4E5954]">
        Подбираем рецепты под цены и акции недели
      </p>

      <div className="mt-7 w-full space-y-2.5 text-left">
        {STAGES.map((st, idx) => {
          const Icon = st.icon;
          const completed = idx < stageIdx;
          const active = idx === stageIdx;
          return (
            <div
              key={st.label}
              className={`flex items-center gap-3 rounded-2xl border px-4 py-3 transition-all duration-200 ${
                completed
                  ? 'border-[#BCE7CE] bg-[#E1F5EA] text-[#16794B]'
                  : active
                    ? 'border-[#12372A] bg-white text-[#111614]'
                    : 'border-[#E4E8E3] bg-white/70 text-[#707C76]'
              }`}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/90">
                {completed ? <Check size={14} weight="bold" /> : <Icon size={15} weight="bold" />}
              </span>
              <span className="text-xs font-bold">{st.label}</span>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onDone}
        className="mt-6 text-xs font-bold text-[#707C76] underline-offset-4 hover:text-[#111614] hover:underline"
      >
        Показать сразу
      </button>
    </div>
  );
}
