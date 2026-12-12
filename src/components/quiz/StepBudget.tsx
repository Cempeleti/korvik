import { useState, type CSSProperties } from 'react';
import { CheckCircle, PencilSimple, WarningCircle } from '@phosphor-icons/react';
import { getDefaultBudgetEstimate, getServingsMultiplier } from '@shared/planner';
import type { MealType } from '@shared/types';

interface StepBudgetProps {
  budgetEur: number;
  adults: number;
  childrenAges: number[];
  days: number;
  meals: MealType[];
  onChangeBudget: (eur: number) => void;
}

export function StepBudget({
  budgetEur,
  adults,
  childrenAges,
  days,
  meals,
  onChangeBudget,
}: StepBudgetProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(budgetEur));

  const mult = getServingsMultiplier({
    stores: ['rimi'],
    hasLoyaltyCards: true,
    adults,
    childrenAges,
    days,
    meals,
    cookForTwoDays: true,
    budgetEur,
    allergies: [],
    dislikes: [],
    customStopWords: [],
    pantryOwned: [],
  });

  const recommended = getDefaultBudgetEstimate({ adults, childrenAges, days, meals });
  const minSlider = Math.max(10, Math.round(recommended * 0.45));
  const maxSlider = Math.max(80, Math.round(recommended * 2.5));
  const clamped = Math.min(maxSlider, Math.max(minSlider, budgetEur));
  const pct = ((clamped - minSlider) / Math.max(1, maxSlider - minSlider)) * 100;
  const perPersonPerDay = budgetEur / Math.max(1, mult * days);

  const tier =
    budgetEur < recommended * 0.65
      ? {
          tone: 'tight' as const,
          headline: 'Режим строгой экономии',
          sub: `Базовый ориентир на ${days} дн. — около ${recommended} €. Сделаем упор на крупы, яйца, курицу и акции.`,
        }
      : budgetEur <= recommended * 1.25
        ? {
            tone: 'good' as const,
            headline: 'Сбалансированный бюджет',
            sub: `Хватит на мясо, рыбу, молочные продукты, овощи и фрукты по скидкам выбранных сетей.`,
          }
        : {
            tone: 'good' as const,
            headline: 'Комфортный бюджет с запасом',
            sub: `Можно включать лосось, говядину, свежие ягоды и не ограничиваться только акциями.`,
          };

  const commitDraft = () => {
    const parsed = parseInt(draft.replace(/[^\d]/g, ''), 10);
    if (Number.isFinite(parsed) && parsed >= 5) {
      onChangeBudget(Math.min(500, parsed));
    }
    setEditing(false);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#111614]">
          Сколько готовы потратить за {days}{' '}
          {days === 1 ? 'день' : days < 5 ? 'дня' : 'дней'}?
        </h1>
        <p className="mt-2 text-sm font-medium text-[#4E5954]">
          Считаем по реальным ценам целых упаковок в магазинах Эстонии.
        </p>
      </div>

      <div className="korvik-card px-5 py-6 text-center">
        {editing ? (
          <div className="flex items-center justify-center gap-2">
            <input
              type="number"
              min={5}
              max={500}
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commitDraft}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitDraft();
              }}
              aria-label="Бюджет в евро"
              className="w-32 rounded-xl border-2 border-[#12372A] bg-[#F5F6F4] px-3 py-1.5 text-center text-4xl font-extrabold text-[#111614] tabular-nums outline-none"
            />
            <span className="text-3xl font-extrabold text-[#12372A]">€</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(String(budgetEur));
              setEditing(true);
            }}
            className="group inline-flex items-center gap-2 border-b-2 border-dashed border-[#CDD5CD] pb-1"
            aria-label="Изменить бюджет вручную"
          >
            <span className="text-[52px] font-extrabold leading-none tracking-tight text-[#111614] tabular-nums">
              {budgetEur} €
            </span>
            <PencilSimple
              size={19}
              weight="bold"
              className="text-[#707C76] transition-colors group-hover:text-[#12372A]"
            />
          </button>
        )}

        <p className="mt-2.5 text-xs font-semibold text-[#4E5954] tabular-nums">
          ≈ {perPersonPerDay.toFixed(2)} € на человека в день
        </p>

        <div className="mt-6">
          <input
            type="range"
            min={minSlider}
            max={maxSlider}
            step={1}
            value={clamped}
            onChange={(e) => onChangeBudget(Number(e.target.value))}
            aria-label="Ползунок бюджета в евро"
            style={{ '--slider-pct': `${pct}%` } as CSSProperties}
            className="korvik-slider"
          />
          <div className="mt-2.5 flex items-center justify-between text-xs font-semibold text-[#707C76] tabular-nums">
            <span>{minSlider} €</span>
            <span>Ориентир: {recommended} €</span>
            <span>{maxSlider} €+</span>
          </div>
        </div>
      </div>

      <div
        className={`flex items-start gap-3 rounded-2xl px-4 py-3.5 ${
          tier.tone === 'good'
            ? 'bg-[#E1F5EA] text-[#16794B]'
            : 'bg-[#FEF0C7] text-[#B54708]'
        }`}
      >
        <span className="mt-0.5 shrink-0">
          {tier.tone === 'good' ? (
            <CheckCircle size={20} weight="fill" />
          ) : (
            <WarningCircle size={20} weight="fill" />
          )}
        </span>
        <div>
          <p className="text-sm font-bold">{tier.headline}</p>
          <p className="mt-0.5 text-xs font-medium opacity-90">{tier.sub}</p>
        </div>
      </div>
    </div>
  );
}
