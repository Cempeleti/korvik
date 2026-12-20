import { INGREDIENT_MAP, INGREDIENTS, STORE_META } from './ingredients';
import { RECIPES } from './recipes';
import type {
  CatalogData,
  DishAlternative,
  IngredientId,
  MatchedProduct,
  MealPlanResult,
  MealType,
  PlannedDay,
  PlannedMeal,
  QuizState,
  Recipe,
  ShoppingItem,
  StoreComparisonOption,
  StoreId,
} from './types';

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function getServingsMultiplier(quiz: QuizState): number {
  const kidsWeight = quiz.childrenAges.reduce((sum, age) => {
    if (age <= 6) return sum + 0.5;
    if (age <= 13) return sum + 0.7;
    return sum + 0.9;
  }, 0);
  return round2(Math.max(1, quiz.adults + kidsWeight));
}

export function getEffectivePriceEur(product: MatchedProduct, hasLoyaltyCards: boolean): number {
  if (product.loyaltyRequired && !hasLoyaltyCards) {
    return product.regularPriceEur;
  }
  return product.priceEur;
}

export function isRecipeSafe(recipe: Recipe, quiz: QuizState): boolean {
  const allergySet = new Set(quiz.allergies);
  const dislikeSet = new Set(quiz.dislikes);
  const stopWords = quiz.customStopWords
    .map((w) => w.trim().toLowerCase())
    .filter((w) => w.length >= 2);

  for (const item of recipe.ingredients) {
    const def = INGREDIENT_MAP[item.ingredientId];
    if (!def) return false;

    for (const a of def.allergens) {
      if (allergySet.has(a)) return false;
    }
    for (const d of def.dislikeTags) {
      if (dislikeSet.has(d)) return false;
    }
    if (stopWords.length > 0) {
      const hay = `${def.nameRu} ${def.nameEt}`.toLowerCase();
      if (stopWords.some((sw) => hay.includes(sw))) return false;
    }
  }

  if (stopWords.length > 0) {
    const titleLower = recipe.title.toLowerCase();
    if (stopWords.some((sw) => titleLower.includes(sw))) return false;
  }

  return true;
}

function makeFallbackProduct(ingredientId: IngredientId, store: StoreId): MatchedProduct {
  const def = INGREDIENT_MAP[ingredientId];
  const priceEur = def.estimatedPriceEur;
  const packSize = def.defaultPackSize;
  const divisor = def.baseUnit === 'pcs' ? packSize : packSize / 1000;
  return {
    id: `est-${store}-${ingredientId}`,
    store,
    ingredientId,
    title: `${def.nameEt} (${STORE_META[store].name}, ориентир)`,
    priceEur,
    regularPriceEur: priceEur,
    discountPct: 0,
    isOnSale: false,
    loyaltyRequired: false,
    packSize,
    packUnit: def.baseUnit,
    unitPricePerBase: round2(priceEur / Math.max(0.01, divisor)),
    isEstimated: true,
  };
}

export function resolveCheapestProduct(
  ingredientId: IngredientId,
  allowedStores: StoreId[],
  catalog: CatalogData,
  hasLoyaltyCards: boolean,
): MatchedProduct {
  const storeOptions = catalog.ingredientPrices[ingredientId] ?? {};
  const candidates: MatchedProduct[] = [];

  for (const store of allowedStores) {
    const list = storeOptions[store];
    if (list && list.length > 0) {
      candidates.push(...list);
    }
  }

  if (candidates.length === 0) {
    const primaryStore = allowedStores[0] ?? 'rimi';
    return makeFallbackProduct(ingredientId, primaryStore);
  }

  candidates.sort((a, b) => {
    const effA = getEffectivePriceEur(a, hasLoyaltyCards);
    const effB = getEffectivePriceEur(b, hasLoyaltyCards);
    const unitA = a.packUnit === 'pcs' ? effA / a.packSize : effA / (a.packSize / 1000);
    const unitB = b.packUnit === 'pcs' ? effB / b.packSize : effB / (b.packSize / 1000);
    if (Math.abs(unitA - unitB) > 0.05) return unitA - unitB;
    if (a.isOnSale !== b.isOnSale) return a.isOnSale ? -1 : 1;
    return effA - effB;
  });

  return candidates[0];
}

