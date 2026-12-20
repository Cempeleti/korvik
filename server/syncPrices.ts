import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INGREDIENTS } from '../shared/ingredients';
import { STORE_IDS } from '../shared/types';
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
import { matchProductIngredient, toMatchedProduct, type RawScrapedProduct } from './scrapers/normalize';
import { scrapeRimi } from './scrapers/rimi';
import { scrapeSelver } from './scrapers/selver';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const CATALOG_PATH = path.resolve(__dirname, '../data/catalog.json');
export const PUBLIC_CATALOG_PATH = path.resolve(__dirname, '../public/catalog.json');
const TMP_CATALOG_PATH = '/tmp/catalog.json';

let inFlightSync: Promise<CatalogData> | null = null;
let memoryCatalog: CatalogData | null = null;

const NON_FOOD_FILTER_RE =
  /kaktus|orhidee|lill\b|potilill|taim\b|mänguasi|lego|pampers|mähkm|pesuvahend|pesugeel|loputusvahend|nõudepesu|wc-paber|tualettpaber|majapidamispaber|patarei|šampoon|dušigeel|hambapasta|deodorant|kassiliiv|kassitoit|koeratoit|küünal|süüte/i;

const TOKEN_STOPWORDS = new Set([
  'eesti',
  'coop',
  'rimi',
  'maxima',
  'selver',
  'multipakk',
  'suur',
  'väike',
  'uus',
  'klassikaline',
  'maitsega',
  'tükkidega',
  'pak',
  'pakitud',
  'viil',
  'viilutatud',
  'väikepakk',
]);

function extractTitleTokens(title: string): string[] {
  return (title.toLowerCase().match(/[a-zäöõü]{3,}/g) ?? []).filter(
    (w) => !TOKEN_STOPWORDS.has(w),
  );
}

function extractWeightToken(title: string): string | null {
  const m = title.toLowerCase().match(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|ml|l|tk)\b/);
  return m ? m[0].replace(/\s+/g, '').replace(',', '.') : null;
}

interface ImageIndexEntry {
  store: StoreId;
  title: string;
  tokens: Set<string>;
  weight: string | null;
  priceEur: number;
  imageUrl: string;
}

function enrichMissingImages(
  byStore: Record<StoreId, RawScrapedProduct[]>,
): void {
  const index: ImageIndexEntry[] = [];
  const canonicalImages: Partial<Record<IngredientId, string>> = {};

  const imageStoreOrder: StoreId[] = ['coop', 'rimi', 'maxima', 'selver'];
  for (const store of imageStoreOrder) {
    for (const item of byStore[store]) {
      if (!item.imageUrl) continue;
      const tokens = new Set(extractTitleTokens(item.title));
      if (tokens.size === 0) continue;
      index.push({
        store,
        title: item.title,
        tokens,
        weight: extractWeightToken(item.title),
        priceEur: item.priceEur,
        imageUrl: item.imageUrl,
      });
      const ingId = matchProductIngredient(item);
      if (ingId && !canonicalImages[ingId]) {
        canonicalImages[ingId] = item.imageUrl;
      }
    }
  }

  for (const store of imageStoreOrder) {
    for (const item of byStore[store]) {
      if (item.imageUrl) continue;

      const itemTokens = extractTitleTokens(item.title);
      const itemWeight = extractWeightToken(item.title);
      let bestScore = 0;
      let bestOverlap = 0;
      let bestEntry: ImageIndexEntry | null = null;

      if (itemTokens.length > 0) {
        for (const cand of index) {
          let overlap = 0;
          let maxTokenLen = 0;
          for (const t of itemTokens) {
            if (cand.tokens.has(t)) {
              overlap++;
              if (t.length > maxTokenLen) maxTokenLen = t.length;
            }
          }
          if (overlap === 0) continue;

          const shortTitleMatch =
            overlap === 1 && itemTokens.length <= 2 && maxTokenLen >= 5;
          if (overlap < 2 && !shortTitleMatch) continue;

          let score = overlap * 10;
          if (cand.store === item.store) score += 3;
          if (itemWeight && cand.weight === itemWeight) score += 4;
          if (overlap >= itemTokens.length) score += 2;

          if (score > bestScore) {
            bestScore = score;
            bestOverlap = overlap;
            bestEntry = cand;
          }
        }
      }

      if (bestEntry) {
        item.imageUrl = bestEntry.imageUrl;
        // Selver already supplies both prices for the exact SKU.
        if (
          item.store !== 'selver' &&
          bestEntry.store === item.store &&
          bestOverlap >= 3 &&
          item.regularPriceEur <= item.priceEur &&
          bestEntry.priceEur > item.priceEur * 1.03 &&
          bestEntry.priceEur < item.priceEur * 3
        ) {
          item.regularPriceEur = bestEntry.priceEur;
          item.discountPct = Math.max(
            1,
            Math.round(((bestEntry.priceEur - item.priceEur) / bestEntry.priceEur) * 100),
          );
        }
      } else {
        const ingId = matchProductIngredient(item);
        if (ingId && canonicalImages[ingId]) {
          item.imageUrl = canonicalImages[ingId];
        }
      }
    }
  }
}

