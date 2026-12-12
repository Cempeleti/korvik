import { useState } from 'react';
import {
  ArrowsClockwise,
  Clock,
  CookingPot,
  Fire,
  Tag,
  X,
} from '@phosphor-icons/react';
import { INGREDIENT_MAP } from '@shared/ingredients';
import { getDishAlternatives, resolveCheapestProduct } from '@shared/planner';
import type {
  CatalogData,
  DishAlternative,
  MealPlanResult,
  MealType,
  PlannedMeal,
  QuizState,
  Recipe,
} from '@shared/types';
import { StorePill } from '../StoreBadge';

interface MealPlanTabProps {
  plan: MealPlanResult;
  quiz: QuizState;
  catalog: CatalogData;
  onSwapMeal: (dayIndex: number, mealType: MealType, newRecipe: Recipe) => void;
}

const MEAL_LABELS: Record<MealType, string> = {
  breakfast: 'Завтрак',
  lunch: 'Обед',
  dinner: 'Ужин',
  snack: 'Перекус',
};

function formatAmount(amount: number, unit: 'g' | 'ml' | 'pcs'): string {
  const rounded = unit === 'pcs' ? Math.max(1, Math.round(amount)) : Math.round(amount);
  if (unit === 'g') return `${rounded} г`;
  if (unit === 'ml') return `${rounded} мл`;
  return `${rounded} шт`;
}