export function buildShoppingListForMeals(
  meals: PlannedMeal[],
  allowedStores: StoreId[],
  catalog: CatalogData,
  quiz: QuizState,
): { items: ShoppingItem[]; totalCostEur: number; regularCostEur: number; totalSavingsEur: number } {
  const pantrySet = new Set(quiz.pantryOwned);
  const aggregated = new Map<
    IngredientId,
    { requiredAmount: number; usedInDays: Set<number> }
  >();

  for (const slot of meals) {
    if (slot.isLeftover) continue;
    for (const ing of slot.recipe.ingredients) {
      if (pantrySet.has(ing.ingredientId)) continue;
      const entry = aggregated.get(ing.ingredientId) ?? {
        requiredAmount: 0,
        usedInDays: new Set<number>(),
      };
      entry.requiredAmount += ing.amount * slot.servingsMultiplier;
      entry.usedInDays.add(slot.dayIndex + 1);
      if (slot.batchSourceDay !== undefined) {
        entry.usedInDays.add(slot.batchSourceDay + 1);
      }
      aggregated.set(ing.ingredientId, entry);
    }
  }

  // Ensure days when leftovers are eaten also appear in usedInDays
  for (const slot of meals) {
    if (!slot.isLeftover) continue;
    for (const ing of slot.recipe.ingredients) {
      if (pantrySet.has(ing.ingredientId)) continue;
      const entry = aggregated.get(ing.ingredientId);
      if (entry) {
        entry.usedInDays.add(slot.dayIndex + 1);
      }
    }
  }

  const items: ShoppingItem[] = [];
  for (const [ingredientId, data] of aggregated.entries()) {
    const def = INGREDIENT_MAP[ingredientId];
    const product = resolveCheapestProduct(
      ingredientId,
      allowedStores,
      catalog,
      quiz.hasLoyaltyCards,
    );
    const reqAmt = Math.ceil(data.requiredAmount);
    const effPackPrice = getEffectivePriceEur(product, quiz.hasLoyaltyCards);
    const regPackPrice = product.regularPriceEur;

    let packsNeeded = 1;
    let boughtAmount = product.packSize;
    let totalPriceEur = effPackPrice;
    let regularTotalPriceEur = regPackPrice;

    if (def.looseProduce && product.isLoose !== false && product.packUnit === 'g') {
      // Loose produce (potatoes, carrots, apples, etc.) can be weighed in 200g increments
      const weighedGrams = Math.max(200, Math.ceil(reqAmt / 100) * 100);
      const pricePerKg = product.unitPricePerBase > 0
        ? product.unitPricePerBase
        : effPackPrice / (product.packSize / 1000);
      const regPerKg = product.regularPriceEur / (product.packSize / 1000);
      packsNeeded = 1;
      boughtAmount = weighedGrams;
      totalPriceEur = round2((weighedGrams / 1000) * pricePerKg);
      regularTotalPriceEur = Math.max(totalPriceEur, round2((weighedGrams / 1000) * regPerKg));
    } else {
      packsNeeded = Math.max(1, Math.ceil(reqAmt / Math.max(1, product.packSize)));
      boughtAmount = packsNeeded * product.packSize;
      totalPriceEur = round2(packsNeeded * effPackPrice);
      regularTotalPriceEur = round2(Math.max(totalPriceEur, packsNeeded * regPackPrice));
    }

    items.push({
      id: `${product.store}-${ingredientId}`,
      ingredientId,
      ingredientNameRu: def.nameRu,
      department: def.department,
      store: product.store,
      product,
      requiredAmount: reqAmt,
      boughtAmount,
      packsNeeded,
      totalPriceEur,
      regularTotalPriceEur,
      savingsEur: round2(Math.max(0, regularTotalPriceEur - totalPriceEur)),
      usedInDays: Array.from(data.usedInDays).sort((a, b) => a - b),
    });
  }

  items.sort((a, b) => {
    if (a.store !== b.store) return a.store.localeCompare(b.store);
    if (a.department !== b.department) return a.department.localeCompare(b.department);
    return a.ingredientNameRu.localeCompare(b.ingredientNameRu, 'ru');
  });

  const totalCostEur = round2(items.reduce((s, i) => s + i.totalPriceEur, 0));
  const regularCostEur = round2(items.reduce((s, i) => s + i.regularTotalPriceEur, 0));
  const totalSavingsEur = round2(Math.max(0, regularCostEur - totalCostEur));

  return { items, totalCostEur, regularCostEur, totalSavingsEur };
}

