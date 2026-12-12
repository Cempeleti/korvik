import { Minus, Plus, Trash } from '@phosphor-icons/react';
import { getServingsMultiplier } from '@shared/planner';

interface StepHouseholdProps {
  adults: number;
  childrenAges: number[];
  onChangeAdults: (next: number) => void;
  onChangeChildren: (next: number[]) => void;
}

export function StepHousehold({
  adults,
  childrenAges,
  onChangeAdults,
  onChangeChildren,
}: StepHouseholdProps) {
  const hasChildren = childrenAges.length > 0;
  const totalPeople = adults + childrenAges.length;
  const mult = getServingsMultiplier({
    stores: ['rimi'],
    hasLoyaltyCards: true,
    adults,
    childrenAges,
    days: 5,
    meals: ['breakfast', 'lunch', 'dinner'],
    cookForTwoDays: true,
    budgetEur: 45,
    allergies: [],
    dislikes: [],
    customStopWords: [],
    pantryOwned: [],
  });

  const toggleKids = () => {
    if (hasChildren) {
      onChangeChildren([]);
    } else {
      onChangeChildren([6]);
    }
  };

  const updateChildAge = (idx: number, delta: number) => {
    const next = [...childrenAges];
    next[idx] = Math.min(17, Math.max(1, next[idx] + delta));
    onChangeChildren(next);
  };

  const removeChild = (idx: number) => {
    onChangeChildren(childrenAges.filter((_, i) => i !== idx));
  };

  const addChild = () => {
    if (childrenAges.length < 4) {
      onChangeChildren([...childrenAges, 8]);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#111614]">
          На сколько человек готовим?
        </h1>
        <p className="mt-2 text-sm font-medium text-[#4E5954]">
          От этого зависит вес продуктов и количество целых упаковок в корзине.
        </p>
      </div>

      {/* Adults stepper */}
      <div className="korvik-card px-5 py-6 text-center">
        <span className="text-xs font-semibold text-[#707C76]">
          Взрослые
        </span>

        <div className="mt-3 flex items-center justify-center gap-6">
          <button
            type="button"
            onClick={() => onChangeAdults(Math.max(1, adults - 1))}
            disabled={adults <= 1}
            aria-label="Уменьшить количество взрослых"
            className="flex h-13 w-13 items-center justify-center rounded-full bg-[#ECEFE9] text-[#111614] transition-transform active:scale-95 hover:bg-[#E1E6DE] disabled:opacity-35"
          >
            <Minus size={20} weight="bold" />
          </button>

          <span className="w-14 text-[52px] font-extrabold leading-none tracking-tight text-[#111614] tabular-nums">
            {adults}
          </span>

          <button
            type="button"
            onClick={() => onChangeAdults(Math.min(8, adults + 1))}
            disabled={adults >= 8}
            aria-label="Увеличить количество взрослых"
            className="flex h-13 w-13 items-center justify-center rounded-full bg-[#ECEFE9] text-[#111614] transition-transform active:scale-95 hover:bg-[#E1E6DE] disabled:opacity-35"
          >
            <Plus size={20} weight="bold" />
          </button>
        </div>

        <p className="mt-4 text-xs font-medium text-[#707C76] tabular-nums">
          Готовим на {totalPeople}{' '}
          {totalPeople === 1 ? 'человека' : 'человек'} · расчёт на {mult} взросл. порц.
        </p>
      </div>

      {/* Children toggle */}
      <div className="korvik-card overflow-hidden">
        <button
          type="button"
          onClick={toggleKids}
          aria-pressed={hasChildren}
          className="flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:bg-[#FAFBF9]"
        >
          <div>
            <p className="text-sm font-bold text-[#111614]">Есть дети?</p>
            <p className="mt-0.5 text-xs font-medium text-[#707C76]">
              Подстроим размер детских порций по возрасту
            </p>
          </div>
          <span
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              hasChildren ? 'bg-[#12372A]' : 'bg-[#D3DAD2]'
            }`}
          >
            <span
              className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-2xs transition-transform ${
                hasChildren ? 'translate-x-5.5' : 'translate-x-1'
              }`}
            />
          </span>
        </button>

        {hasChildren ? (
          <div className="border-t border-[#E4E8E3] bg-[#FAFBF9] px-4 py-3.5 space-y-3">
            {childrenAges.map((age, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2"
              >
                <span className="text-sm font-bold text-[#111614]">
                  Ребёнок {idx + 1}
                </span>
                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 rounded-full border border-[#E4E8E3] bg-white px-1.5 py-1">
                    <button
                      type="button"
                      onClick={() => updateChildAge(idx, -1)}
                      aria-label={`Уменьшить возраст ребёнка ${idx + 1}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ECEFE9] text-[#111614] hover:bg-[#E1E6DE]"
                    >
                      <Minus size={14} weight="bold" />
                    </button>
                    <span className="min-w-[54px] text-center text-xs font-bold text-[#111614] tabular-nums">
                      {age} {age === 1 ? 'год' : age < 5 ? 'года' : 'лет'}
                    </span>
                    <button
                      type="button"
                      onClick={() => updateChildAge(idx, 1)}
                      aria-label={`Увеличить возраст ребёнка ${idx + 1}`}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-[#ECEFE9] text-[#111614] hover:bg-[#E1E6DE]"
                    >
                      <Plus size={14} weight="bold" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeChild(idx)}
                    aria-label={`Удалить ребёнка ${idx + 1}`}
                    className="flex h-8 w-8 items-center justify-center rounded-full text-[#707C76] hover:bg-[#ECEFE9] hover:text-[#111614]"
                  >
                    <Trash size={15} weight="bold" />
                  </button>
                </div>
              </div>
            ))}

            {childrenAges.length < 4 ? (
              <button
                type="button"
                onClick={addChild}
                className="inline-flex items-center gap-1.5 pt-0.5 text-xs font-bold text-[#12372A] hover:underline"
              >
                <Plus size={14} weight="bold" />
                Добавить ребёнка
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
