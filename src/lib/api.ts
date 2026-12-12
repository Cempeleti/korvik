import type { CatalogData } from '@shared/types';

export const EMPTY_FALLBACK_CATALOG: CatalogData = {
  updatedAt: new Date().toISOString(),
  storeStats: {
    rimi: { totalScraped: 0, discountedCount: 0, matchedIngredients: 0, status: 'fallback', sourceLabel: 'rimi.ee/epood' },
    maxima: { totalScraped: 0, discountedCount: 0, matchedIngredients: 0, status: 'fallback', sourceLabel: 'barbora.ee (Maxima)' },
    coop: { totalScraped: 0, discountedCount: 0, matchedIngredients: 0, status: 'fallback', sourceLabel: 'coophaapsalu.ee (Coop)' },
  },
  ingredientPrices: {},
  featuredDiscounts: [],
};

export async function fetchCatalog(): Promise<CatalogData> {
  const res = await fetch('/api/catalog');
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as CatalogData;
}

export async function refreshCatalogRemote(): Promise<CatalogData> {
  const res = await fetch('/api/catalog/refresh', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as CatalogData;
}
