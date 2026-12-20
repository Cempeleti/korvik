import { STORE_IDS, type MealPlanResult, type QuizState } from '@shared/types';

const QUIZ_KEY = 'korvik_quiz_v1';
const PLAN_KEY = 'korvik_plan_v1';
const CHECKED_KEY = 'korvik_checked_items_v1';
const SCREEN_KEY = 'korvik_screen_v1';

export const DEFAULT_QUIZ_STATE: QuizState = {
  stores: [...STORE_IDS],
  hasLoyaltyCards: true,
  adults: 2,
  childrenAges: [],
  days: 5,
  meals: ['breakfast', 'lunch', 'dinner'],
  cookForTwoDays: true,
  budgetEur: 45,
  allergies: [],
  dislikes: [],
  customStopWords: [],
  pantryOwned: ['salt_spices', 'sunflower_oil', 'olive_oil', 'flour', 'sugar'],
};

export type AppScreen = 'quiz' | 'calculating' | 'result';

export function loadQuizState(): QuizState {
  try {
    const raw = localStorage.getItem(QUIZ_KEY);
    if (!raw) return DEFAULT_QUIZ_STATE;
    const parsed = JSON.parse(raw) as Partial<QuizState>;
    return {
      ...DEFAULT_QUIZ_STATE,
      ...parsed,
      stores: Array.isArray(parsed.stores) && parsed.stores.length > 0 ? parsed.stores : DEFAULT_QUIZ_STATE.stores,
      meals: Array.isArray(parsed.meals) && parsed.meals.length > 0 ? parsed.meals : DEFAULT_QUIZ_STATE.meals,
    };
  } catch {
    return DEFAULT_QUIZ_STATE;
  }
}

export function saveQuizState(quiz: QuizState): void {
  try {
    localStorage.setItem(QUIZ_KEY, JSON.stringify(quiz));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSavedPlan(): MealPlanResult | null {
  try {
    const raw = localStorage.getItem(PLAN_KEY);
    return raw ? (JSON.parse(raw) as MealPlanResult) : null;
  } catch {
    return null;
  }
}

export function savePlan(plan: MealPlanResult | null): void {
  try {
    if (!plan) {
      localStorage.removeItem(PLAN_KEY);
      return;
    }
    localStorage.setItem(PLAN_KEY, JSON.stringify(plan));
  } catch {
    // Ignore
  }
}

export function loadCheckedItems(): string[] {
  try {
    const raw = localStorage.getItem(CHECKED_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export function saveCheckedItems(ids: string[]): void {
  try {
    localStorage.setItem(CHECKED_KEY, JSON.stringify(ids));
  } catch {
    // Ignore
  }
}

export function loadScreen(): AppScreen {
  try {
    const val = localStorage.getItem(SCREEN_KEY);
    if (val === 'result') return 'result';
    return 'quiz';
  } catch {
    return 'quiz';
  }
}

export function saveScreen(screen: AppScreen): void {
  try {
    localStorage.setItem(SCREEN_KEY, screen === 'result' ? 'result' : 'quiz');
  } catch {
    // Ignore
  }
}
