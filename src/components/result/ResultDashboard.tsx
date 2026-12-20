import { useState } from 'react';
import {
  ArrowsClockwise,
  Basket,
  CalendarBlank,
  ListChecks,
  ShieldWarning,
  SlidersHorizontal,
  Sparkle,
  Tag,
} from '@phosphor-icons/react';
import type {
  CatalogData,
  MealPlanResult,
  MealType,
  QuizState,
  Recipe,
} from '@shared/types';
import { StoreBadge } from '../StoreBadge';
import { DiscountsTab } from './DiscountsTab';
import { MealPlanTab } from './MealPlanTab';
import { ShoppingListTab } from './ShoppingListTab';

interface ResultDashboardProps {
  plan: MealPlanResult;
  quiz: QuizState;
  catalog: CatalogData;
  checkedIds: string[];
  refreshing: boolean;
  onToggleChecked: (id: string) => void;
  onSwapMeal: (dayIndex: number, mealType: MealType, newRecipe: Recipe) => void;
  onRebuildPlan: () => void;
  onRefreshPrices: () => void;
  onEditQuiz: () => void;
  onEnableBatchAndRebuild: () => void;
}

type DashboardTab = 'menu' | 'shopping' | 'discounts';

export function ResultDashboard({
  plan,
  quiz,
  catalog,
  checkedIds,
  refreshing,
  onToggleChecked,
  onSwapMeal,
  onRebuildPlan,
  onRefreshPrices,
  onEditQuiz,
  onEnableBatchAndRebuild,
}: ResultDashboardProps) {
  const [tab, setTab] = useState<DashboardTab>('menu');
  const [singleStoreMode, setSingleStoreMode] = useState(false);

  const updatedLabel = (() => {
    try {
      return new Date(catalog.updatedAt).toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return 'недавно';
    }
  })();

  const activeTotalCost =
    singleStoreMode && plan.bestSingleStore
      ? plan.bestSingleStore.totalCostEur
      : plan.totalCostEur;

  const activeSavings =
    singleStoreMode && plan.bestSingleStore
      ? plan.bestSingleStore.savingsEur
      : plan.totalSavingsEur;

  const activeRemaining = Math.round((plan.budgetEur - activeTotalCost) * 100) / 100;
  const underBudget = activeRemaining >= 0;
  const budgetPct = Math.min(100, Math.round((activeTotalCost / Math.max(1, plan.budgetEur)) * 100));

  const activeStores =
    singleStoreMode && plan.bestSingleStore
      ? [plan.bestSingleStore.store]
      : quiz.stores;

  const activeCartCount =
    singleStoreMode && plan.bestSingleStore
      ? plan.bestSingleStore.items.length
      : plan.shoppingList.length;

  return (
    <div className="min-h-[100dvh] bg-[#F5F6F4] pb-16">
      {/* Sticky top navigation bar */}
      <header className="sticky top-0 z-30 border-b border-[#E4E8E3] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1040px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#12372A] text-white">
              <Basket size={17} weight="bold" />
            </span>
            <div>
              <span className="text-base font-extrabold tracking-tight text-[#111614]">
                Korvik
              </span>
              <p className="text-[11px] font-medium text-[#707C76]">
                Обновлено: {updatedLabel}
              </p>
            </div>
          </div>

          {/* Desktop centered tabs */}
          <nav
            className="hidden md:flex items-center gap-1 rounded-xl bg-[#ECEFE9] p-1"
            aria-label="Разделы результата"
          >
            <button
              type="button"
              onClick={() => setTab('menu')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === 'menu'
                  ? 'bg-white text-[#111614] shadow-2xs'
                  : 'text-[#4E5954] hover:text-[#111614]'
              }`}
            >
              <CalendarBlank size={15} weight="bold" />
              Меню ({plan.days.length} дн)
            </button>
            <button
              type="button"
              onClick={() => setTab('shopping')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === 'shopping'
                  ? 'bg-white text-[#111614] shadow-2xs'
                  : 'text-[#4E5954] hover:text-[#111614]'
              }`}
            >
              <ListChecks size={15} weight="bold" />
              Корзина ({activeCartCount})
            </button>
            <button
              type="button"
              onClick={() => setTab('discounts')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
                tab === 'discounts'
                  ? 'bg-white text-[#111614] shadow-2xs'
                  : 'text-[#4E5954] hover:text-[#111614]'
              }`}
            >
              <Tag size={15} weight="bold" />
              Скидки
            </button>
          </nav>

          {/* Compact actions */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onRefreshPrices}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E8E3] bg-white px-3 py-1.5 text-xs font-bold text-[#111614] transition-colors hover:border-[#CDD5CD] disabled:opacity-50"
            >
              <ArrowsClockwise
                size={14}
                weight="bold"
                className={refreshing ? 'animate-spin' : ''}
              />
              <span className="hidden sm:inline">
                {refreshing ? 'Обновляем...' : 'Обновить цены'}
              </span>
            </button>

            <button
              type="button"
              onClick={onRebuildPlan}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E4E8E3] bg-white px-3 py-1.5 text-xs font-bold text-[#111614] transition-colors hover:border-[#CDD5CD]"
            >
              <Sparkle size={14} weight="bold" className="text-[#16794B]" />
              <span>Другое меню</span>
            </button>

            <button
              type="button"
              onClick={onEditQuiz}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#ECEFE9] px-3 py-1.5 text-xs font-bold text-[#111614] transition-colors hover:bg-[#E1E6DE]"
            >
              <SlidersHorizontal size={14} weight="bold" />
              <span className="hidden sm:inline">Параметры</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1040px] px-4 pt-5 sm:px-6">
        {/* Deep Nordic Pine Budget Hero Banner */}
        <section className="rounded-2xl bg-[#12372A] p-5 text-white sm:p-6 mb-4">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold text-white/70">
                Итоговая корзина целых упаковок · {plan.servingsMultiplier} взр. порц.
              </p>
              <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
                <h1 className="text-4xl font-extrabold tracking-tight text-white">
                  {activeTotalCost.toFixed(2)} €
                </h1>
                <span className="text-sm font-semibold text-white/70">
                  из {plan.budgetEur.toFixed(0)} € на {quiz.days}{' '}
                  {quiz.days === 1 ? 'день' : quiz.days < 5 ? 'дня' : 'дней'}
                </span>
              </div>

              {/* Budget utilization bar */}
              <div className="mt-3 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${budgetPct}%`,
                    backgroundColor: underBudget ? '#52D18A' : '#F79009',
                  }}
                />
              </div>
            </div>

            {!underBudget && !quiz.cookForTwoDays ? (
              <button
                type="button"
                onClick={onEnableBatchAndRebuild}
                className="shrink-0 rounded-xl bg-[#52D18A] px-4 py-2.5 text-xs font-extrabold text-[#12372A] transition-transform active:scale-95 hover:bg-[#6BE09E]"
              >
                Готовить на 2 дня (дешевле)
              </button>
            ) : null}
          </div>

          <div className="mt-5 grid grid-cols-3 gap-3 border-t border-white/15 pt-4">
            <div>
              <p className="text-[11px] font-medium text-white/65">
                {underBudget ? 'Остаётся в бюджете' : 'Перерасход'}
              </p>
              <p
                className={`mt-0.5 text-base sm:text-lg font-extrabold tabular-nums ${
                  underBudget ? 'text-[#52D18A]' : 'text-[#FDB022]'
                }`}
              >
                {underBudget
                  ? `+${activeRemaining.toFixed(2)} €`
                  : `${Math.abs(activeRemaining).toFixed(2)} €`}
              </p>
            </div>

            <div className="border-l border-white/15 pl-3">
              <p className="text-[11px] font-medium text-white/65">
                Экономия на акциях
              </p>
              <p className="mt-0.5 text-base sm:text-lg font-extrabold text-white tabular-nums">
                {activeSavings > 0.05 ? `−${activeSavings.toFixed(2)} €` : '0.00 €'}
              </p>
            </div>

            <div className="border-l border-white/15 pl-3">
              <p className="text-[11px] font-medium text-white/65">
                Магазины
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                {activeStores.map((sid) => (
                  <StoreBadge key={sid} store={sid} size="xs" />
                ))}
              </div>
            </div>
          </div>
        </section>

        {plan.warningMessage ? (
          <p className="mb-4 rounded-xl bg-[#FEF0C7] px-4 py-2.5 text-xs font-semibold text-[#B54708]">
            {plan.warningMessage}
          </p>
        ) : null}

        {quiz.allergies.length > 0 ? (
          <div className="mb-4 flex items-center gap-2 text-xs font-medium text-[#4E5954]">
            <ShieldWarning size={15} weight="bold" className="shrink-0 text-[#12372A]" />
            <span>
              Аллергены исключены из подбора. Перед покупкой проверяйте состав на этикетке товара в магазине.
            </span>
          </div>
        ) : null}

        {/* Mobile segmented tabs */}
        <nav
          className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-[#E4E8E3] bg-white p-1 md:hidden"
          aria-label="Разделы результата"
        >
          <button
            type="button"
            onClick={() => setTab('menu')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              tab === 'menu'
                ? 'bg-[#12372A] text-white'
                : 'text-[#4E5954]'
            }`}
          >
            <CalendarBlank size={15} weight="bold" />
            <span>Меню ({plan.days.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('shopping')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              tab === 'shopping'
                ? 'bg-[#12372A] text-white'
                : 'text-[#4E5954]'
            }`}
          >
            <ListChecks size={15} weight="bold" />
            <span>Корзина ({activeCartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('discounts')}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
              tab === 'discounts'
                ? 'bg-[#12372A] text-white'
                : 'text-[#4E5954]'
            }`}
          >
            <Tag size={15} weight="bold" />
            <span>Скидки</span>
          </button>
        </nav>

        {/* Active tab content */}
        {tab === 'menu' ? (
          <MealPlanTab
            plan={plan}
            quiz={quiz}
            catalog={catalog}
            onSwapMeal={onSwapMeal}
          />
        ) : null}
        {tab === 'shopping' ? (
          <ShoppingListTab
            plan={plan}
            checkedIds={checkedIds}
            singleStoreMode={singleStoreMode}
            onChangeSingleStoreMode={setSingleStoreMode}
            onToggleChecked={onToggleChecked}
          />
        ) : null}
        {tab === 'discounts' ? (
          <DiscountsTab catalog={catalog} selectedStores={quiz.stores} />
        ) : null}
      </div>
    </div>
  );
}
