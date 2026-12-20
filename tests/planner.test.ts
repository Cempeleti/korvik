import { describe, expect, it } from 'vitest';
import { INGREDIENT_MAP } from '../shared/ingredients';
import {
  buildShoppingListForMeals,
  generateMealPlan,
  getDishAlternatives,
  swapMealInPlan,
} from '../shared/planner';
import { RECIPES } from '../shared/recipes';
import type { CatalogData, QuizState } from '../shared/types';

const MOCK_CATALOG: CatalogData = {
  updatedAt: '2026-12-12T10:00:00Z',
  storeStats: {
    rimi: { totalScraped: 120, discountedCount: 30, matchedIngredients: 25, status: 'live', sourceLabel: 'rimi.ee' },
    maxima: { totalScraped: 140, discountedCount: 35, matchedIngredients: 28, status: 'live', sourceLabel: 'barbora.ee' },
    coop: { totalScraped: 90, discountedCount: 20, matchedIngredients: 22, status: 'live', sourceLabel: 'coophaapsalu.ee' },
    selver: { totalScraped: 0, discountedCount: 0, matchedIngredients: 0, status: 'fallback', sourceLabel: 'selver.ee' },
  },
  ingredientPrices: {
    chicken_fillet: {
      rimi: [
        {
          id: 'r-ch',
          store: 'rimi',
          ingredientId: 'chicken_fillet',
          title: 'Broilerifilee 400g',
          priceEur: 2.59,
          regularPriceEur: 3.59,
          discountPct: 28,
          isOnSale: true,
          loyaltyRequired: false,
          packSize: 400,
          packUnit: 'g',
          unitPricePerBase: 6.48,
          isEstimated: false,
        },
      ],
    },
    oats: {
      maxima: [
        {
          id: 'm-oats',
          store: 'maxima',
          ingredientId: 'oats',
          title: 'Kaerahelbed 500g',
          priceEur: 0.99,
          regularPriceEur: 1.29,
          discountPct: 23,
          isOnSale: true,
          loyaltyRequired: false,
          packSize: 500,
          packUnit: 'g',
          unitPricePerBase: 1.98,
          isEstimated: false,
        },
      ],
    },
    eggs: {
      coop: [
        {
          id: 'c-eggs',
          store: 'coop',
          ingredientId: 'eggs',
          title: 'Kanamunad M10',
          priceEur: 1.89,
          regularPriceEur: 2.39,
          discountPct: 21,
          isOnSale: true,
          loyaltyRequired: true,
          packSize: 10,
          packUnit: 'pcs',
          unitPricePerBase: 0.19,
          isEstimated: false,
        },
      ],
    },
  },
  featuredDiscounts: [],
};

const BASE_QUIZ: QuizState = {
  stores: ['rimi', 'maxima', 'coop'],
  hasLoyaltyCards: true,
  adults: 2,
  childrenAges: [],
  days: 4,
  meals: ['breakfast', 'lunch', 'dinner'],
  cookForTwoDays: true,
  budgetEur: 60,
  allergies: [],
  dislikes: [],
  customStopWords: [],
  pantryOwned: ['salt_spices', 'sunflower_oil', 'olive_oil', 'flour', 'sugar', 'soy_sauce'],
};