function estimateSingleRecipeCost(
  recipe: Recipe,
  servingsMultiplier: number,
  allowedStores: StoreId[],
  catalog: CatalogData,
  quiz: QuizState,
): { cost: number; hasDiscount: boolean } {
  const pantrySet = new Set(quiz.pantryOwned);
  let cost = 0;
  let hasDiscount = false;

  for (const ing of recipe.ingredients) {
    if (pantrySet.has(ing.ingredientId)) continue;
    const prod = resolveCheapestProduct(
      ing.ingredientId,
      allowedStores,
      catalog,
      quiz.hasLoyaltyCards,
    );
    const effPrice = getEffectivePriceEur(prod, quiz.hasLoyaltyCards);
    if (prod.isOnSale && (!prod.loyaltyRequired || quiz.hasLoyaltyCards)) {
      hasDiscount = true;
    }
    const req = ing.amount * servingsMultiplier;
    const ratio = req / Math.max(1, prod.packSize);
    cost += effPrice * Math.min(2.5, Math.max(0.2, ratio));
  }

  return { cost: round2(cost), hasDiscount };
}

function scoreRecipe(
  recipe: Recipe,
  usedIngredients: Set<IngredientId>,
  recentRecipeIds: string[],
  allowedStores: StoreId[],
  catalog: CatalogData,
  quiz: QuizState,
): number {
  const pantrySet = new Set(quiz.pantryOwned);
  let score = 0;
  const { cost, hasDiscount } = estimateSingleRecipeCost(recipe, 1, allowedStores, catalog, quiz);

  // Cheaper per serving gets better score
  score -= cost * 2.2;
  if (hasDiscount) score += 2.5;

  // Reward sharing ingredients already in basket (zero-waste whole-pack synergy)
  for (const ing of recipe.ingredients) {
    if (pantrySet.has(ing.ingredientId)) continue;
    const prod = resolveCheapestProduct(ing.ingredientId, allowedStores, catalog, quiz.hasLoyaltyCards);
    if (prod.isOnSale && (!prod.loyaltyRequired || quiz.hasLoyaltyCards)) {
      score += 1.6;
    }
    if (usedIngredients.has(ing.ingredientId)) {
      score += 1.9;
    }
  }

  // Penalize repeating the exact same recipe too closely
  const recentIndex = recentRecipeIds.lastIndexOf(recipe.id);
  if (recentIndex !== -1) {
    const distance = recentRecipeIds.length - recentIndex;
    score -= distance <= 2 ? 18 : 6;
  }

  return score;
}

