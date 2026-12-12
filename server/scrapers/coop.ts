import { round2, type RawScrapedProduct } from './normalize';

const COOP_CATEGORIES = [
  { id: 77, label: 'Овощи и фрукты' },
  { id: 94, label: 'Молочка и яйца' },
  { id: 83, label: 'Мясо и рыба' },
  { id: 117, label: 'Крупы и бакалея' },
  { id: 110, label: 'Хлеб и выпечка' },
  { id: 794, label: 'Консервы и соусы' },
  { id: 71, label: 'Заморозка' },
  { id: 126, label: 'Сладости и снеки' },
  { id: 139, label: 'Напитки' },
];

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'application/json',
};

interface WooProduct {
  id: number;
  name: string;
  permalink?: string;
  on_sale?: boolean;
  prices?: {
    price?: string;
    regular_price?: string;
    sale_price?: string;
    currency_minor_unit?: number;
  };
  images?: { src?: string }[];
  categories?: { id: number; name: string }[];
}

const COOP_NON_FOOD_RE =
  /kaktus|orhidee|lill\b|potilill|taim\b|mänguasi|lego|pampers|mähkm|pesuvahend|pesugeel|loputusvahend|geelkapslid|nõudepesu|wc-paber|tualettpaber|majapidamispaber|salvrät|patarei|šampoon|dušigeel|hambapasta|deodorant|kassiliiv|kassitoit|koeratoit|küünal|süüte|õlu|siider|vein|viin|viski|rumm|džinn|konjak|liköör/i;

interface IPaperEnrichment {
  id?: number;
  productId?: string;
  name?: string;
  price?: number;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&#8220;|&#8221;|&quot;/g, '"')
    .replace(/&#8211;/g, '–')
    .replace(/&#039;/g, "'")
    .trim();
}

async function runWithConcurrency<T>(
  tasks: (() => Promise<T>)[],
  limit: number,
): Promise<T[]> {
  const results: T[] = new Array(tasks.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < tasks.length) {
      const idx = nextIdx++;
      results[idx] = await tasks[idx]();
    }
  }

  const workers = Array.from({ length: Math.min(limit, tasks.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function scrapeCoopKliendileht(): Promise<RawScrapedProduct[]> {
  const results: RawScrapedProduct[] = [];
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch('https://kliendileht.coop.ee/', {
      headers: { ...HEADERS, Accept: 'text/html' },
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) return results;

    const html = await res.text();
    const matches = html.match(/https:\/\/cdn\.ipaper\.io\/iPaper\/Papers\/[^"']+Page[^"']+\.json[^"']*/g);
    if (!matches) return results;

    const uniqueUrls = Array.from(new Set(matches.map((u) => u.replace(/\\u0026/g, '&'))));
    await Promise.all(
      uniqueUrls.map(async (jsonUrl) => {
        try {
          const c2 = new AbortController();
          const t2 = setTimeout(() => c2.abort(), 10000);
          const r2 = await fetch(jsonUrl, { headers: HEADERS, signal: c2.signal });
          clearTimeout(t2);
          if (!r2.ok) return;

          const data = (await r2.json()) as { enrichments?: IPaperEnrichment[] };
          for (const item of data.enrichments ?? []) {
            const title = item.name?.trim();
            const price = typeof item.price === 'number' ? round2(item.price) : 0;
            if (!title || price <= 0) continue;
            if (COOP_NON_FOOD_RE.test(title)) continue;

            const idKey = item.productId
              ? `coop-kl-${item.productId}`
              : `coop-kl-${title.toLowerCase().slice(0, 36)}`;
            results.push({
              id: idKey,
              store: 'coop',
              title,
              priceEur: price,
              regularPriceEur: price,
              discountPct: 0,
              isOnSale: true,
              loyaltyRequired: false,
              categoryLabel: 'Клиентский буклет',
              productUrl: 'https://kliendileht.coop.ee/',
            });
          }
        } catch {
          // Ignore single enrichment page failure
        }
      }),
    );
  } catch {
    // Ignore leaflet failure
  }
  return results;
}

export async function scrapeCoop(): Promise<RawScrapedProduct[]> {
  const seen = new Map<string, RawScrapedProduct>();

  const endpoints = COOP_CATEGORIES.flatMap((c) => [
    {
      url: `https://coophaapsalu.ee/wp-json/wc/store/v1/products?category=${c.id}&per_page=100&page=1`,
      label: c.label,
    },
    {
      url: `https://coophaapsalu.ee/wp-json/wc/store/v1/products?category=${c.id}&per_page=100&page=2`,
      label: c.label,
    },
  ]);

  const tasks = endpoints.map((ep) => async () => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(ep.url, { headers: HEADERS, signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) return;

      const data = (await res.json()) as WooProduct[];
      if (!Array.isArray(data)) return;

      for (const p of data) {
        if (!p.name || !p.prices?.price) continue;
        const minor = p.prices.currency_minor_unit ?? 2;
        const divisor = Math.pow(10, minor);
        const priceEur = round2(Number(p.prices.price) / divisor);
        if (!Number.isFinite(priceEur) || priceEur <= 0) continue;

        const regularRaw = Number(p.prices.regular_price || p.prices.price) / divisor;
        const regularPriceEur =
          Number.isFinite(regularRaw) && regularRaw > priceEur ? round2(regularRaw) : priceEur;
        const isOnSale = Boolean(p.on_sale && regularPriceEur > priceEur);
        const discountPct = isOnSale
          ? Math.max(1, Math.round(((regularPriceEur - priceEur) / regularPriceEur) * 100))
          : 0;

        const key = `coop-${p.id}`;
        const existing = seen.get(key);
        if (!existing || (isOnSale && !existing.isOnSale)) {
          seen.set(key, {
            id: key,
            store: 'coop',
            title: decodeHtmlEntities(p.name),
            priceEur,
            regularPriceEur,
            discountPct,
            isOnSale,
            loyaltyRequired: false,
            categoryLabel: ep.label,
            imageUrl: p.images?.[0]?.src,
            productUrl: p.permalink,
          });
        }
      }
    } catch {
      // Continue with other categories
    }
  });

  const [, leafletItems] = await Promise.all([
    runWithConcurrency(tasks, 6),
    scrapeCoopKliendileht(),
  ]);

  for (const item of leafletItems) {
    if (!seen.has(item.id)) {
      seen.set(item.id, item);
    }
  }

  return Array.from(seen.values());
}
