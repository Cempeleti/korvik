import { describe, expect, it } from 'vitest';
import { matchIngredient, parsePackSize } from '../server/scrapers/normalize';

describe('parsePackSize', () => {
  it('parses kg and g packs accurately', () => {
    expect(parsePackSize('Mini kartul pestud Koorti 1kg', 'g')).toEqual({
      packSize: 1000,
      packUnit: 'g',
    });
    expect(parsePackSize('Eesti hapukoor 20% 400 g', 'g')).toEqual({
      packSize: 400,
      packUnit: 'g',
    });
    expect(parsePackSize('Kanarinnafilee 0,5 kg', 'g')).toEqual({
      packSize: 500,
      packUnit: 'g',
    });
  });

  it('parses multi-packs and liquids', () => {
    expect(parsePackSize('Kreeka jogurt 4x100g', 'g')).toEqual({
      packSize: 400,
      packUnit: 'g',
    });
    expect(parsePackSize('Eesti piim 2,5% 1 l kile', 'ml')).toEqual({
      packSize: 1000,
      packUnit: 'ml',
    });
    expect(parsePackSize('Toidukoor 20% 200ml', 'ml')).toEqual({
      packSize: 200,
      packUnit: 'ml',
    });
  });

  it('parses eggs in pieces', () => {
    expect(parsePackSize('Õrrekanade munad M EXTRA LINE 10tk', 'pcs')).toEqual({
      packSize: 10,
      packUnit: 'pcs',
    });
    expect(parsePackSize('Kanamunad M10', 'pcs')).toEqual({
      packSize: 10,
      packUnit: 'pcs',
    });
  });
});

describe('matchIngredient', () => {
  it('matches staple Estonian grocery names and rejects false positives', () => {
    expect(matchIngredient('Eesti piim Farm Milk 2,5% 1 l')).toBe('milk');
    expect(matchIngredient('Kaerajook Barista 1l')).toBeUndefined();
    expect(matchIngredient('Mandlipiim 1l')).toBeUndefined();

    expect(matchIngredient('Tallegg Broilerifilee 400g')).toBe('chicken_fillet');
    expect(matchIngredient('Kanafilee sink viilutatud 150g')).toBeUndefined();

    expect(matchIngredient('Õrrekanade munad M10')).toBe('eggs');
    expect(matchIngredient('Šokolaadimuna Kinder 20g')).toBeUndefined();

    expect(matchIngredient('Kodune hakkliha 400g')).toBe('ground_meat');
    expect(matchIngredient('Pestud kartul 1kg')).toBe('potato');
    expect(matchIngredient('Kartulikrõpsud hapukoorega 150g')).toBeUndefined();
  });
});