function buildPlanSlots(
  quiz: QuizState,
  catalog: CatalogData,
  servingsMultiplier: number,
  seedOffset = 0,
): { slots: PlannedMeal[]; safeByMeal: Record<MealType, Recipe[]>; warning?: string } {
  const safeRecipes = RECIPES.filter((r) => isRecipeSafe(r, quiz));
  const mealOrder: MealType[] = ['breakfast', 'lunch', 'dinner', 'snack'];
  const activeMeals = mealOrder.filter((m) => quiz.meals.includes(m));
  const effectiveMeals: MealType[] = activeMeals.length > 0 ? activeMeals : ['lunch', 'dinner'];

  const safeByMeal: Record<MealType, Recipe[]> = {
    breakfast: safeRecipes.filter((r) => r.mealTypes.includes('breakfast')),
    lunch: safeRecipes.filter((r) => r.mealTypes.includes('lunch')),
    dinner: safeRecipes.filter((r) => r.mealTypes.includes('dinner')),
    snack: safeRecipes.filter((r) => r.mealTypes.includes('snack')),
  };

  // Fallback if extreme combination of filters empties a specific slot
  let warning: string | undefined;
  for (const mt of effectiveMeals) {
    if (safeByMeal[mt].length === 0) {
      safeByMeal[mt] = safeRecipes;
      warning = 'Слишком жёсткие фильтры: для части приёмов пищи использованы общие безопасные рецепты.';
    }
  }
  if (safeRecipes.length === 0) {
    return {
      slots: [],
      safeByMeal,
      warning: 'По выбранным аллергенам и стоп-словам не найдено подходящих рецептов. Попробуйте ослабить ограничения.',
    };
  }

  const usedIngredients = new Set<IngredientId>();
  const recentByMeal: Record<MealType, string[]> = {
    breakfast: [],
    lunch: [],
    dinner: [],
    snack: [],
  };

  const slots: PlannedMeal[] = [];
  const batchCarry: Partial<Record<MealType, PlannedMeal>> = {};

  for (let day = 0; day < quiz.days; day++) {
    const sameDayRecipeIds = new Set<string>();
    for (const mealType of effectiveMeals) {
      // Batch cooking: if enabled & yesterday had a batchFriendly lunch/dinner that wasn't already leftover
      const canReuseBatch =
        quiz.cookForTwoDays &&
        (mealType === 'lunch' || mealType === 'dinner') &&
        day % 2 === 1 &&
        batchCarry[mealType] !== undefined;

      if (canReuseBatch && batchCarry[mealType]) {
        const source = batchCarry[mealType]!;
        // Double the source slot's multiplier so shopping list buys 2 days' worth in 1 cook
        source.servingsMultiplier = round2(servingsMultiplier * 2);
        slots.push({
          dayIndex: day,
          mealType,
          recipe: source.recipe,
          servingsMultiplier,
          isLeftover: true,
          batchSourceDay: source.dayIndex,
          estimatedMealCostEur: source.estimatedMealCostEur,
          hasDiscountedIngredient: source.hasDiscountedIngredient,
        });
        batchCarry[mealType] = undefined;
        sameDayRecipeIds.add(source.recipe.id);
        continue;
      }

      const pool = safeByMeal[mealType];
      const ranked = [...pool].sort((a, b) => {
        const sa =
          scoreRecipe(a, usedIngredients, recentByMeal[mealType], quiz.stores, catalog, quiz) -
          (sameDayRecipeIds.has(a.id) ? 50 : 0);
        const sb =
          scoreRecipe(b, usedIngredients, recentByMeal[mealType], quiz.stores, catalog, quiz) -
          (sameDayRecipeIds.has(b.id) ? 50 : 0);
        return sb - sa;
      });

      const pickIdx = seedOffset > 0 && ranked.length > 1
        ? (seedOffset + day) % Math.min(3, ranked.length)
        : 0;
      const chosen = ranked[pickIdx] ?? ranked[0];
      sameDayRecipeIds.add(chosen.id);

      for (const ing of chosen.ingredients) {
        usedIngredients.add(ing.ingredientId);
      }
      recentByMeal[mealType].push(chosen.id);

      const est = estimateSingleRecipeCost(chosen, servingsMultiplier, quiz.stores, catalog, quiz);
      const slot: PlannedMeal = {
        dayIndex: day,
        mealType,
        recipe: chosen,
        servingsMultiplier,
        isLeftover: false,
        estimatedMealCostEur: est.cost,
        hasDiscountedIngredient: est.hasDiscount,
      };
      slots.push(slot);

      if (quiz.cookForTwoDays && (mealType === 'lunch' || mealType === 'dinner') && chosen.batchFriendly && day < quiz.days - 1) {
        batchCarry[mealType] = slot;
      } else {
        batchCarry[mealType] = undefined;
      }
    }
  }

  return { slots, safeByMeal, warning };
}

