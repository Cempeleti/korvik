import { useState } from 'react';
import { ArrowSquareOut, Check, ShoppingBag } from '@phosphor-icons/react';
import { DEPARTMENT_LABELS, INGREDIENT_MAP, STORE_META } from '@shared/ingredients';
import type { MealPlanResult, ShoppingItem, StoreId } from '@shared/types';
import { StoreBadge } from '../StoreBadge';

interface ShoppingListTabProps {
  plan: MealPlanResult;
  checkedIds: string[];
  singleStoreMode: boolean;
  onChangeSingleStoreMode: (single: boolean) => void;
  onToggleChecked: (id: string) => void;
}

function formatQty(amount: number, unit: 'g' | 'ml' | 'pcs'): string {
  if (unit === 'g') {
    return amount >= 1000 ? `${(amount / 1000).toFixed(2).replace(/\.00$/, '')} кг` : `${amount} г`;
  }
  if (unit === 'ml') {
    return amount >= 1000 ? `${(amount / 1000).toFixed(2).replace(/\.00$/, '')} л` : `${amount} мл`;
  }
  return `${amount} шт`;
}

export function ShoppingListTab({
  plan,
  checkedIds,
  singleStoreMode,
  onChangeSingleStoreMode,
  onToggleChecked,
}: ShoppingListTabProps) {
  const [onlyRemaining, setOnlyRemaining] = useState(false);
  const activeItems: ShoppingItem[] =
    singleStoreMode && plan.bestSingleStore
      ? plan.bestSingleStore.items
      : plan.shoppingList;

  const activeTotal =
    singleStoreMode && plan.bestSingleStore
      ? plan.bestSingleStore.totalCostEur
      : plan.totalCostEur;

  const singleDiff = plan.bestSingleStore
    ? Math.max(0, plan.bestSingleStore.totalCostEur - plan.totalCostEur)
    : 0;

  const checkedSet = new Set(checkedIds);
  const remainingItems = activeItems.filter((item) => !checkedSet.has(item.id));
  const doneCount = activeItems.length - remainingItems.length;
  const visibleItems = onlyRemaining ? remainingItems : activeItems;
  const visibleTotal = onlyRemaining
    ? remainingItems.reduce((sum, item) => sum + item.totalPriceEur, 0)
    : activeTotal;

  const byStore = new Map<StoreId, ShoppingItem[]>();
  for (const item of visibleItems) {
    const arr = byStore.get(item.store) ?? [];
    arr.push(item);
    byStore.set(item.store, arr);
  }

  return (
    <div className="space-y-4">
      {/* Split vs 1-store toggle */}
      {plan.singleStoreOptions.length > 1 && plan.bestSingleStore ? (
        <div className="korvik-card flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <StoreBadge store={plan.bestSingleStore.store} size="md" />
            <div>
              <p className="text-sm font-bold text-[#111614]">
                {singleStoreMode
                  ? `Всё в одном магазине: ${STORE_META[plan.bestSingleStore.store].name}`
                  : 'Максимум экономии по выбранным сетям'}
              </p>
              <p className="text-xs font-medium text-[#707C76] tabular-nums">
                {singleStoreMode
                  ? `Дороже на ${singleDiff.toFixed(2)} €, зато один поход`
                  : `В одном ${STORE_META[plan.bestSingleStore.store].name} вышло бы ${plan.bestSingleStore.totalCostEur.toFixed(2)} €`}
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl bg-[#ECEFE9] p-1 self-start sm:self-auto">
            <button
              type="button"
              onClick={() => onChangeSingleStoreMode(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors tabular-nums ${
                !singleStoreMode
                  ? 'bg-white text-[#111614] shadow-2xs'
                  : 'text-[#4E5954]'
              }`}
            >
              Выгоднее ({plan.totalCostEur.toFixed(2)} €)
            </button>
            <button
              type="button"
              onClick={() => onChangeSingleStoreMode(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors tabular-nums ${
                singleStoreMode
                  ? 'bg-white text-[#111614] shadow-2xs'
                  : 'text-[#4E5954]'
              }`}
            >
              1 магазин ({plan.bestSingleStore.totalCostEur.toFixed(2)} €)
            </button>
          </div>
        </div>
      ) : null}

      {/* Shopping progress */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-1 text-xs font-bold text-[#4E5954] tabular-nums">
        <span role="status" className="inline-flex items-center gap-1.5">
          <ShoppingBag size={15} weight="bold" className="text-[#12372A]" />
          Куплено {doneCount} из {activeItems.length} позиций
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E4E8E3] bg-white px-2.5 py-2 text-[#111614]">
            <input
              type="checkbox"
              checked={onlyRemaining}
              onChange={(event) => setOnlyRemaining(event.target.checked)}
              className="h-4 w-4 accent-[#12372A]"
            />
            Осталось купить
          </label>
          <span className="text-[#111614]">
            {onlyRemaining ? 'Остаток' : 'Итого'} {visibleTotal.toFixed(2)} €
          </span>
        </div>
      </div>

      {visibleItems.length === 0 ? (
        <p className="korvik-card p-6 text-center text-sm text-[#4E5954]">
          {activeItems.length > 0 ? 'Все позиции куплены.' : 'Список покупок пуст.'}
        </p>
      ) : null}

      {/* Grouped store cards with real PNG logos */}
      {Array.from(byStore.entries()).map(([storeId, items]) => {
        const meta = STORE_META[storeId];
        const storeTotal = items.reduce((s, i) => s + i.totalPriceEur, 0);
        return (
          <div key={storeId} className="korvik-card overflow-hidden">
            <div className="flex items-center justify-between border-b border-[#E4E8E3] bg-[#FAFBF9] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <StoreBadge store={storeId} size="sm" />
                <span className="text-sm font-extrabold text-[#111614]">
                  {meta.name}
                </span>
                <span className="text-xs font-medium text-[#707C76] tabular-nums">
                  · {items.length} поз.
                </span>
              </div>
              <span className="text-sm font-extrabold text-[#111614] tabular-nums">
                {storeTotal.toFixed(2)} €
              </span>
            </div>

            <ul className="divide-y divide-[#ECEFE9]">
              {items.map((item) => {
                const checked = checkedSet.has(item.id);
                const def = INGREDIENT_MAP[item.ingredientId];
                const isLoose = Boolean(def.looseProduce && item.product.isLoose !== false);

                return (
                  <li
                    key={item.id}
                    className={`flex items-start gap-3 px-4 py-3.5 transition-colors ${
                      checked ? 'bg-[#F5F6F4] opacity-55' : 'bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onToggleChecked(item.id)}
                      aria-label={`Отметить ${item.ingredientNameRu}`}
                      aria-pressed={checked}
                      className={`mt-0.5 flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                        checked
                          ? 'border-[#12372A] bg-[#12372A] text-white'
                          : 'border-[#CDD5CD] bg-[#F5F6F4] text-transparent hover:border-[#12372A]'
                      }`}
                    >
                      <Check size={13} weight="bold" />
                    </button>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-bold text-[#111614] ${
                            checked ? 'line-through' : ''
                          }`}
                        >
                          {item.ingredientNameRu}
                        </span>
                        <span className="text-[11px] font-medium text-[#707C76]">
                          {DEPARTMENT_LABELS[item.department]}
                        </span>
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-[#4E5954]">
                        <span className="truncate font-medium">
                          {item.product.title}
                        </span>
                        {item.product.productUrl ? (
                          <a
                            href={item.product.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 font-bold text-[#12372A] hover:underline"
                          >
                            открыть
                            <ArrowSquareOut size={12} weight="bold" />
                          </a>
                        ) : null}
                      </div>

                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[#707C76] tabular-nums">
                        <span className="rounded-md bg-[#ECEFE9] px-2 py-0.5 font-semibold text-[#111614]">
                          {isLoose
                            ? `Взять ~${formatQty(item.boughtAmount, 'g')}`
                            : `${item.packsNeeded} уп. (${formatQty(item.boughtAmount, item.product.packUnit)})`}
                        </span>
                        <span>
                          Нужно {formatQty(item.requiredAmount, def.baseUnit)} · Дни{' '}
                          {item.usedInDays.join(', ')}
                        </span>
                        {item.product.isEstimated ? (
                          <span className="rounded-md bg-[#ECEFE9] px-1.5 py-0.5 text-[#707C76]">
                            ориентир
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <p className="text-sm font-extrabold text-[#111614]">
                        {item.totalPriceEur.toFixed(2)} €
                      </p>
                      {item.savingsEur > 0.01 ? (
                        <div className="mt-0.5 flex flex-col items-end">
                          <span className="text-[11px] text-[#707C76] line-through">
                            {item.regularTotalPriceEur.toFixed(2)} €
                          </span>
                          <span className="rounded-md bg-[#E1F5EA] px-1.5 py-0.5 text-[10px] font-extrabold text-[#16794B]">
                            −{item.product.discountPct}%
                          </span>
                        </div>
                      ) : item.product.isOnSale ? (
                        <span className="mt-0.5 inline-block rounded-md bg-[#E1F5EA] px-1.5 py-0.5 text-[10px] font-bold text-[#16794B]">
                          Акция
                        </span>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
