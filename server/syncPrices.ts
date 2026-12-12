import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INGREDIENTS } from '../shared/ingredients';
import type {
  CatalogData,
  DiscountProduct,
  IngredientId,
  MatchedProduct,
  StoreId,
  StoreStat,
} from '../shared/types';
import { scrapeBarbora } from './scrapers/barbora';
import { scrapeCoop } from './scrapers/coop';
import { matchIngredient, toMatchedProduct, type RawScrapedProduct } from './scrapers/normalize';
import { scrapeRimi } from './scrapers/rimi';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CATALOG_PATH = path.resolve(__dirname, '../data/catalog.json');
export const PUBLIC_CATALOG_PATH = path.resolve(__dirname, '../public/catalog.json');
const TMP_CATALOG_PATH = '/tmp/catalog.json';

let inFlightSync: Promise<CatalogData> | null = null;
let memoryCatalog: CatalogData | null = null;

const NON_FOOD_FILTER_RE =
  /kaktus|orhidee|lill\b|potilill|taim\b|mänguasi|lego|pampers|mähkm|pesuvahend|pesugeel|loputusvahend|nõudepesu|wc-paber|tualettpaber|majapidamispaber|patarei|šampoon|dušigeel|hambapasta|deodorant|kassiliiv|kassitoit|koeratoit|küünal|süüte/i;

function buildCatalogFromRaw(
  byStore: Record<StoreId, RawScrapedProduct[]>,
  prevCatalog: CatalogData | null,
): CatalogData {
  const ingredientPrices: Partial<
    Record<IngredientId, Partial<Record<StoreId, MatchedProduct[]>>>
  > = {};

  const storeMatchedIngs: Record<StoreId, Set<IngredientId>> = {
    rimi: new Set(),
    maxima: new Set(),
    coop: new Set(),
  };

  const featuredPool: DiscountProduct[] = [];

  for (const store of ['rimi', 'maxima', 'coop'] as StoreId[]) {
    const rawList = byStore[store];
    const perIng = new Map<IngredientId, MatchedProduct[]>();

    for (const raw of rawList) {
      const matchedId = matchIngredient(raw.title);
      if (matchedId) {
        const matchedProd = toMatchedProduct(raw, matchedId);
        storeMatchedIngs[store].add(matchedId);
        const arr = perIng.get(matchedId) ?? [];
        arr.push(matchedProd);
        perIng.set(matchedId, arr);
      }

      if (raw.isOnSale && (raw.discountPct >= 5 || raw.store === 'coop') && !NON_FOOD_FILTER_RE.test(raw.title)) {
        featuredPool.push({
          id: raw.id,
          store: raw.store,
          title: raw.title,
          priceEur: raw.priceEur,
          regularPriceEur: raw.regularPriceEur,
          discountPct: raw.discountPct,
          loyaltyRequired: raw.loyaltyRequired,
          unitPriceLabel:
            raw.unitPriceEur && raw.unitPriceType
              ? `${raw.unitPriceEur.toFixed(2)} €/${raw.unitPriceType}`
              : undefined,
          categoryLabel: raw.categoryLabel,
          imageUrl: raw.imageUrl,
          productUrl: raw.productUrl,
          matchedIngredientId: matchedId,
        });
      }
    }

    for (const [ingId, list] of perIng.entries()) {
      list.sort((a, b) => {
        if (a.isOnSale !== b.isOnSale) return a.isOnSale ? -1 : 1;
        if (Math.abs(a.unitPricePerBase - b.unitPricePerBase) > 0.05) {
          return a.unitPricePerBase - b.unitPricePerBase;
        }
        return a.priceEur - b.priceEur;
      });
      if (!ingredientPrices[ingId]) ingredientPrices[ingId] = {};
      ingredientPrices[ingId]![store] = list.slice(0, 3);
    }
  }

  // Interleave top discounts from all 3 stores so every store is well represented
  const discountsByStore: Record<StoreId, DiscountProduct[]> = {
    rimi: featuredPool
      .filter((d) => d.store === 'rimi')
      .sort((a, b) => b.discountPct - a.discountPct)
      .slice(0, 70),
    maxima: featuredPool
      .filter((d) => d.store === 'maxima')
      .sort((a, b) => b.discountPct - a.discountPct)
      .slice(0, 70),
    coop: featuredPool
      .filter((d) => d.store === 'coop')
      .sort((a, b) => b.discountPct - a.discountPct)
      .slice(0, 70),
  };

  const featuredDiscounts: DiscountProduct[] = [];
  const maxLen = Math.max(
    discountsByStore.rimi.length,
    discountsByStore.maxima.length,
    discountsByStore.coop.length,
  );
  for (let i = 0; i < maxLen; i++) {
    for (const s of ['rimi', 'maxima', 'coop'] as StoreId[]) {
      if (discountsByStore[s][i]) featuredDiscounts.push(discountsByStore[s][i]);
    }
  }

  const makeStat = (store: StoreId, sourceLabel: string): StoreStat => {
    const items = byStore[store];
    const discountedCount = items.filter((i) => i.isOnSale).length;
    const matchedCount = storeMatchedIngs[store].size;
    return {
      totalScraped: items.length,
      discountedCount,
      matchedIngredients: matchedCount,
      status: items.length > 40 ? 'live' : items.length > 0 ? 'partial' : 'fallback',
      sourceLabel,
    };
  };

  // Preserve previous store entries if a single store failed completely during refresh
  const storeStats: Record<StoreId, StoreStat> = {
    rimi: makeStat('rimi', 'rimi.ee/epood'),
    maxima: makeStat('maxima', 'barbora.ee (Maxima)'),
    coop: makeStat('coop', 'coophaapsalu.ee (Coop)'),
  };

  if (prevCatalog) {
    for (const store of ['rimi', 'maxima', 'coop'] as StoreId[]) {
      if (byStore[store].length === 0 && prevCatalog.storeStats[store]?.totalScraped > 0) {
        storeStats[store] = { ...prevCatalog.storeStats[store], status: 'partial' };
        for (const ing of INGREDIENTS) {
          const prevItems = prevCatalog.ingredientPrices[ing.id]?.[store];
          if (prevItems && prevItems.length > 0) {
            if (!ingredientPrices[ing.id]) ingredientPrices[ing.id] = {};
            ingredientPrices[ing.id]![store] = prevItems;
          }
        }
      }
    }
  }

  return {
    updatedAt: new Date().toISOString(),
    storeStats,
    ingredientPrices,
    featuredDiscounts,
  };
}