describe('planner engine', () => {
  it('charges for the entire Selver pack of prepacked produce', () => {
    const recipe = RECIPES.find((entry) => entry.ingredients.some(({ ingredientId }) => ingredientId === 'potato'))!;
    const quiz: QuizState = { ...BASE_QUIZ, stores: ['selver'] };
    const catalog: CatalogData = {
      ...MOCK_CATALOG,
      ingredientPrices: {
        potato: {
          selver: [{
            id: 'selver-potato-pack',
            store: 'selver',
            ingredientId: 'potato',
            title: 'Kartul 2 kg',
            priceEur: 3,
            regularPriceEur: 3,
            discountPct: 0,
            isOnSale: false,
            loyaltyRequired: false,
            packSize: 2000,
            packUnit: 'g',
            unitPricePerBase: 1.5,
            isEstimated: false,
            isLoose: false,
          }],
        },
      },
    };
    const meals = [{
      recipe,
      dayIndex: 0,
      mealType: recipe.mealTypes[0],
      servingsMultiplier: 1,
      isLeftover: false,
      estimatedMealCostEur: 0,
      hasDiscountedIngredient: false,
    }];
    const cart = buildShoppingListForMeals(meals, quiz.stores, catalog, quiz);
    expect(cart.items.find(({ ingredientId }) => ingredientId === 'potato')).toMatchObject({
      packsNeeded: 1,
      boughtAmount: 2000,
      totalPriceEur: 3,
    });
  });

  it('strictly excludes all selected allergens and dislikes across every meal', () => {
    const restrictedQuiz: QuizState = {
      ...BASE_QUIZ,
      allergies: ['lactose', 'eggs', 'fish', 'gluten'],
      dislikes: ['mushrooms', 'pork'],
      customStopWords: ['чечевиц'],
    };

    const plan = generateMealPlan(restrictedQuiz, MOCK_CATALOG);
    expect(plan.days.length).toBe(4);

    for (const day of plan.days) {
      for (const meal of day.meals) {
        expect(meal.recipe.title.toLowerCase()).not.toContain('чечевиц');
        for (const ing of meal.recipe.ingredients) {
          const def = INGREDIENT_MAP[ing.ingredientId];
          expect(def.allergens).not.toContain('lactose');
          expect(def.allergens).not.toContain('eggs');
          expect(def.allergens).not.toContain('fish');
          expect(def.allergens).not.toContain('gluten');
          expect(def.dislikeTags).not.toContain('mushrooms');
          expect(def.dislikeTags).not.toContain('pork');
        }
      }
    }
  });

  it('computes whole-package basket total accurately and excludes pantry items', () => {
    const plan = generateMealPlan(BASE_QUIZ, MOCK_CATALOG);
    const summed = Math.round(plan.shoppingList.reduce((acc, i) => acc + i.totalPriceEur, 0) * 100) / 100;
    expect(plan.totalCostEur).toBe(summed);

    for (const item of plan.shoppingList) {
      expect(BASE_QUIZ.pantryOwned).not.toContain(item.ingredientId);
      const def = INGREDIENT_MAP[item.ingredientId];
      if (!def.looseProduce) {
        expect(item.packsNeeded).toBeGreaterThanOrEqual(1);
        expect(Number.isInteger(item.packsNeeded)).toBe(true);
        expect(item.boughtAmount).toBe(item.packsNeeded * item.product.packSize);
        expect(item.boughtAmount).toBeGreaterThanOrEqual(item.requiredAmount);
      }
    }
  });

  it('respects loyalty card toggle when computing prices', () => {
    const noCardQuiz: QuizState = {
      ...BASE_QUIZ,
      stores: ['coop'],
      hasLoyaltyCards: false,
    };
    const plan = generateMealPlan(noCardQuiz, MOCK_CATALOG);
    const eggItem = plan.shoppingList.find((i) => i.ingredientId === 'eggs');
    if (eggItem) {
      expect(eggItem.totalPriceEur).toBe(eggItem.packsNeeded * 2.39);
    }
  });

  it('supports batch cooking for 2 days and 1-click dish swap', () => {
    const plan = generateMealPlan(BASE_QUIZ, MOCK_CATALOG);
    const hasLeftover = plan.days.some((d) => d.meals.some((m) => m.isLeftover));
    expect(hasLeftover).toBe(true);

    const day0Lunch = plan.days[0].meals.find((m) => m.mealType === 'lunch');
    expect(day0Lunch).toBeDefined();

    const alts = getDishAlternatives(plan, 0, 'lunch', BASE_QUIZ, MOCK_CATALOG);
    expect(alts.length).toBeGreaterThan(0);

    const swapped = swapMealInPlan(plan, 0, 'lunch', alts[0].recipe, BASE_QUIZ, MOCK_CATALOG);
    expect(swapped.days[0].meals.find((m) => m.mealType === 'lunch')?.recipe.id).toBe(alts[0].recipe.id);
    expect(swapped.totalCostEur).toBe(alts[0].newTotalCostEur);
  });
});