export function generateMealPlan(
  quiz: QuizState,
  catalog: CatalogData,
  seedOffset = 0,
): MealPlanResult {
  const allowedStores: StoreId[] = quiz.stores.length > 0 ? quiz.stores : ['rimi'];
  const servingsMultiplier = getServingsMultiplier(quiz);

  const { slots, safeByMeal, warning } = buildPlanSlots(
    { ...quiz, stores: allowedStores },
    catalog,
    servingsMultiplier,
    seedOffset,
  );

  let cart = buildShoppingListForMeals(slots, allowedStores, catalog, quiz);

  // Iterative whole-pack budget optimization: if over budget, swap highest-cost slots with cheaper safe recipes
  if (slots.length > 0 && cart.totalCostEur > quiz.budgetEur) {
    for (let iter = 0; iter < 12 && cart.totalCostEur > quiz.budgetEur; iter++) {
      let bestImprovement: { slotIdx: number; recipe: Recipe; newCost: number } | null = null;

      // Sort cookable slots by estimated cost descending
      const candidateSlots = slots
        .map((s, idx) => ({ s, idx }))
        .filter(({ s }) => !s.isLeftover)
        .sort((a, b) => b.s.estimatedMealCostEur - a.s.estimatedMealCostEur)
        .slice(0, 6);

      for (const { s, idx } of candidateSlots) {
        const linkedLeftoverIdx = slots.findIndex(
          (other) => other.isLeftover && other.batchSourceDay === s.dayIndex && other.mealType === s.mealType,
        );
        const pool = safeByMeal[s.mealType]
          .filter((r) => r.id !== s.recipe.id)
          .sort(
            (a, b) =>
              estimateSingleRecipeCost(a, 1, allowedStores, catalog, quiz).cost -
              estimateSingleRecipeCost(b, 1, allowedStores, catalog, quiz).cost,
          )
          .slice(0, 5);

        for (const alt of pool) {
          const prevRecipe = s.recipe;
          const prevMult = s.servingsMultiplier;
          s.recipe = alt;
          if (linkedLeftoverIdx !== -1) {
            slots[linkedLeftoverIdx].recipe = alt;
          }
          const testCart = buildShoppingListForMeals(slots, allowedStores, catalog, quiz);
          if (
            testCart.totalCostEur < cart.totalCostEur &&
            (!bestImprovement || testCart.totalCostEur < bestImprovement.newCost)
          ) {
            bestImprovement = { slotIdx: idx, recipe: alt, newCost: testCart.totalCostEur };
          }
          s.recipe = prevRecipe;
          s.servingsMultiplier = prevMult;
          if (linkedLeftoverIdx !== -1) {
            slots[linkedLeftoverIdx].recipe = prevRecipe;
          }
        }
      }

      if (!bestImprovement) break;

      const target = slots[bestImprovement.slotIdx];
      target.recipe = bestImprovement.recipe;
      const est = estimateSingleRecipeCost(bestImprovement.recipe, servingsMultiplier, allowedStores, catalog, quiz);
      target.estimatedMealCostEur = est.cost;
      target.hasDiscountedIngredient = est.hasDiscount;

      const linkedLeftover = slots.find(
        (other) =>
          other.isLeftover && other.batchSourceDay === target.dayIndex && other.mealType === target.mealType,
      );
      if (linkedLeftover) {
        linkedLeftover.recipe = bestImprovement.recipe;
        linkedLeftover.estimatedMealCostEur = est.cost;
        linkedLeftover.hasDiscountedIngredient = est.hasDiscount;
      }

      cart = buildShoppingListForMeals(slots, allowedStores, catalog, quiz);
    }
  }

  return finalizeMealPlanResult(slots, quiz, catalog, servingsMultiplier, allowedStores, warning);
}

export function finalizeMealPlanResult(
  slots: PlannedMeal[],
  quiz: QuizState,
  catalog: CatalogData,
  servingsMultiplier: number,
  allowedStores: StoreId[],
  warningMessage?: string,
): MealPlanResult {
  const cart = buildShoppingListForMeals(slots, allowedStores, catalog, quiz);

  const daysMap = new Map<number, PlannedMeal[]>();
  for (let d = 0; d < quiz.days; d++) daysMap.set(d, []);
  for (const s of slots) {
    const arr = daysMap.get(s.dayIndex) ?? [];
    arr.push(s);
    daysMap.set(s.dayIndex, arr);
  }

  const days: PlannedDay[] = Array.from(daysMap.entries()).map(([dayIndex, meals]) => ({
    dayIndex,
    label: `День ${dayIndex + 1}`,
    meals,
    totalKcal: meals.reduce((sum, m) => sum + m.recipe.kcal, 0),
  }));

  const singleStoreOptions: StoreComparisonOption[] = allowedStores
    .map((store) => {
      const storeCart = buildShoppingListForMeals(slots, [store], catalog, quiz);
      return {
        store,
        totalCostEur: storeCart.totalCostEur,
        regularCostEur: storeCart.regularCostEur,
        savingsEur: storeCart.totalSavingsEur,
        items: storeCart.items,
      };
    })
    .sort((a, b) => a.totalCostEur - b.totalCostEur);

  const bestSingleStore = singleStoreOptions[0] ?? null;
  const remainingBudgetEur = round2(quiz.budgetEur - cart.totalCostEur);

  return {
    days,
    shoppingList: cart.items,
    totalCostEur: cart.totalCostEur,
    regularCostEur: cart.regularCostEur,
    totalSavingsEur: cart.totalSavingsEur,
    budgetEur: quiz.budgetEur,
    remainingBudgetEur,
    servingsMultiplier,
    singleStoreOptions,
    bestSingleStore,
    relaxedBudget: cart.totalCostEur > quiz.budgetEur,
    warningMessage,
  };
}

