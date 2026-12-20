import { useMemo, useState } from 'react';
import { ArrowSquareOut, MagnifyingGlass } from '@phosphor-icons/react';
import { STORE_META } from '@shared/ingredients';
import { STORE_IDS, type CatalogData, type StoreId } from '@shared/types';
import { StoreBadge, StorePill } from '../StoreBadge';

interface DiscountsTabProps {
  catalog: CatalogData;
  selectedStores: StoreId[];
}

const PAGE_SIZE = 48;

export function DiscountsTab({ catalog, selectedStores }: DiscountsTabProps) {
  const [storeFilter, setStoreFilter] = useState<'all' | StoreId>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});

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

  const selectStoreFilter = (next: 'all' | StoreId) => {
    setStoreFilter(next);
    setVisibleCount(PAGE_SIZE);
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setVisibleCount(PAGE_SIZE);
  };

  const visibleItems = filtered.slice(0, visibleCount);
  const remaining = Math.max(0, filtered.length - visibleItems.length);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => selectStoreFilter('all')}
            aria-pressed={storeFilter === 'all'}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition-colors ${
              storeFilter === 'all'
                ? 'bg-[#12372A] text-white'
                : 'border border-[#E4E8E3] bg-white text-[#4E5954] hover:border-[#CDD5CD]'
            }`}
          >
            Выбранные сети
          </button>
          {STORE_IDS.map((sid) => {
            const active = storeFilter === sid;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => selectStoreFilter(sid)}
                aria-pressed={active}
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
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Поиск по товарам..."
            aria-label="Поиск по скидкам"
            className="w-full rounded-full border border-[#E4E8E3] bg-white py-2 pr-3.5 pl-9 text-xs font-semibold text-[#111614] placeholder:text-[#707C76] focus:border-[#12372A] focus:outline-none"
          />
        </div>
      </div>

      <div className="flex items-center justify-between px-1 text-xs font-semibold text-[#707C76] tabular-nums">
        <span>
          Показано {visibleItems.length} из {filtered.length} акций
        </span>
        {remaining > 0 ? (
          <button
            type="button"
            onClick={() => setVisibleCount(filtered.length)}
            className="font-bold text-[#12372A] hover:underline"
          >
            Показать все ({filtered.length})
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="korvik-card p-6 text-center text-sm text-[#4E5954]">
          По этому фильтру скидки не найдены. Попробуйте очистить поиск или нажать «Обновить цены».
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {visibleItems.map((item) => {
              const showImage = Boolean(item.imageUrl && !brokenIds[item.id]);
              return (
                <article
                  key={item.id}
                  className="korvik-card flex flex-col justify-between overflow-hidden p-3.5"
                >
                  <div>
                    <div
                      className={`relative flex h-28 items-center justify-center rounded-xl p-2 ${
                        showImage ? 'bg-[#FAFBF9]' : 'bg-[#EFF2EE]'
                      }`}
                    >
                      {showImage ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          loading="lazy"
                          className="max-h-full max-w-full object-contain"
                          onError={() =>
                            setBrokenIds((prev) => ({ ...prev, [item.id]: true }))
                          }
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-1.5 text-center">
                          <StoreBadge store={item.store} size="md" />
                          <span className="text-[10px] font-semibold text-[#707C76]">
                            {item.store === 'coop' ? 'Акция буклета' : 'Фото недоступно'}
                          </span>
                        </div>
                      )}

                      {item.discountPct > 0 ? (
                        <span className="absolute top-2 left-2 rounded-md bg-[#E1F5EA] px-2 py-0.5 text-[11px] font-extrabold text-[#16794B] tabular-nums">
                          −{item.discountPct}%
                        </span>
                      ) : (
                        <span className="absolute top-2 left-2 rounded-md bg-white/90 border border-[#E4E8E3] px-2 py-0.5 text-[10px] font-bold text-[#111614]">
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
              );
            })}
          </div>

          {remaining > 0 ? (
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="btn-secondary px-5 py-2.5 text-xs"
              >
                Показать ещё {Math.min(PAGE_SIZE, remaining)}
              </button>
              <button
                type="button"
                onClick={() => setVisibleCount(filtered.length)}
                className="rounded-xl border border-[#E4E8E3] bg-white px-5 py-2.5 text-xs font-bold text-[#111614] hover:border-[#CDD5CD]"
              >
                Показать все ({filtered.length})
              </button>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
