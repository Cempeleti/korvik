import { useCallback, useEffect, useState } from 'react';
import { Basket, CaretLeft, CaretRight, Check } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import {
  generateMealPlan,
  getDefaultBudgetEstimate,
  swapMealInPlan,
} from '@shared/planner';
import type {
  AllergenId,
  CatalogData,
  DislikeId,
  IngredientId,
  MealPlanResult,
  MealType,
  QuizState,
  Recipe,
  StoreId,
} from '@shared/types';
import { BrandHeader } from './components/BrandHeader';
import { InterstitialCalc } from './components/InterstitialCalc';
import { StoreBadge } from './components/StoreBadge';
import { StepBudget } from './components/quiz/StepBudget';
import { StepHousehold } from './components/quiz/StepHousehold';
import { StepMealsDays } from './components/quiz/StepMealsDays';
import { StepPantry } from './components/quiz/StepPantry';
import { StepRestrictions } from './components/quiz/StepRestrictions';
import { StepStores } from './components/quiz/StepStores';
import { ResultDashboard } from './components/result/ResultDashboard';
import {
  EMPTY_FALLBACK_CATALOG,
  fetchCatalog,
  refreshCatalogRemote,
} from './lib/api';
import {
  loadCheckedItems,
  loadQuizState,
  loadSavedPlan,
  loadScreen,
  saveCheckedItems,
  savePlan,
  saveQuizState,
  saveScreen,
  type AppScreen,
} from './lib/storage';

const STEP_TITLES = [
  'Магазины',
  'Кто ест',
  'Дни и приёмы пищи',
  'Бюджет',
  'Аллергии и вкусы',
  'Что есть дома',
];

