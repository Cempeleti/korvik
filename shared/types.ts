export const STORE_IDS = ['rimi', 'maxima', 'coop', 'selver'] as const;
export type StoreId = (typeof STORE_IDS)[number];

export type MealType = 'breakfast' | 'lunch' | 'dinner' | 'snack';

export type Department = 'produce' | 'meat_fish' | 'dairy' | 'grains' | 'pantry';

export type BaseUnit = 'g' | 'ml' | 'pcs';

export type AllergenId =
  | 'nuts'
  | 'gluten'
  | 'lactose'
  | 'peanuts'
  | 'seafood'
  | 'eggs'
  | 'honey'
  | 'soy'
  | 'fish'
  | 'citrus'
  | 'sesame';

export type DislikeId =
  | 'mushrooms'
  | 'onion'
  | 'garlic'
  | 'olives'
  | 'eggplant'
  | 'cilantro'
  | 'spicy'
  | 'sugar'
  | 'pork'
  | 'red_meat'
  | 'beef'
  | 'fish_taste'
  | 'cottage_cheese'
  | 'buckwheat';

export type IngredientId =
  | 'chicken_fillet'
  | 'chicken_thigh'
  | 'pork_meat'
  | 'ground_meat'
  | 'beef_meat'
  | 'salmon'
  | 'white_fish'
  | 'tuna_canned'
  | 'eggs'
  | 'milk'
  | 'kefir'
  | 'sour_cream'
  | 'greek_yogurt'
  | 'curd'
  | 'cheese'
  | 'butter'
  | 'cream'
  | 'tofu'
  | 'potato'
  | 'carrot'
  | 'onion'
  | 'garlic'
  | 'tomato'
  | 'cucumber'
  | 'bell_pepper'
  | 'broccoli'
  | 'cabbage'
  | 'zucchini'
  | 'mushrooms'
  | 'spinach'
  | 'apple'
  | 'banana'
  | 'orange'
  | 'berries'
  | 'oats'
  | 'buckwheat'
  | 'rice'
  | 'pasta'
  | 'lentils'
  | 'beans_canned'
  | 'tomato_paste'
  | 'bread'
  | 'tortilla'
  | 'peanut_butter'
  | 'nuts'
  | 'honey'
  | 'olive_oil'
  | 'sunflower_oil'
  | 'flour'
  | 'sugar'
  | 'salt_spices'
  | 'soy_sauce';

export interface IngredientMatchRule {
  include: RegExp[];
  exclude?: RegExp[];
}

export interface IngredientDef {
  id: IngredientId;
  nameRu: string;
  nameEt: string;
  department: Department;
  baseUnit: BaseUnit;
  defaultPackSize: number;
  looseProduce?: boolean;
  allergens: AllergenId[];
  dislikeTags: DislikeId[];
  isPantryStaple?: boolean;
  estimatedPriceEur: number;
  matchRules: IngredientMatchRule;
}

export interface MatchedProduct {
  id: string;
  store: StoreId;
  ingredientId: IngredientId;
  title: string;
  priceEur: number;
  regularPriceEur: number;
  discountPct: number;
  isOnSale: boolean;
  loyaltyRequired: boolean;
  packSize: number;
  packUnit: BaseUnit;
  isLoose?: boolean;
  unitPricePerBase: number; // €/kg, €/l, or €/pc
  imageUrl?: string;
  productUrl?: string;
  validTo?: string;
  isEstimated: boolean;
}

export interface DiscountProduct {
  id: string;
  store: StoreId;
  title: string;
  priceEur: number;
  regularPriceEur: number;
  discountPct: number;
  loyaltyRequired: boolean;
  unitPriceLabel?: string;
  categoryLabel: string;
  imageUrl?: string;
  productUrl?: string;
  matchedIngredientId?: IngredientId;
}

export interface StoreStat {
  totalScraped: number;
  discountedCount: number;
  matchedIngredients: number;
  status: 'live' | 'partial' | 'fallback';
  sourceLabel: string;
}

export interface CatalogData {
  updatedAt: string;
  storeStats: Record<StoreId, StoreStat>;
  ingredientPrices: Partial<Record<IngredientId, Partial<Record<StoreId, MatchedProduct[]>>>>;
  featuredDiscounts: DiscountProduct[];
}

export interface RecipeIngredient {
  ingredientId: IngredientId;
  amount: number; // per 1 adult serving in baseUnit (g, ml, pcs)
}

export interface Recipe {
  id: string;
  title: string;
  mealTypes: MealType[];
  cookMinutes: number;
  batchFriendly: boolean;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
  tags: string[];
  ingredients: RecipeIngredient[];
  steps: string[];
}

export interface QuizState {
  stores: StoreId[];
  hasLoyaltyCards: boolean;
  adults: number;
  childrenAges: number[];
  days: number;
  meals: MealType[];
  cookForTwoDays: boolean;
  budgetEur: number;
  allergies: AllergenId[];
  dislikes: DislikeId[];
  customStopWords: string[];
  pantryOwned: IngredientId[];
}

export interface PlannedMeal {
  dayIndex: number; // 0-based
  mealType: MealType;
  recipe: Recipe;
  servingsMultiplier: number;
  isLeftover: boolean;
  batchSourceDay?: number;
  estimatedMealCostEur: number;
  hasDiscountedIngredient: boolean;
}

export interface PlannedDay {
  dayIndex: number;
  label: string;
  meals: PlannedMeal[];
  totalKcal: number;
}

export interface ShoppingItem {
  id: string;
  ingredientId: IngredientId;
  ingredientNameRu: string;
  department: Department;
  store: StoreId;
  product: MatchedProduct;
  requiredAmount: number;
  boughtAmount: number;
  packsNeeded: number;
  totalPriceEur: number;
  regularTotalPriceEur: number;
  savingsEur: number;
  usedInDays: number[];
}

export interface StoreComparisonOption {
  store: StoreId;
  totalCostEur: number;
  regularCostEur: number;
  savingsEur: number;
  items: ShoppingItem[];
}

export interface MealPlanResult {
  days: PlannedDay[];
  shoppingList: ShoppingItem[];
  totalCostEur: number;
  regularCostEur: number;
  totalSavingsEur: number;
  budgetEur: number;
  remainingBudgetEur: number;
  servingsMultiplier: number;
  singleStoreOptions: StoreComparisonOption[];
  bestSingleStore: StoreComparisonOption | null;
  relaxedBudget: boolean;
  warningMessage?: string;
}

export interface DishAlternative {
  recipe: Recipe;
  deltaEur: number;
  newTotalCostEur: number;
  usesDiscount: boolean;
  sharedIngredientsCount: number;
}