export function swapMealInPlan(
  plan: MealPlanResult,
  dayIndex: number,
  mealType: MealType,
  newRecipe: Recipe,
  quiz: QuizState,
  catalog: CatalogData,
): MealPlanResult {
  const allowedStores: StoreId[] = quiz.stores.length > 0 ? quiz.stores : ['rimi'];
  const allSlots: PlannedMeal[] = plan.days.flatMap((d) => d.meals.map((m) => ({ ...m })));

  const target = allSlots.find((m) => m.dayIndex === dayIndex && m.mealType === mealType);
  if (!target) return plan;

  const est = estimateSingleRecipeCost(newRecipe, plan.servingsMultiplier, allowedStores, catalog, quiz);
  target.recipe = newRecipe;
  target.estimatedMealCostEur = est.cost;
  target.hasDiscountedIngredient = est.hasDiscount;
  target.isLeftover = false;
  target.batchSourceDay = undefined;

  // If this slot was a batch source for the next day, sync or decouple cleanly
  const linked = allSlots.find((m) => m.isLeftover && m.batchSourceDay === dayIndex && m.mealType === mealType);
  if (linked) {
    if (newRecipe.batchFriendly) {
      linked.recipe = newRecipe;
      linked.estimatedMealCostEur = est.cost;
      linked.hasDiscountedIngredient = est.hasDiscount;
      target.servingsMultiplier = round2(plan.servingsMultiplier * 2);
    } else {
      linked.isLeftover = false;
      linked.batchSourceDay = undefined;
      target.servingsMultiplier = plan.servingsMultiplier;
    }
  }

  return finalizeMealPlanResult(
    allSlots,
    quiz,
    catalog,
    plan.servingsMultiplier,
    allowedStores,
    plan.warningMessage,
  );
}

export function getDishAlternatives(
  plan: MealPlanResult,
  dayIndex: number,
  mealType: MealType,
  quiz: QuizState,
  catalog: CatalogData,
): DishAlternative[] {
  const allowedStores: StoreId[] = quiz.stores.length > 0 ? quiz.stores : ['rimi'];
  const allSlots = plan.days.flatMap((d) => d.meals);
  const currentSlot = allSlots.find((m) => m.dayIndex === dayIndex && m.mealType === mealType);
  if (!currentSlot) return [];

  const basketIngs = new Set(plan.shoppingList.map((i) => i.ingredientId));
  const safePool = RECIPES.filter(
    (r) => r.id !== currentSlot.recipe.id && r.mealTypes.includes(mealType) && isRecipeSafe(r, quiz),
  );

  const alternatives: DishAlternative[] = safePool.map((candidate) => {
    const nextPlan = swapMealInPlan(plan, dayIndex, mealType, candidate, quiz, catalog);
    const deltaEur = round2(nextPlan.totalCostEur - plan.totalCostEur);
    const est = estimateSingleRecipeCost(candidate, 1, allowedStores, catalog, quiz);
    const sharedIngredientsCount = candidate.ingredients.filter((i) => basketIngs.has(i.ingredientId)).length;
    return {
      recipe: candidate,
      deltaEur,
      newTotalCostEur: nextPlan.totalCostEur,
      usesDiscount: est.hasDiscount,
      sharedIngredientsCount,
    };
  });

  alternatives.sort((a, b) => {
    if (a.deltaEur !== b.deltaEur) return a.deltaEur - b.deltaEur;
    return b.sharedIngredientsCount - a.sharedIngredientsCount;
  });

  return alternatives.slice(0, 6);
}

export function getDefaultBudgetEstimate(quiz: Pick<QuizState, 'adults' | 'childrenAges' | 'days' | 'meals'>): number {
  const mult = getServingsMultiplier({
    ...quiz,
    stores: ['rimi'],
    hasLoyaltyCards: true,
    cookForTwoDays: true,
    budgetEur: 50,
    allergies: [],
    dislikes: [],
    customStopWords: [],
    pantryOwned: [],
  });
  const mealFactor = Math.max(1, quiz.meals.length) / 3;
  // ~4.60 € per adult-equivalent per day for 3 meals in Estonia
  return Math.max(15, Math.round(mult * quiz.days * 4.6 * mealFactor));
}

export const ALL_INGREDIENT_COUNT = INGREDIENTS.length;
