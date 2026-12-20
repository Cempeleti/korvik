import { INGREDIENT_MAP, INGREDIENTS } from '../../shared/ingredients';
import type { BaseUnit, IngredientDef, IngredientId, MatchedProduct, StoreId } from '../../shared/types';

export interface RawScrapedProduct {
  id: string;
  store: StoreId;
  title: string;
  priceEur: number;
  regularPriceEur: number;
  discountPct: number;
  isOnSale: boolean;
  loyaltyRequired: boolean;
  unitPriceEur?: number;
  unitPriceType?: 'kg' | 'l' | 'tk';
  pack?: { packSize: number; packUnit: BaseUnit };
  isLoose?: boolean;
  ingredientId?: IngredientId | null;
  categoryLabel: string;
  imageUrl?: string;
  productUrl?: string;
  validTo?: string;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function parsePackSize(
  title: string,
  preferredUnit: BaseUnit,
  priceEur?: number,
  unitPriceEur?: number,
  unitPriceType?: 'kg' | 'l' | 'tk',
): { packSize: number; packUnit: BaseUnit } {
  const clean = title.replace(/,/g, '.').toLowerCase();

  // Multi-pack e.g. 4x100g, 2 x 250 ml
  const multiMatch = clean.match(/(\d+)\s*[x×*]\s*(\d+(?:\.\d+)?)\s*(kg|g|l|ml|tk)\b/);
  if (multiMatch) {
    const count = parseInt(multiMatch[1], 10);
    const val = parseFloat(multiMatch[2]);
    const unit = multiMatch[3];
    if (unit === 'kg') return { packSize: Math.round(count * val * 1000), packUnit: 'g' };
    if (unit === 'g') return { packSize: Math.round(count * val), packUnit: 'g' };
    if (unit === 'l') return { packSize: Math.round(count * val * 1000), packUnit: 'ml' };
    if (unit === 'ml') return { packSize: Math.round(count * val), packUnit: 'ml' };
    if (unit === 'tk') return { packSize: Math.round(count * val), packUnit: 'pcs' };
  }

  // Weight / volume / pieces e.g. 1 kg, 400g, 0.5 l, 10 tk, M10
  const weightMatch = clean.match(/(\d+(?:\.\d+)?)\s*(kg|g|l|ml|tk)\b/);
  if (weightMatch) {
    const val = parseFloat(weightMatch[1]);
    const unit = weightMatch[2];
    if (unit === 'kg' && val > 0 && val <= 25) {
      return { packSize: Math.round(val * 1000), packUnit: 'g' };
    }
    if (unit === 'g' && val >= 5 && val <= 10000) {
      return { packSize: Math.round(val), packUnit: 'g' };
    }
    if (unit === 'l' && val > 0 && val <= 20) {
      return { packSize: Math.round(val * 1000), packUnit: 'ml' };
    }
    if (unit === 'ml' && val >= 10 && val <= 10000) {
      return { packSize: Math.round(val), packUnit: 'ml' };
    }
    if (unit === 'tk' && val >= 1 && val <= 60) {
      return { packSize: Math.round(val), packUnit: 'pcs' };
    }
  }

  // Eggs size shorthand like "munad M10" or "S10"
  if (preferredUnit === 'pcs') {
    const eggPack = clean.match(/\b[sml]\s*(6|8|10|12|15|18|20|30)\b/);
    if (eggPack) {
      return { packSize: parseInt(eggPack[1], 10), packUnit: 'pcs' };
    }
  }

  // Infer from unitPriceEur vs shelf priceEur (e.g. loose potato 0.89 €/kg -> 1000g)
  if (priceEur && unitPriceEur && unitPriceEur > 0.05) {
    const ratio = priceEur / unitPriceEur;
    if (unitPriceType === 'kg' && ratio >= 0.05 && ratio <= 10) {
      return { packSize: Math.max(50, Math.round(ratio * 1000)), packUnit: 'g' };
    }
    if (unitPriceType === 'l' && ratio >= 0.05 && ratio <= 10) {
      return { packSize: Math.max(50, Math.round(ratio * 1000)), packUnit: 'ml' };
    }
    if (unitPriceType === 'tk' && ratio >= 1 && ratio <= 60) {
      return { packSize: Math.round(ratio), packUnit: 'pcs' };
    }
  }

  // Default fallback from preferredUnit
  return {
    packSize: preferredUnit === 'pcs' ? 10 : preferredUnit === 'ml' ? 1000 : 500,
    packUnit: preferredUnit,
  };
}

export function matchIngredient(
  title: string,
  accepts?: (ingredient: IngredientDef) => boolean,
): IngredientId | undefined {
  const normalized = title.trim();
  if (!normalized) return undefined;

  for (const ing of INGREDIENTS) {
    const matched = ing.matchRules.include.some((re) => re.test(normalized));
    if (!matched) continue;
    const excluded = ing.matchRules.exclude?.some((re) => re.test(normalized)) ?? false;
    if (!excluded && (!accepts || accepts(ing))) {
      return ing.id;
    }
  }
  return undefined;
}

export function matchProductIngredient(raw: RawScrapedProduct): IngredientId | undefined {
  return raw.ingredientId === undefined ? matchIngredient(raw.title) : raw.ingredientId ?? undefined;
}

export function toMatchedProduct(
  raw: RawScrapedProduct,
  ingredientId: IngredientId,
): MatchedProduct {
  const def = INGREDIENT_MAP[ingredientId];
  const { packSize, packUnit } = (raw.pack?.packUnit === def.baseUnit ? raw.pack : undefined) ?? parsePackSize(
    raw.title,
    def.baseUnit,
    raw.priceEur,
    raw.unitPriceEur,
    raw.unitPriceType,
  );

  // Guard unit consistency with ingredient baseUnit
  const effectiveUnit = packUnit === def.baseUnit ? packUnit : def.baseUnit;
  const effectivePackSize =
    packUnit === def.baseUnit ? packSize : def.defaultPackSize;

  const baseDivisor =
    effectiveUnit === 'pcs' ? effectivePackSize : effectivePackSize / 1000;
  const unitPricePerBase =
    raw.unitPriceEur && raw.unitPriceEur > 0 && (!raw.pack || raw.pack.packUnit === effectiveUnit)
      ? round2(raw.unitPriceEur)
      : round2(raw.priceEur / Math.max(0.01, baseDivisor));

  return {
    id: raw.id,
    store: raw.store,
    ingredientId,
    title: raw.title,
    priceEur: round2(raw.priceEur),
    regularPriceEur: round2(Math.max(raw.priceEur, raw.regularPriceEur)),
    discountPct: raw.discountPct,
    isOnSale: raw.isOnSale,
    loyaltyRequired: raw.loyaltyRequired,
    packSize: effectivePackSize,
    packUnit: effectiveUnit,
    isLoose: raw.isLoose,
    unitPricePerBase,
    imageUrl: raw.imageUrl,
    productUrl: raw.productUrl,
    validTo: raw.validTo,
    isEstimated: false,
  };
}