export function MealPlanTab({ plan, quiz, catalog, onSwapMeal }: MealPlanTabProps) {
  const [activeDay, setActiveDay] = useState(0);
  const [openRecipeMeal, setOpenRecipeMeal] = useState<PlannedMeal | null>(null);
  const [swapTarget, setSwapTarget] = useState<{
    meal: PlannedMeal;
    alternatives: DishAlternative[];
  } | null>(null);

  const currentDay = plan.days[activeDay] ?? plan.days[0];
  if (!currentDay) {
    return (
      <div className="korvik-card p-6 text-center text-sm text-[#4E5954]">
        Не удалось подобрать блюда. Попробуйте смягчить фильтры ограничений.
      </div>
    );
  }

  const openSwapModal = (meal: PlannedMeal) => {
    const alts = getDishAlternatives(plan, meal.dayIndex, meal.mealType, quiz, catalog);
    setSwapTarget({ meal, alternatives: alts });
  };

  return (
    <div className="space-y-4">
      {/* Day selector + kcal summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-0.5">
          {plan.days.map((d) => {
            const active = d.dayIndex === currentDay.dayIndex;
            return (
              <button
                key={d.dayIndex}
                type="button"
                onClick={() => setActiveDay(d.dayIndex)}
                className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition-colors tabular-nums ${
                  active
                    ? 'bg-[#12372A] text-white'
                    : 'border border-[#E4E8E3] bg-white text-[#4E5954] hover:border-[#CDD5CD] hover:text-[#111614]'
                }`}
              >
                {d.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#4E5954] tabular-nums">
          <Fire size={14} weight="fill" className="text-[#16794B]" />
          <span>~{currentDay.totalKcal} ккал / порция</span>
        </div>
      </div>

      {/* Editorial meal cards */}
      <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
        {currentDay.meals.map((meal) => (
          <article
            key={`${meal.dayIndex}-${meal.mealType}`}
            className="korvik-card flex flex-col justify-between p-5"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#4E5954]">
                  <span className="font-bold text-[#12372A]">
                    {MEAL_LABELS[meal.mealType]}
                  </span>
                  <span className="text-[#CDD5CD]">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums text-[#707C76]">
                    <Clock size={13} weight="regular" />
                    {meal.isLeftover ? 'Разогреть 5 мин' : `${meal.recipe.cookMinutes} мин`}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {meal.isLeftover ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#ECEFE9] px-2 py-0.5 text-[11px] font-bold text-[#111614]">
                      <CookingPot size={12} weight="bold" />
                      Со вчера
                    </span>
                  ) : null}

                  {meal.hasDiscountedIngredient ? (
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#E1F5EA] px-2 py-0.5 text-[11px] font-bold text-[#16794B]">
                      <Tag size={11} weight="fill" />
                      Акция
                    </span>
                  ) : null}
                </div>
              </div>

              <h3 className="mt-2.5 text-[17px] font-extrabold leading-snug text-[#111614]">
                {meal.recipe.title}
              </h3>

              <p className="mt-2 text-xs font-medium text-[#707C76] tabular-nums">
                {meal.recipe.kcal} ккал · Белки {meal.recipe.protein} г · Жиры {meal.recipe.fat} г · Углеводы {meal.recipe.carbs} г
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#ECEFE9] pt-3.5">
              <button
                type="button"
                onClick={() => setOpenRecipeMeal(meal)}
                className="rounded-xl bg-[#ECEFE9] px-3.5 py-2 text-xs font-bold text-[#111614] transition-colors hover:bg-[#E1E6DE]"
              >
                Открыть рецепт
              </button>

              <button
                type="button"
                onClick={() => openSwapModal(meal)}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-[#4E5954] transition-colors hover:bg-[#F5F6F4] hover:text-[#111614]"
              >
                <ArrowsClockwise size={14} weight="bold" />
                Заменить
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Recipe slide-over drawer (right on desktop, bottom sheet on mobile) */}
      {openRecipeMeal ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/35 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label={openRecipeMeal.recipe.title}
        >
          <div className="max-h-[90dvh] sm:max-h-none w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-none sm:rounded-l-3xl bg-white p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#16794B]">
                  {MEAL_LABELS[openRecipeMeal.mealType]} · День {openRecipeMeal.dayIndex + 1}
                </p>
                <h3 className="mt-1 text-xl font-extrabold leading-snug text-[#111614]">
                  {openRecipeMeal.recipe.title}
                </h3>
                <p className="mt-1 text-xs font-medium text-[#707C76] tabular-nums">
                  Порций: {openRecipeMeal.servingsMultiplier} · {openRecipeMeal.recipe.cookMinutes} мин · {openRecipeMeal.recipe.kcal} ккал/порц.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenRecipeMeal(null)}
                aria-label="Закрыть рецепт"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#ECEFE9] text-[#111614] hover:bg-[#E1E6DE]"
              >
                <X size={17} weight="bold" />
              </button>
            </div>

            <div className="mt-5 rounded-2xl border border-[#E4E8E3] bg-[#F5F6F4] p-4">
              <p className="text-xs font-bold text-[#4E5954] mb-2.5">
                Ингредиенты на {openRecipeMeal.servingsMultiplier} порц.
              </p>
              <ul className="divide-y divide-[#E4E8E3] text-sm">
                {openRecipeMeal.recipe.ingredients.map((ing) => {
                  const def = INGREDIENT_MAP[ing.ingredientId];
                  const prod = resolveCheapestProduct(
                    ing.ingredientId,
                    quiz.stores,
                    catalog,
                    quiz.hasLoyaltyCards,
                  );
                  const qty = ing.amount * openRecipeMeal.servingsMultiplier;
                  return (
                    <li
                      key={ing.ingredientId}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-[#111614] truncate">{def.nameRu}</p>
                        {!quiz.pantryOwned.includes(ing.ingredientId) ? (
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#4E5954]">
                            <StorePill store={prod.store} />
                            {prod.isOnSale ? (
                              <span className="font-bold text-[#16794B] tabular-nums">
                                {prod.discountPct > 0 ? `−${prod.discountPct}%` : 'Акция'}
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-[#707C76]">
                            Есть дома
                          </span>
                        )}
                      </div>
                      <span className="shrink-0 font-extrabold text-[#111614] tabular-nums">
                        {formatAmount(qty, def.baseUnit)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="mt-5">
              <p className="text-xs font-bold text-[#4E5954] mb-3">
                Приготовление
              </p>
              <ol className="space-y-3 text-sm text-[#111614]">
                {openRecipeMeal.recipe.steps.map((step, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#12372A] text-xs font-bold text-white tabular-nums">
                      {i + 1}
                    </span>
                    <span className="leading-relaxed text-[#111614]">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      ) : null}

      {/* 1-click dish swap slide-over / bottom sheet */}
      {swapTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end bg-black/35 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Заменить блюдо"
        >
          <div className="max-h-[85dvh] sm:max-h-none w-full sm:max-w-md overflow-y-auto rounded-t-3xl sm:rounded-none sm:rounded-l-3xl bg-[#F5F6F4] p-5 sm:p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-[#4E5954]">
                  Замена · {MEAL_LABELS[swapTarget.meal.mealType]} (День {swapTarget.meal.dayIndex + 1})
                </p>
                <h3 className="mt-1 text-lg font-extrabold text-[#111614]">
                  Вместо: {swapTarget.meal.recipe.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                aria-label="Закрыть выбор замены"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white border border-[#E4E8E3] text-[#111614]"
              >
                <X size={17} weight="bold" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {swapTarget.alternatives.length === 0 ? (
                <p className="korvik-card p-4 text-sm text-[#4E5954]">
                  Других безопасных блюд для этого приёма пищи с текущими ограничениями нет.
                </p>
              ) : (
                swapTarget.alternatives.map((alt) => (
                  <button
                    key={alt.recipe.id}
                    type="button"
                    onClick={() => {
                      onSwapMeal(swapTarget.meal.dayIndex, swapTarget.meal.mealType, alt.recipe);
                      setSwapTarget(null);
                    }}
                    className="korvik-tile flex w-full items-center justify-between gap-3 p-4 text-left hover:border-[#12372A]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#111614]">
                        {alt.recipe.title}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#707C76] tabular-nums">
                        <span>{alt.recipe.cookMinutes} мин · {alt.recipe.kcal} ккал</span>
                        {alt.usesDiscount ? (
                          <span className="font-bold text-[#16794B]">
                            Со скидкой
                          </span>
                        ) : null}
                        {alt.sharedIngredientsCount > 0 ? (
                          <span>
                            +{alt.sharedIngredientsCount} общ. продукт.
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <span
                        className={`inline-block rounded-md px-2 py-0.5 text-xs font-extrabold ${
                          alt.deltaEur <= 0
                            ? 'bg-[#E1F5EA] text-[#16794B]'
                            : 'bg-[#FEF0C7] text-[#B54708]'
                        }`}
                      >
                        {alt.deltaEur <= 0
                          ? `${alt.deltaEur.toFixed(2)} €`
                          : `+${alt.deltaEur.toFixed(2)} €`}
                      </span>
                      <p className="mt-0.5 text-[10px] font-medium text-[#707C76]">
                        итого {alt.newTotalCostEur.toFixed(2)} €
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