export function App() {
  const [quiz, setQuiz] = useState<QuizState>(() => loadQuizState());
  const [screen, setScreen] = useState<AppScreen>(() => loadScreen());
  const [step, setStep] = useState(0);
  const [catalog, setCatalog] = useState<CatalogData>(EMPTY_FALLBACK_CATALOG);
  const [plan, setPlan] = useState<MealPlanResult | null>(() => loadSavedPlan());
  const [checkedIds, setCheckedIds] = useState<string[]>(() => loadCheckedItems());
  const [refreshing, setRefreshing] = useState(false);
  const [seedOffset, setSeedOffset] = useState(0);

  useEffect(() => {
    fetchCatalog()
      .then((data) => {
        setCatalog(data);
        if (screen === 'result' && !plan) {
          const generated = generateMealPlan(quiz, data, 0);
          setPlan(generated);
          savePlan(generated);
        }
      })
      .catch(() => {
        // Fallback catalog remains active if API unreachable
      });
  }, []);

  useEffect(() => {
    saveQuizState(quiz);
  }, [quiz]);

  useEffect(() => {
    saveScreen(screen);
  }, [screen]);

  const updateQuiz = useCallback((patch: Partial<QuizState>) => {
    setQuiz((prev) => ({ ...prev, ...patch }));
  }, []);

  const toggleStore = (store: StoreId) => {
    const exists = quiz.stores.includes(store);
    const next = exists
      ? quiz.stores.filter((s) => s !== store)
      : [...quiz.stores, store];
    updateQuiz({ stores: next });
  };

  const toggleMeal = (meal: MealType) => {
    const exists = quiz.meals.includes(meal);
    if (exists && quiz.meals.length === 1) return;
    const next = exists
      ? quiz.meals.filter((m) => m !== meal)
      : [...quiz.meals, meal];
    updateQuiz({ meals: next });
  };

  const toggleAllergy = (id: AllergenId) => {
    const next = quiz.allergies.includes(id)
      ? quiz.allergies.filter((a) => a !== id)
      : [...quiz.allergies, id];
    updateQuiz({ allergies: next });
  };

  const toggleDislike = (id: DislikeId) => {
    const next = quiz.dislikes.includes(id)
      ? quiz.dislikes.filter((d) => d !== id)
      : [...quiz.dislikes, id];
    updateQuiz({ dislikes: next });
  };

  const addStopWord = (word: string) => {
    const lower = word.toLowerCase();
    if (!quiz.customStopWords.some((w) => w.toLowerCase() === lower)) {
      updateQuiz({ customStopWords: [...quiz.customStopWords, word] });
    }
  };

  const removeStopWord = (word: string) => {
    updateQuiz({
      customStopWords: quiz.customStopWords.filter((w) => w !== word),
    });
  };

  const togglePantry = (id: IngredientId) => {
    const next = quiz.pantryOwned.includes(id)
      ? quiz.pantryOwned.filter((p) => p !== id)
      : [...quiz.pantryOwned, id];
    updateQuiz({ pantryOwned: next });
  };

  const handleNext = () => {
    if (step === 2) {
      const suggested = getDefaultBudgetEstimate(quiz);
      if (quiz.budgetEur === 45 || Math.abs(quiz.budgetEur - suggested) > suggested * 0.8) {
        updateQuiz({ budgetEur: suggested });
      }
    }

    if (step < STEP_TITLES.length - 1) {
      setStep((s) => s + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const generated = generateMealPlan(quiz, catalog, 0);
    setPlan(generated);
    savePlan(generated);
    setCheckedIds([]);
    saveCheckedItems([]);
    setScreen('calculating');
  };

  const handleSkipRestrictions = () => {
    updateQuiz({ allergies: [], dislikes: [], customStopWords: [] });
    setStep(5);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      saveCheckedItems(next);
      return next;
    });
  };

  const handleSwapMeal = (dayIndex: number, mealType: MealType, newRecipe: Recipe) => {
    if (!plan) return;
    const next = swapMealInPlan(plan, dayIndex, mealType, newRecipe, quiz, catalog);
    setPlan(next);
    savePlan(next);
  };

  const handleRebuildPlan = () => {
    const nextSeed = seedOffset + 1;
    setSeedOffset(nextSeed);
    const next = generateMealPlan(quiz, catalog, nextSeed);
    setPlan(next);
    savePlan(next);
  };

  const handleEnableBatchAndRebuild = () => {
    const updated = { ...quiz, cookForTwoDays: true };
    setQuiz(updated);
    const next = generateMealPlan(updated, catalog, seedOffset);
    setPlan(next);
    savePlan(next);
  };

  const handleRefreshPrices = async () => {
    setRefreshing(true);
    try {
      const fresh = await refreshCatalogRemote();
      setCatalog(fresh);
      const next = generateMealPlan(quiz, fresh, seedOffset);
      setPlan(next);
      savePlan(next);
    } finally {
      setRefreshing(false);
    }
  };

  if (screen === 'calculating') {
    return (
      <InterstitialCalc
        onDone={() => {
          if (!plan) {
            const generated = generateMealPlan(quiz, catalog, 0);
            setPlan(generated);
            savePlan(generated);
          }
          setScreen('result');
        }}
      />
    );
  }

  if (screen === 'result' && plan) {
    return (
      <ResultDashboard
        plan={plan}
        quiz={quiz}
        catalog={catalog}
        checkedIds={checkedIds}
        refreshing={refreshing}
        onToggleChecked={handleToggleChecked}
        onSwapMeal={handleSwapMeal}
        onRebuildPlan={handleRebuildPlan}
        onRefreshPrices={handleRefreshPrices}
        onEditQuiz={() => {
          setStep(0);
          setScreen('quiz');
        }}
        onEnableBatchAndRebuild={handleEnableBatchAndRebuild}
      />
    );
  }

  const canProceed = step === 0 ? quiz.stores.length > 0 : true;
  const ctaLabel =
    step === STEP_TITLES.length - 1 ? 'Подобрать рацион по скидкам' : 'Далее';

  const activeDealsCount = quiz.stores.reduce(
    (sum, s) => sum + (catalog.storeStats[s]?.discountedCount ?? 0),
    0,
  );
  const restrictionsCount =
    quiz.allergies.length + quiz.dislikes.length + quiz.customStopWords.length;

  return (
    <div className="min-h-[100dvh] lg:grid lg:grid-cols-[340px_1fr] xl:grid-cols-[380px_1fr]">
      {/* Desktop Deep Nordic Pine Sidebar */}
      <aside className="hidden lg:flex flex-col justify-between bg-[#12372A] px-7 py-8 text-white">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12 text-[#52D18A]">
              <Basket size={20} weight="bold" />
            </span>
            <div>
              <span className="text-xl font-extrabold tracking-tight">Korvik</span>
              <p className="text-xs font-medium text-white/65">
                Рацион и скидки Эстонии
              </p>
            </div>
          </div>

          {/* 6-step vertical progress */}
          <ol className="mt-10 space-y-2">
            {STEP_TITLES.map((title, idx) => {
              const completed = idx < step;
              const current = idx === step;
              return (
                <li key={title}>
                  <button
                    type="button"
                    disabled={idx > step}
                    onClick={() => {
                      if (idx < step) setStep(idx);
                    }}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                      current
                        ? 'bg-white/12 font-bold text-white'
                        : completed
                          ? 'font-semibold text-white/85 hover:bg-white/6'
                          : 'font-medium text-white/40 cursor-default'
                    }`}
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-extrabold tabular-nums ${
                        completed
                          ? 'bg-[#52D18A] text-[#12372A]'
                          : current
                            ? 'bg-white text-[#12372A]'
                            : 'border border-white/25 text-white/50'
                      }`}
                    >
                      {completed ? <Check size={13} weight="bold" /> : idx + 1}
                    </span>
                    <span>{title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Live Basket Preview Card */}
        <div className="rounded-2xl border border-white/12 bg-white/8 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white/70">Параметры плана</span>
            {activeDealsCount > 0 ? (
              <span className="text-xs font-bold text-[#52D18A] tabular-nums">
                {activeDealsCount} акций
              </span>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            {quiz.stores.length > 0 ? (
              quiz.stores.map((sid) => <StoreBadge key={sid} store={sid} size="sm" />)
            ) : (
              <span className="text-xs text-white/60">Магазины не выбраны</span>
            )}
          </div>

          <div className="mt-3.5 grid grid-cols-2 gap-y-2 border-t border-white/12 pt-3 text-xs tabular-nums">
            <div>
              <span className="text-white/60">Люди: </span>
              <span className="font-bold text-white">
                {quiz.adults} взр.
                {quiz.childrenAges.length > 0 ? ` + ${quiz.childrenAges.length} дет.` : ''}
              </span>
            </div>
            <div>
              <span className="text-white/60">Срок: </span>
              <span className="font-bold text-white">{quiz.days} дн.</span>
            </div>
            <div>
              <span className="text-white/60">Бюджет: </span>
              <span className="font-bold text-[#52D18A]">{quiz.budgetEur} €</span>
            </div>
            <div>
              <span className="text-white/60">Фильтры: </span>
              <span className="font-bold text-white">
                {restrictionsCount > 0 ? `${restrictionsCount} искл.` : 'без огр.'}
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* Focused Workspace */}
      <div className="mx-auto flex min-h-[100dvh] w-full max-w-[460px] lg:max-w-[600px] flex-col px-4 sm:px-6 lg:px-10 lg:py-10">
        <BrandHeader
          stepIndex={step}
          totalSteps={STEP_TITLES.length}
          stepTitle={STEP_TITLES[step]}
          onBack={step > 0 ? () => setStep((s) => Math.max(0, s - 1)) : undefined}
        />

        <main className="flex-1 pt-2 pb-28 lg:pb-8 lg:flex lg:flex-col lg:justify-center">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16, ease: 'easeOut' }}
            >
              {step === 0 ? (
                <StepStores
                  stores={quiz.stores}
                  hasLoyaltyCards={quiz.hasLoyaltyCards}
                  catalog={catalog}
                  onToggleStore={toggleStore}
                  onToggleLoyalty={() =>
                    updateQuiz({ hasLoyaltyCards: !quiz.hasLoyaltyCards })
                  }
                />
              ) : null}

              {step === 1 ? (
                <StepHousehold
                  adults={quiz.adults}
                  childrenAges={quiz.childrenAges}
                  onChangeAdults={(adults) => updateQuiz({ adults })}
                  onChangeChildren={(childrenAges) => updateQuiz({ childrenAges })}
                />
              ) : null}

              {step === 2 ? (
                <StepMealsDays
                  days={quiz.days}
                  meals={quiz.meals}
                  cookForTwoDays={quiz.cookForTwoDays}
                  onChangeDays={(days) => updateQuiz({ days })}
                  onToggleMeal={toggleMeal}
                  onToggleBatch={() =>
                    updateQuiz({ cookForTwoDays: !quiz.cookForTwoDays })
                  }
                />
              ) : null}

              {step === 3 ? (
                <StepBudget
                  budgetEur={quiz.budgetEur}
                  adults={quiz.adults}
                  childrenAges={quiz.childrenAges}
                  days={quiz.days}
                  meals={quiz.meals}
                  onChangeBudget={(budgetEur) => updateQuiz({ budgetEur })}
                />
              ) : null}

              {step === 4 ? (
                <StepRestrictions
                  allergies={quiz.allergies}
                  dislikes={quiz.dislikes}
                  customStopWords={quiz.customStopWords}
                  onToggleAllergy={toggleAllergy}
                  onToggleDislike={toggleDislike}
                  onAddStopWord={addStopWord}
                  onRemoveStopWord={removeStopWord}
                />
              ) : null}

              {step === 5 ? (
                <StepPantry
                  pantryOwned={quiz.pantryOwned}
                  onTogglePantry={togglePantry}
                />
              ) : null}
            </motion.div>
          </AnimatePresence>

          {/* Desktop inline action bar */}
          <div className="hidden lg:block mt-8 pt-6 border-t border-[#E4E8E3]">
            <div className="flex items-center justify-between gap-3">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.max(0, s - 1))}
                  className="btn-secondary inline-flex h-12 items-center gap-1.5 px-5 text-sm"
                >
                  <CaretLeft size={16} weight="bold" />
                  Назад
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2.5">
                {step === 4 ? (
                  <button
                    type="button"
                    onClick={handleSkipRestrictions}
                    className="btn-secondary h-12 px-5 text-sm"
                  >
                    Пропустить — ем всё
                  </button>
                ) : null}

                <button
                  type="button"
                  disabled={!canProceed}
                  onClick={handleNext}
                  className="btn-primary inline-flex h-12 items-center justify-center gap-1.5 px-6 text-sm"
                >
                  <span>{ctaLabel}</span>
                  <CaretRight size={16} weight="bold" />
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Mobile sticky bottom CTA bar */}
        <div className="sticky bottom-0 left-0 right-0 bg-gradient-to-t from-[#F5F6F4] via-[#F5F6F4]/95 to-transparent pt-4 safe-bottom-bar lg:hidden">
          <div className="space-y-2">
            <button
              type="button"
              disabled={!canProceed}
              onClick={handleNext}
              className="btn-primary flex h-13.5 w-full items-center justify-center gap-1.5 px-5 text-[15px]"
            >
              <span>{ctaLabel}</span>
              <CaretRight size={17} weight="bold" />
            </button>

            {step === 4 ? (
              <button
                type="button"
                onClick={handleSkipRestrictions}
                className="btn-secondary w-full py-3 text-xs"
              >
                Пропустить — ограничений нет
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;
