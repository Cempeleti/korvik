import * as cheerio from 'cheerio';
import { round2, type RawScrapedProduct } from './normalize';

const RIMI_URLS = [
  { url: 'https://www.rimi.ee/epood/ee/pakkumised', category: 'Скидки' },
  { url: 'https://www.rimi.ee/epood/ee/pakkumised?currentPage=2', category: 'Скидки' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/puuviljad-koogiviljad-lilled/c/SH-12', category: 'Овощи и фрукты' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/puuviljad-koogiviljad-lilled/c/SH-12?currentPage=2', category: 'Овощи и фрукты' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/piimatooted-munad-juust/c/SH-11', category: 'Молочка и яйца' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/piimatooted-munad-juust/c/SH-11?currentPage=2', category: 'Молочка и яйца' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/liha-ja-kalatooted/c/SH-8', category: 'Мясо и рыба' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/liha-ja-kalatooted/c/SH-8?currentPage=2', category: 'Мясо и рыба' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/kauasailivad-toidukaubad/c/SH-13', category: 'Крупы и бакалея' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/kauasailivad-toidukaubad/c/SH-13?currentPage=2', category: 'Крупы и бакалея' },
  { url: 'https://www.rimi.ee/epood/ee/tooted/leivad-saiad-kondiitritooted/c/SH-6', category: 'Хлеб и выпечка' },
];

const HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  'Accept-Language': 'et-EE,et;q=0.9,en;q=0.8',
};

function parseEuroString(raw: string): number | undefined {
  const m = raw.replace(/\s+/g, ' ').replace(/,/g, '.').match(/(\d+(?:\.\d{1,2})?)/);
  if (!m) return undefined;
  const val = parseFloat(m[1]);
  return Number.isFinite(val) && val > 0 ? val : undefined;
}

export async function scrapeRimi(): Promise<RawScrapedProduct[]> {
  const seen = new Map<string, RawScrapedProduct>();

  for (const target of RIMI_URLS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 14000);
      const res = await fetch(target.url, { headers: HEADERS, signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) continue;

      const html = await res.text();
      const $ = cheerio.load(html);

      $('.card').each((_idx, el) => {
        const card = $(el);
        const title = card.find('.card__name').first().text().trim();
        if (!title) return;

        // Parse current price from .price-tag.card__price
        const priceTag = card.find('.price-tag.card__price').first();
        let priceEur = parseEuroString(priceTag.find('.sr-only').text());
        if (!priceEur) {
          const major = priceTag.children('span[aria-hidden="true"]').first().text().trim();
          const minor = priceTag.find('sup').first().text().trim();
          if (major) {
            priceEur = parseEuroString(`${major}.${minor || '00'}`);
          }
        }
        if (!priceEur) return;

        // Parse old price if discounted
        const oldPriceText =
          card.find('.old-price-tag.card__old-price').first().text().trim();
        const oldPriceEur = parseEuroString(oldPriceText);
        const isOnSale = Boolean(oldPriceEur && oldPriceEur > priceEur);
        const regularPriceEur = isOnSale && oldPriceEur ? oldPriceEur : priceEur;
        const discountPct = isOnSale
          ? Math.max(1, Math.round(((regularPriceEur - priceEur) / regularPriceEur) * 100))
          : 0;

        // Parse unit price
        const unitRaw = card.find('.card__price-per').first().text().replace(/\s+/g, ' ').trim();
        const unitPriceEur = parseEuroString(unitRaw);
        let unitPriceType: 'kg' | 'l' | 'tk' | undefined;
        if (/€\/kg/i.test(unitRaw)) unitPriceType = 'kg';
        else if (/€\/l\b/i.test(unitRaw)) unitPriceType = 'l';
        else if (/€\/tk/i.test(unitRaw)) unitPriceType = 'tk';

        // Loyalty detection
        const cardText = card.text().toLowerCase();
        const loyaltyRequired =
          cardText.includes('sinu rimi') ||
          cardText.includes('kliendikaar') ||
          card.find('[alt*="Rimi"], .badge--loyalty').length > 0;

        // Link & Image
        const href = card.find('a.card__url, a[href*="/epood/ee/tooted/"]').first().attr('href');
        const productUrl = href
          ? href.startsWith('http')
            ? href
            : `https://www.rimi.ee${href}`
          : undefined;
        const imgEl = card.find('.card__image-wrapper img, img').first();
        const imageUrl = imgEl.attr('src') || imgEl.attr('data-src') || undefined;

        const idMatch = href?.match(/\/p\/(\d+)/);
        const key = idMatch ? `rimi-${idMatch[1]}` : `rimi-${title.toLowerCase().slice(0, 40)}`;

        const existing = seen.get(key);
        if (!existing || (isOnSale && !existing.isOnSale)) {
          seen.set(key, {
            id: key,
            store: 'rimi',
            title,
            priceEur: round2(priceEur),
            regularPriceEur: round2(regularPriceEur),
            discountPct,
            isOnSale,
            loyaltyRequired,
            unitPriceEur,
            unitPriceType,
            categoryLabel: target.category,
            imageUrl,
            productUrl,
          });
        }
      });
    } catch {
      // Keep going if one category page times out
    }
  }

  return Array.from(seen.values());
}