export async function readCachedCatalog(): Promise<CatalogData | null> {
  if (memoryCatalog) return memoryCatalog;

  const candidates = [
    ...(process.env.VERCEL ? [TMP_CATALOG_PATH] : []),
    CATALOG_PATH,
    path.resolve(process.cwd(), 'data/catalog.json'),
    PUBLIC_CATALOG_PATH,
  ];

  for (const filePath of candidates) {
    try {
      const raw = await fs.readFile(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as CatalogData;
      memoryCatalog = parsed;
      return parsed;
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export async function refreshCatalog(): Promise<CatalogData> {
  if (inFlightSync) return inFlightSync;

  inFlightSync = (async () => {
    const prev = await readCachedCatalog();
    const [rimiItems, maximaItems, coopItems] = await Promise.all([
      scrapeRimi(),
      scrapeBarbora(),
      scrapeCoop(),
    ]);

    const totalFound = rimiItems.length + maximaItems.length + coopItems.length;
    if (totalFound === 0 && prev) {
      return prev;
    }

    const catalog = buildCatalogFromRaw(
      {
        rimi: rimiItems,
        maxima: maximaItems,
        coop: coopItems,
      },
      prev,
    );

    memoryCatalog = catalog;

    const payload = JSON.stringify(catalog, null, 2);
    if (process.env.VERCEL) {
      try {
        await fs.writeFile(TMP_CATALOG_PATH, payload, 'utf-8');
      } catch {
        // Ignore read-only / tmp write errors on serverless
      }
    } else {
      for (const dest of [CATALOG_PATH, PUBLIC_CATALOG_PATH]) {
        try {
          await fs.mkdir(path.dirname(dest), { recursive: true });
          await fs.writeFile(dest, payload, 'utf-8');
        } catch {
          // Keep going if one path fails
        }
      }
    }

    return catalog;
  })();

  try {
    return await inFlightSync;
  } finally {
    inFlightSync = null;
  }
}

// Run when executed directly via `tsx server/syncPrices.ts`
const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  console.log('Syncing live prices from Rimi, Maxima (Barbora), and Coop...');
  refreshCatalog()
    .then((cat) => {
      console.log(`Updated at: ${cat.updatedAt}`);
      for (const [store, stat] of Object.entries(cat.storeStats)) {
        console.log(
          `  ${store.toUpperCase()}: scraped=${stat.totalScraped}, discounts=${stat.discountedCount}, matchedIngredients=${stat.matchedIngredients} (${stat.status})`,
        );
      }
      const totalMatched = Object.keys(cat.ingredientPrices).length;
      console.log(
        `Canonical ingredients matched: ${totalMatched}/${INGREDIENTS.length}; featured discounts: ${cat.featuredDiscounts.length}`,
      );
    })
    .catch((err) => {
      console.error('Sync failed:', err);
      process.exit(1);
    });
}