function buildCatalogFromRaw(
  byStore: Record<StoreId, RawScrapedProduct[]>,
  prevCatalog: CatalogData | null,
): CatalogData {
  enrichMissingImages(byStore);
  const ingredientPrices: Partial<
    Record<IngredientId, Partial<Record<StoreId, MatchedProduct[]>>>
  > = {};

  const storeMatchedIngs: Record<StoreId, Set<IngredientId>> = {
    rimi: new Set(),
    maxima: new Set(),
    coop: new Set(),
    selver: new Set(),
  };

  const featuredPool: DiscountProduct[] = [];

  for (const store of STORE_IDS) {
    const rawList = byStore[store];
    const perIng = new Map<IngredientId, MatchedProduct[]>();

    for (const raw of rawList) {
      const matchedId = matchProductIngredient(raw);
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

  // Keep ALL qualifying food discounts per store (images & bigger % off first)
  const sortDiscounts = (a: DiscountProduct, b: DiscountProduct) => {
    const imgDiff = Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl));
    if (imgDiff !== 0) return imgDiff;
    if (b.discountPct !== a.discountPct) return b.discountPct - a.discountPct;
    return a.priceEur - b.priceEur;
  };

  const discountsByStore: Record<StoreId, DiscountProduct[]> = {
    rimi: featuredPool.filter((d) => d.store === 'rimi').sort(sortDiscounts),
    maxima: featuredPool.filter((d) => d.store === 'maxima').sort(sortDiscounts),
    coop: featuredPool.filter((d) => d.store === 'coop').sort(sortDiscounts),
    selver: featuredPool.filter((d) => d.store === 'selver').sort(sortDiscounts),
  };

  const featuredDiscounts: DiscountProduct[] = [];
  const maxLen = Math.max(...STORE_IDS.map((store) => discountsByStore[store].length));
  for (let i = 0; i < maxLen; i++) {
    for (const s of STORE_IDS) {
      if (discountsByStore[s][i]) featuredDiscounts.push(discountsByStore[s][i]);
    }
  }

  const makeStat = (store: StoreId, sourceLabel: string): StoreStat => {
    const items = byStore[store];
    const discountedCount = discountsByStore[store].length;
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
    selver: makeStat('selver', 'selver.ee'),
  };

  if (prevCatalog) {
    for (const store of STORE_IDS) {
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
    const [rimiItems, maximaItems, coopItems, selverItems] = await Promise.all([
      scrapeRimi(),
      scrapeBarbora(),
      scrapeCoop(),
      scrapeSelver(),
    ]);

    const totalFound = rimiItems.length + maximaItems.length + coopItems.length + selverItems.length;
    if (totalFound === 0 && prev) {
      return prev;
    }

    const catalog = buildCatalogFromRaw(
      {
        rimi: rimiItems,
        maxima: maximaItems,
        coop: coopItems,
        selver: selverItems,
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
  console.log('Syncing live prices from Rimi, Maxima (Barbora), Coop, and Selver...');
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
