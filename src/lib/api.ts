import type { CatalogData } from '@shared/types';

export const EMPTY_FALLBACK_CATALOG: CatalogData = {
  updatedAt: new Date().toISOString(),
  storeStats: {
    rimi: { totalScraped: 0, discountedCount: 0, matchedIngredients: 0, status: 'fallback', sourceLabel: 'rimi.ee/epood' },
    maxima: { totalScraped: 0, discountedCount: 0, matchedIngredients: 0, status: 'fallback', sourceLabel: 'barbora.ee (Maxima)' },
    coop: { totalScraped: 0, discountedCount: 0, matchedIngredients: 0, status: 'fallback', sourceLabel: 'coophaapsalu.ee (Coop)' },
    selver: { totalScraped: 0, discountedCount: 0, matchedIngredients: 0, status: 'fallback', sourceLabel: 'selver.ee' },
  },
  ingredientPrices: {},
  featuredDiscounts: [],
};

export async function fetchCatalog(): Promise<CatalogData> {
  try {
    const res = await fetch('/api/catalog');
    if (res.ok) {
      return (await res.json()) as CatalogData;
    }
  } catch {
    // Fallback to static catalog bundle if API is unavailable
  }

  const staticRes = await fetch('/catalog.json');
  if (!staticRes.ok) {
    throw new Error(`HTTP ${staticRes.status}`);
  }
  return (await staticRes.json()) as CatalogData;
}

export async function refreshCatalogRemote(): Promise<CatalogData> {
  const res = await fetch('/api/catalog/refresh', { method: 'POST' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as CatalogData;
}
