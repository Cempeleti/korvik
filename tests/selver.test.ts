import { describe, expect, it } from 'vitest';
import { toMatchedProduct } from '../server/scrapers/normalize';
import { normalizeSelverProduct } from '../server/scrapers/selver';

const baggedPotatoes = {
  sku: 'T123',
  name: 'Kartul, 2 kg',
  category_ids: [213],
  final_price_incl_tax: 2.98,
  original_price_incl_tax: 3.98,
  product_compare_unit: 75 as const,
  product_compare_unit_factor: '2.0000',
  product_sales_unit: 19,
  image: '/4/7/4740000000000.jpg',
  url_key: 'kartul-2-kg',
};

describe('Selver catalogue prices', () => {
  it('keeps the guest discount, exact pack size, and product link', () => {
    const raw = normalizeSelverProduct(baggedPotatoes)!;
    expect(raw.productUrl).toBe('https://www.selver.ee/kartul-2-kg');
    expect(raw.ingredientId).toBe('potato');
    expect(toMatchedProduct(raw, 'potato')).toMatchObject({
      store: 'selver',
      priceEur: 2.98,
      regularPriceEur: 3.98,
      isOnSale: true,
      loyaltyRequired: false,
      packSize: 2000,
      packUnit: 'g',
      unitPricePerBase: 1.49,
      isLoose: false,
    });
  });

  it('uses the effective guest price even if a lower price is indexed', () => {
    const item = {
      ...baggedPotatoes,
      price_incl_tax: 2.98,
      final_price_incl_tax: 3.98,
      product_sales_unit: 1797,
    };
    expect(normalizeSelverProduct(item)).toMatchObject({
      priceEur: 3.98,
      isOnSale: false,
      isLoose: true,
    });
    expect(normalizeSelverProduct({ ...item, final_price_incl_tax: null })).toBeUndefined();
  });

  it('keeps discounts on prepared food without offering it as a raw ingredient', () => {
    const soup = normalizeSelverProduct({
      ...baggedPotatoes,
      name: 'Värskekapsaborš veiselihaga, 530 g',
      category_ids: [21],
    });
    expect(soup).toMatchObject({ isOnSale: true, ingredientId: null });
  });
});
