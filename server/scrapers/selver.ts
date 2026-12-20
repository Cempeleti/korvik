import type { Department, IngredientId } from '../../shared/types';
import { matchIngredient, round2, type RawScrapedProduct } from './normalize';

const SHOP_URL = 'https://www.selver.ee';
const CATALOG_URL = `${SHOP_URL}/api/catalog/vue_storefront_catalog_et/product/_search`;
const PAGE_SIZE = 350;
const MAX_PAGES = 20;

// Category IDs from e-Selver's public catalogue. Parent categories do not
// necessarily occur on the product, so include the relevant subcategories.
const CATEGORIES: { label: string; department: Department; ids: number[] }[] = [
  { label: 'Овощи и фрукты', department: 'produce', ids: [209, 210, 212, 213, 214, 215, 217, 287] },
  { label: 'Мясо и рыба', department: 'meat_fish', ids: [218, 219, 220, 221, 222, 228, 229, 231, 285] },
  { label: 'Молочка и яйца', department: 'dairy', ids: [233, 234, 235, 236, 239, 240, 242, 243, 244, 245] },
  { label: 'Хлеб и выпечка', department: 'grains', ids: [247, 248, 249, 250, 251, 252] },
  { label: 'Крупы и бакалея', department: 'grains', ids: [8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 277] },
  { label: 'Масло, соусы и специи', department: 'pantry', ids: [262, 263, 264, 265, 266, 267, 268, 269, 270] },
];

const INGREDIENT_CATEGORIES: Partial<Record<IngredientId, number[]>> = {
  apple: [210],
  banana: [212],
  orange: [212],
  berries: [217, 287],
  chicken_fillet: [220, 285],
  chicken_thigh: [220, 285],
  pork_meat: [219, 285],
  beef_meat: [221, 285],
  ground_meat: [222],
  salmon: [228, 285],
  white_fish: [228, 285],
  tuna_canned: [231],
  kefir: [234],
  cream: [234],
  cheese: [243, 245],
  tofu: [243, 264],
  tomato_paste: [20, 269],
  nuts: [277],
  honey: [19],
  peanut_butter: [19, 264],
  flour: [10],
  sugar: [10, 263],
  olive_oil: [267],
  sunflower_oil: [267],
};

const INGREDIENT_EXCLUSIONS: Partial<Record<Department, RegExp>> = {
  produce: /marineer|köögivilja(?:d|segu)|köögiviljadega|soolvees|salsa|adžika/i,
  meat_fish: /marinaad|šašlõk|šaslõk|paneer|šnitsel|tempura|frikadell|pelmeen|nagitsad|minutipihv|suitsu/i,
};

const UNIT_BY_ID = {
  18: { base: 'pcs', label: 'tk', multiplier: 1 },
  75: { base: 'g', label: 'kg', multiplier: 1000 },
  89: { base: 'ml', label: 'l', multiplier: 1000 },
} as const;
const SOLD_BY_KG = 1797;

interface SelverProduct {
  sku: string;
  name: string;
  category_ids: number[];
  final_price_incl_tax?: number | null;
  original_price_incl_tax?: number | null;
  product_compare_unit?: keyof typeof UNIT_BY_ID;
  product_compare_unit_factor?: string | number | null;
  product_sales_unit?: number;
  product_disable_discount_show?: boolean;
  image?: string;
  url_key?: string;
}

interface SearchResponse {
  timed_out?: boolean;
  hits?: {
    total: { value: number };
    hits: { _source: SelverProduct }[];
  };
}

export function normalizeSelverProduct(item: SelverProduct): RawScrapedProduct | undefined {
  const title = item.name?.trim();
  const price = item.final_price_incl_tax;
  const category = CATEGORIES.find(({ ids }) => item.category_ids?.some((id) => ids.includes(id)));
  if (!title || !item.sku || !category || typeof price !== 'number' || !Number.isFinite(price)) return;

  const priceEur = round2(price);
  if (priceEur <= 0) return;

  // Use the effective guest price, including VAT. The indexed special price
  // and customer-group prices can include offers unavailable to guests.
  const regularPriceEur = item.product_disable_discount_show
    ? priceEur
    : Math.max(priceEur, round2(item.original_price_incl_tax ?? priceEur));
  const discountPct = Math.round(((regularPriceEur - priceEur) / regularPriceEur) * 100);
  const unit = item.product_compare_unit ? UNIT_BY_ID[item.product_compare_unit] : undefined;
  const quantity = Number(item.product_compare_unit_factor);
  const packSize = unit && Number.isFinite(quantity) ? Math.round(quantity * unit.multiplier) : 0;
  const imagePath = item.image?.match(/^\/[a-z\d/_-]+\.(?:jpe?g|png|webp)$/i)?.[0];
  const slug = item.url_key?.match(/^[a-z\d][a-z\d-]*$/i)?.[0];
  const ingredientId = matchIngredient(title, ({ id, department }) => {
    if (INGREDIENT_EXCLUSIONS[department]?.test(title)) return false;
    if (id === 'cream' && /plokis|pihusti|tugevdaja/i.test(title)) return false;
    const categoryIds = INGREDIENT_CATEGORIES[id];
    return categoryIds
      ? categoryIds.some((categoryId) => item.category_ids.includes(categoryId))
      : department === category.department;
  });

  return {
    id: `selver-${item.sku}`,
    store: 'selver',
    title,
    priceEur,
    regularPriceEur,
    discountPct,
    isOnSale: regularPriceEur > priceEur,
    loyaltyRequired: false,
    unitPriceEur: unit && packSize > 0 ? round2(priceEur / quantity) : undefined,
    unitPriceType: unit?.label,
    pack: unit && packSize > 0 ? { packSize, packUnit: unit.base } : undefined,
    isLoose: item.product_sales_unit === SOLD_BY_KG,
    ingredientId: ingredientId ?? null,
    categoryLabel: category.label,
    imageUrl: imagePath ? `${SHOP_URL}/media/catalog/product${imagePath}` : undefined,
    productUrl: slug ? `${SHOP_URL}/${slug}` : undefined,
  };
}

export async function scrapeSelver(): Promise<RawScrapedProduct[]> {
  const categoryIds = CATEGORIES.flatMap(({ ids }) => ids);
  const signal = AbortSignal.timeout(16000);
  const products = new Map<string, RawScrapedProduct>();

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const request = {
        from: page * PAGE_SIZE,
        size: PAGE_SIZE,
        sort: { entity_id: 'asc' },
        query: {
          bool: {
            filter: [
              { terms: { category_ids: categoryIds } },
              { term: { status: 1 } },
              { terms: { visibility: [2, 4] } },
            ],
          },
        },
        _source: [
          'sku', 'name', 'category_ids', 'price', 'final_price', 'regular_price',
          'product_compare_unit', 'product_compare_unit_factor', 'product_sales_unit',
          'product_disable_discount_show', 'image', 'url_key',
        ],
      };
      const url = new URL(CATALOG_URL);
      url.searchParams.set('request', JSON.stringify(request));
      const response = await fetch(url, { signal });
      if (!response.ok) return [];
      const data = (await response.json()) as SearchResponse;
      if (data.timed_out || !data.hits) return [];

      for (const { _source } of data.hits.hits) {
        const product = normalizeSelverProduct(_source);
        if (product) products.set(product.id, product);
      }
      if ((page + 1) * PAGE_SIZE >= data.hits.total.value || data.hits.hits.length < PAGE_SIZE) {
        break;
      }
    }
  } catch {
    // Keep the previous snapshot when the new catalogue is incomplete.
    return [];
  }

  return [...products.values()];
}
