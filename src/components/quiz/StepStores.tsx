import { Check } from '@phosphor-icons/react';
import { STORE_META } from '@shared/ingredients';
import { STORE_IDS, type CatalogData, type StoreId } from '@shared/types';
import { StoreBadge } from '../StoreBadge';

interface StepStoresProps {
  stores: StoreId[];
  hasLoyaltyCards: boolean;
  catalog: CatalogData;
  onToggleStore: (store: StoreId) => void;
  onToggleLoyalty: () => void;
}

function formatDealsWord(count: number): string {
  const mod100 = count % 100;
  const mod10 = count % 10;
  if (mod100 >= 11 && mod100 <= 14) return 'акций';
  if (mod10 === 1) return 'акция';
  if (mod10 >= 2 && mod10 <= 4) return 'акции';
  return 'акций';
}

export function StepStores({
  stores,
  hasLoyaltyCards,
  catalog,
  onToggleStore,
  onToggleLoyalty,
}: StepStoresProps) {
  const activeDeals = stores.reduce(
    (sum, s) => sum + (catalog.storeStats[s]?.discountedCount ?? 0),
    0,
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#111614]">
          В каких магазинах выбираем продукты?
        </h1>
        <p className="mt-2 text-sm font-medium leading-relaxed text-[#4E5954]">
          Выбери магазины рядом с домом, чтобы сравнить цены и собрать корзину.
          {activeDeals > 0 ? (
            <span className="ml-1 font-semibold text-[#16794B] tabular-nums">
              В базе сейчас {activeDeals} {formatDealsWord(activeDeals)}.
            </span>
          ) : null}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {STORE_IDS.map((storeId) => {
          const selected = stores.includes(storeId);
          const meta = STORE_META[storeId];
          const stat = catalog.storeStats[storeId];
          const deals = stat?.discountedCount ?? 0;

          return (
            <button
              key={storeId}
              type="button"
              onClick={() => onToggleStore(storeId)}
              aria-pressed={selected}
              className={`korvik-tile relative flex flex-col items-center justify-center px-2 py-5 text-center ${
                selected ? 'korvik-tile-selected' : ''
              }`}
            >
              {selected ? (
                <span className="absolute top-2.5 right-2.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#12372A] text-white">
                  <Check size={12} weight="bold" />
                </span>
              ) : null}

              <StoreBadge store={storeId} size="xl" />

              <span className="mt-3 text-sm font-bold text-[#111614]">
                {meta.name}
              </span>
              <span className="mt-0.5 text-xs font-medium text-[#707C76] tabular-nums">
                {deals > 0
                  ? `${deals} ${formatDealsWord(deals)}`
                  : stat && stat.totalScraped > 0
                    ? `${stat.totalScraped} товаров`
                    : 'Нет цен'}
              </span>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onToggleLoyalty}
        aria-pressed={hasLoyaltyCards}
        className="korvik-card flex w-full items-center justify-between gap-4 px-4 py-4 text-left transition-colors hover:border-[#CDD5CD]"
      >
        <div className="min-w-0">
          <p className="text-sm font-bold text-[#111614]">
            Учитывать скидки по картам клиента
          </p>
          <p className="mt-0.5 text-xs font-medium text-[#707C76]">
            {STORE_IDS.filter((store) => store !== 'selver')
              .map((store) => STORE_META[store].loyaltyName).join(', ')}
          </p>
        </div>

        <span
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
            hasLoyaltyCards ? 'bg-[#12372A]' : 'bg-[#D3DAD2]'
          }`}
        >
          <span
            className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-2xs transition-transform ${
              hasLoyaltyCards ? 'translate-x-5.5' : 'translate-x-1'
            }`}
          />
        </span>
      </button>

      {stores.length === 0 ? (
        <p className="text-center text-xs font-semibold text-[#B54708]">
          Выбери хотя бы один магазин, чтобы продолжить
        </p>
      ) : null}
    </div>
  );
}
