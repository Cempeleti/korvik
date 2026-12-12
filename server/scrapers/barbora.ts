import { round2, type RawScrapedProduct } from './normalize';

const BARBORA_URLS = [
  { url: 'https://www.barbora.ee/pakkumised', category: 'Скидки' },
  { url: 'https://www.barbora.ee/c/500B/koogiviljad-puuviljad', category: 'Овощи и фрукты' },
  { url: 'https://www.barbora.ee/c/GAAR/piimatooted-ja-munad', category: 'Молочка и яйца' },
  { url: 'https://www.barbora.ee/c/POJU/liha-kala-valmistoit', category: 'Мясо и рыба' },
  { url: 'https://www.barbora.ee/c/1PBU/kauasailivad-toidukaubad', category: 'Крупы и бакалея' },
  { url: 'https://www.barbora.ee/c/QFS0/leivad-saiad-kondiitritooted', category: 'Хлеб и выпечка' },
  { url: 'https://www.barbora.ee/c/WD4V/kulmutatud-tooted', category: 'Заморозка' },
];

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept-Language': 'et-EE,et;q=0.9,en;q=0.8',
};

interface BarboraEmbeddedItem {
  id?: string | number;
  title?: string;
  price?: number;
  image?: string;
  imagesOriginal?: string[];
  url?: string;
  isAlcohol?: boolean;
  promotion?: {
    oldPrice?: number;
    percentage?: number;
    loyaltyCardRequired?: boolean;
    validTo?: string;
  } | null;
  comparativeUnit?: {
    type?: string;
    price?: number;
  } | null;
}

function findEnclosingObjectBounds(text: string, markerIndex: number): [number, number] | null {
  // Walk backwards to find the opening '{' at depth 0
  let depth = 0;
  let inString = false;
  let escape = false;
  let start = -1;

  for (let i = markerIndex; i >= 0 && markerIndex - i < 5000; i--) {
    const ch = text[i];
    if (ch === '{') {
      depth--;
      if (depth < 0) {
        start = i;
        break;
      }
    } else if (ch === '}') {
      depth++;
    }
  }
  if (start === -1) return null;

  // Walk forwards from start to find matching '}'
  depth = 0;
  inString = false;
  escape = false;
  for (let i = start; i < text.length && i - start < 8000; i++) {
    const ch = text[i];
    if (escape) {
      escape = false;
      continue;
    }
    if (ch === '\\') {
      escape = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return [start, i + 1];
      }
    }
  }
  return null;
}

function extractBarboraItems(html: string): BarboraEmbeddedItem[] {
  const items: BarboraEmbeddedItem[] = [];
  // Normalize RSC escaped strings if present
  const variants = [html];
  if (html.includes('\\"comparativeUnit\\"')) {
    variants.push(
      html
        .replace(/\\\\"/g, '\\"')
        .replace(/\\"/g, '"'),
    );
  }

  for (const text of variants) {
    let idx = 0;
    while (true) {
      const found = text.indexOf('"comparativeUnit":', idx);
      if (found === -1) break;
      idx = found + 18;

      const bounds = findEnclosingObjectBounds(text, found);
      if (!bounds) continue;

      const slice = text.slice(bounds[0], bounds[1]);
      try {
        const parsed = JSON.parse(slice) as BarboraEmbeddedItem;
        if (parsed && parsed.title && typeof parsed.price === 'number') {
          items.push(parsed);
        }
      } catch {
        // Ignore partial match
      }
    }
    if (items.length > 0) break;
  }
  return items;
}

export async function scrapeBarbora(): Promise<RawScrapedProduct[]> {
  const seen = new Map<string, RawScrapedProduct>();

  for (const target of BARBORA_URLS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(target.url, { headers: HEADERS, signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;

      const html = await res.text();
      const rawItems = extractBarboraItems(html);

      for (const item of rawItems) {
        if (!item.title || typeof item.price !== 'number' || item.price <= 0) continue;
        if (item.isAlcohol) continue;

        const priceEur = round2(item.price);
        const promo = item.promotion;
        const oldPriceEur =
          promo && typeof promo.oldPrice === 'number' && promo.oldPrice > priceEur
            ? round2(promo.oldPrice)
            : priceEur;
        const isOnSale = oldPriceEur > priceEur;
        const discountPct = isOnSale
          ? promo?.percentage && promo.percentage > 0
            ? Math.round(promo.percentage)
            : Math.max(1, Math.round(((oldPriceEur - priceEur) / oldPriceEur) * 100))
          : 0;

        let unitPriceType: 'kg' | 'l' | 'tk' | undefined;
        const rawUnitType = item.comparativeUnit?.type?.toLowerCase();
        if (rawUnitType === 'kg' || rawUnitType === 'kilograms') unitPriceType = 'kg';
        else if (rawUnitType === 'l' || rawUnitType === 'liters') unitPriceType = 'l';
        else if (rawUnitType === 'units' || rawUnitType === 'tk') unitPriceType = 'tk';

        const key = item.id
          ? `maxima-${String(item.id)}`
          : `maxima-${item.title.toLowerCase().slice(0, 40)}`;

        const existing = seen.get(key);
        if (!existing || (isOnSale && !existing.isOnSale)) {
          seen.set(key, {
            id: key,
            store: 'maxima',
            title: item.title.trim(),
            priceEur,
            regularPriceEur: oldPriceEur,
            discountPct,
            isOnSale,
            loyaltyRequired: Boolean(promo?.loyaltyCardRequired),
            unitPriceEur:
              typeof item.comparativeUnit?.price === 'number'
                ? round2(item.comparativeUnit.price)
                : undefined,
            unitPriceType,
            categoryLabel: target.category,
            imageUrl: item.image || item.imagesOriginal?.[0],
            productUrl: item.url ? `https://www.barbora.ee/toode/${item.url}` : undefined,
            validTo: promo?.validTo,
          });
        }
      }
    } catch {
      // Continue scraping remaining categories
    }
  }

  return Array.from(seen.values());
}
