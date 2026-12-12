import { Basket, CaretLeft } from '@phosphor-icons/react';

interface BrandHeaderProps {
  stepIndex: number; // 0..5
  totalSteps: number;
  stepTitle: string;
  onBack?: () => void;
}

export function BrandHeader({
  stepIndex,
  totalSteps,
  stepTitle,
  onBack,
}: BrandHeaderProps) {
  return (
    <header className="w-full pt-4 pb-3 lg:hidden">
      <div className="relative flex h-10 items-center justify-center mb-3">
        {onBack && stepIndex > 0 ? (
          <button
            type="button"
            onClick={onBack}
            aria-label="Назад к предыдущему шагу"
            className="absolute left-0 flex h-9 w-9 items-center justify-center rounded-full border border-[#E4E8E3] bg-white text-[#111614] transition-transform active:scale-95 hover:border-[#CDD5CD]"
          >
            <CaretLeft size={18} weight="bold" />
          </button>
        ) : null}

        <div className="flex items-center gap-2">
          <span
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#12372A] text-white"
            aria-hidden="true"
          >
            <Basket size={15} weight="bold" />
          </span>
          <span className="text-[19px] font-extrabold tracking-tight text-[#111614]">
            Korvik
          </span>
        </div>
      </div>

      {/* Sleek Nordic Pine progress bar */}
      <div
        className="flex gap-1.5 mb-2"
        role="progressbar"
        aria-valuenow={stepIndex + 1}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
      >
        {Array.from({ length: totalSteps }).map((_, idx) => {
          const filled = idx <= stepIndex;
          return (
            <div
              key={idx}
              className={`h-1 flex-1 rounded-full transition-colors duration-200 ${
                filled ? 'bg-[#12372A]' : 'bg-[#DCE2DB]'
              }`}
            />
          );
        })}
      </div>

      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="text-[#4E5954]">{stepTitle}</span>
        <span className="text-[#707C76] tabular-nums">
          Шаг {stepIndex + 1} из {totalSteps}
        </span>
      </div>
    </header>
  );
}
