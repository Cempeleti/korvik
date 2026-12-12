import { Check, Coffee, Cookie, Minus, Moon, Plus, Sun } from '@phosphor-icons/react';
import type { MealType } from '@shared/types';

interface StepMealsDaysProps {
  days: number;
  meals: MealType[];
  cookForTwoDays: boolean;
  onChangeDays: (days: number) => void;
  onToggleMeal: (meal: MealType) => void;
  onToggleBatch: () => void;
}

const DAY_PRESETS = [3, 5, 7, 10, 14];

const MEAL_ITEMS: { id: MealType; label: string; hint: string }[] = [
  { id: 'breakfast', label: 'Завтрак', hint: 'Каши, омлеты, творог, тосты' },
  { id: 'lunch', label: 'Обед', hint: 'Супы, горячие блюда и гарниры' },
  { id: 'dinner', label: 'Ужин', hint: 'Лёгкие и сытные вечерние блюда' },
  { id: 'snack', label: 'Перекус', hint: 'Фрукты, йогурты, быстрые тосты' },
];

function MealIcon({ meal }: { meal: MealType }) {
  if (meal === 'breakfast') return <Coffee size={18} weight="regular" />;
  if (meal === 'lunch') return <Sun size={18} weight="regular" />;
  if (meal === 'dinner') return <Moon size={18} weight="regular" />;
  return <Cookie size={18} weight="regular" />;
}

export function StepMealsDays({
  days,
  meals,
  cookForTwoDays,
  onChangeDays,
  onToggleMeal,
  onToggleBatch,
}: StepMealsDaysProps) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#111614]">
          На сколько дней и что готовим?
        </h1>
        <p className="mt-2 text-sm font-medium text-[#4E5954]">
          Отметь нужные приёмы пищи — лишнее не попадёт в корзину.
        </p>
      </div>

      {/* Days selector */}
      <div className="korvik-card p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-xs font-bold text-[#4E5954]">
            Горизонт планирования
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onChangeDays(Math.max(1, days - 1))}
              disabled={days <= 1}
              aria-label="Уменьшить количество дней"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ECEFE9] text-[#111614] hover:bg-[#E1E6DE] disabled:opacity-35"
            >
              <Minus size={14} weight="bold" />
            </button>
            <span className="min-w-[68px] text-center text-sm font-extrabold text-[#111614] tabular-nums">
              {days} {days === 1 ? 'день' : days < 5 ? 'дня' : 'дней'}
            </span>
            <button
              type="button"
              onClick={() => onChangeDays(Math.min(14, days + 1))}
              disabled={days >= 14}
              aria-label="Увеличить количество дней"
              className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ECEFE9] text-[#111614] hover:bg-[#E1E6DE] disabled:opacity-35"
            >
              <Plus size={14} weight="bold" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2">
          {DAY_PRESETS.map((preset) => {
            const active = days === preset;
            return (
              <button
                key={preset}
                type="button"
                onClick={() => onChangeDays(preset)}
                className={`rounded-xl py-2 text-xs font-bold tabular-nums transition-colors ${
                  active
                    ? 'bg-[#12372A] text-white'
                    : 'bg-[#F5F6F4] text-[#4E5954] border border-[#E4E8E3] hover:border-[#CDD5CD]'
                }`}
              >
                {preset} дн
              </button>
            );
          })}
        </div>
      </div>

      {/* Meal checkboxes — clean monochrome icons, zero pastel boxes */}
      <div className="korvik-card divide-y divide-[#ECEFE9] overflow-hidden">
        {MEAL_ITEMS.map((item) => {
          const checked = meals.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onToggleMeal(item.id)}
              aria-pressed={checked}
              className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#FAFBF9]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className={checked ? 'text-[#12372A]' : 'text-[#707C76]'}>
                  <MealIcon meal={item.id} />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-[#111614]">
                    {item.label}
                  </p>
                  <p className="text-xs font-medium text-[#707C76] truncate">
                    {item.hint}
                  </p>
                </div>
              </div>

              <span
                className={`flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  checked
                    ? 'border-[#12372A] bg-[#12372A] text-white'
                    : 'border-[#CDD5CD] bg-[#F5F6F4] text-transparent'
                }`}
              >
                <Check size={13} weight="bold" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Batch cooking toggle */}
      <button
        type="button"
        onClick={onToggleBatch}
        aria-pressed={cookForTwoDays}
        className="korvik-card flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:border-[#CDD5CD]"
      >
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#111614]">
            Готовить обед и ужин на 2 дня
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#707C76]">
            Меньше времени у плиты и выгоднее за счёт крупных упаковок
          </p>
        </div>

        <span
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
            cookForTwoDays ? 'bg-[#12372A]' : 'bg-[#D3DAD2]'
          }`}
        >
          <span
            className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-2xs transition-transform ${
              cookForTwoDays ? 'translate-x-5.5' : 'translate-x-1'
            }`}
          />
        </span>
      </button>
    </div>
  );
}
