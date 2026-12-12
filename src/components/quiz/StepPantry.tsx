import { Check } from '@phosphor-icons/react';
import { PANTRY_OPTIONS } from '@shared/ingredients';
import type { IngredientId } from '@shared/types';

interface StepPantryProps {
  pantryOwned: IngredientId[];
  onTogglePantry: (id: IngredientId) => void;
}

export function StepPantry({ pantryOwned, onTogglePantry }: StepPantryProps) {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#111614]">
          Что уже есть дома на кухне?
        </h1>
        <p className="mt-2 text-sm font-medium text-[#4E5954]">
          Отмеченные базовые продукты не включаем в сумму закупки.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {PANTRY_OPTIONS.map((item) => {
          const owned = pantryOwned.includes(item.id);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTogglePantry(item.id)}
              aria-pressed={owned}
              className={`korvik-tile flex items-center justify-between gap-3 px-4 py-3.5 text-left ${
                owned ? 'korvik-tile-selected' : ''
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[#111614] truncate">
                  {item.label}
                </p>
                <p className="text-xs font-medium text-[#707C76] truncate">
                  {item.hint}
                </p>
              </div>
              <span
                className={`flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  owned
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

      <p className="text-xs font-medium text-[#707C76]">
        Дальше сразу покажем готовое меню по дням, рецепты и список покупок со скидками — без регистрации.
      </p>
    </div>
  );
}
