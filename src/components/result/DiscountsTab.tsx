import { useMemo, useState } from 'react';
import { ArrowSquareOut, MagnifyingGlass, Tag } from '@phosphor-icons/react';
import { STORE_META } from '@shared/ingredients';
import type { CatalogData, StoreId } from '@shared/types';
import { StoreBadge, StorePill } from '../StoreBadge';

interface DiscountsTabProps {
  catalog: CatalogData;
  selectedStores: StoreId[];
}

export function DiscountsTab({ catalog, selectedStores }: DiscountsTabProps) {
  const [storeFilter, setStoreFilter] = useState<'all' | StoreId>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return catalog.featuredDiscounts.filter((item) => {
      if (storeFilter === 'all') {
        if (selectedStores.length > 0 && !selectedStores.includes(item.store)) {
          return false;
        }
      } else if (item.store !== storeFilter) {
        return false;
      }
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.categoryLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catalog.featuredDiscounts, storeFilter, selectedStores, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStoreFilter('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              storeFilter === 'all'
                ? 'bg-[#12372A] text-white'
                : 'border border-[#E4E8E3] bg-white text-[#4E5954] hover:border-[#CDD5CD]'
            }`}
          >
            Выбранные сети
          </button>
          {(['rimi', 'maxima', 'coop'] as StoreId[]).map((sid) => {
            const active = storeFilter === sid;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => setStoreFilter(sid)}
                className={`inline-flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1.5 text-xs font-bold transition-colors tabular-nums ${
                  active
                    ? 'bg-[#12372A] text-white'
                    : 'border border-[#E4E8E3] bg-white text-[#4E5954] hover:border-[#CDD5CD]'
                }`}
              >
                <StoreBadge store={sid} size="xs" />
                <span>
                  {STORE_META[sid].name} ({catalog.storeStats[sid]?.discountedCount ?? 0})
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <MagnifyingGlass
            size={15}
            weight="bold"
            className="absolute top-1/2 left-3 -translate-y-1/2 text-[#707C76]"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по товарам..."
            aria-label="Поиск по скидкам"
            className="w-full rounded-full border border-[#E4E8E3] bg-white py-2 pr-3.5 pl-9 text-xs font-semibold text-[#111614] placeholder:text-[#707C76] focus:border-[#12372A] focus:outline-none"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="korvik-card p-6 text-center text-sm text-[#4E5954]">
          По этому фильтру скидки не найдены. Попробуйте очистить поиск или нажать «Обновить цены».
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {filtered.slice(0, 60).map((item) => (
            <article
              key={item.id}
              className="korvik-card flex flex-col justify-between overflow-hidden p-3.5"
            >
              <div>
                <div className="relative flex h-28 items-center justify-center rounded-xl bg-[#FAFBF9] p-2">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <Tag size={28} weight="duotone" className="text-[#707C76]" />
                  )}

                  {item.discountPct > 0 ? (
                    <span className="absolute top-2 left-2 rounded-md bg-[#E1F5EA] px-2 py-0.5 text-[11px] font-extrabold text-[#16794B] tabular-nums">
                      −{item.discountPct}%
                    </span>
                  ) : (
                    <span className="absolute top-2 left-2 rounded-md bg-[#ECEFE9] px-2 py-0.5 text-[10px] font-bold text-[#111614]">
                      Акция
                    </span>
                  )}
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-1">
                  <StorePill store={item.store} />
                  {item.loyaltyRequired ? (
                    <span className="text-[10px] font-semibold text-[#707C76]">
                      Карта
                    </span>
                  ) : null}
                </div>

                <h3 className="mt-2 text-xs sm:text-sm font-bold leading-snug text-[#111614] line-clamp-2">
                  {item.title}
                </h3>
              </div>

              <div className="mt-3 flex items-end justify-between border-t border-[#ECEFE9] pt-2.5">
                <div className="tabular-nums">
                  <p className="text-base font-extrabold leading-none text-[#111614]">
                    {item.priceEur.toFixed(2)} €
                  </p>
                  {item.regularPriceEur > item.priceEur ? (
                    <p className="mt-1 text-[11px] font-medium text-[#707C76] line-through">
                      {item.regularPriceEur.toFixed(2)} €
                    </p>
                  ) : item.unitPriceLabel ? (
                    <p className="mt-1 text-[11px] font-medium text-[#707C76]">
                      {item.unitPriceLabel}
                    </p>
                  ) : null}
                </div>

                {item.productUrl ? (
                  <a
                    href={item.productUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-xs font-bold text-[#12372A] hover:underline"
                  >
                    Открыть
                    <ArrowSquareOut size={12} weight="bold" />
                  </a>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
