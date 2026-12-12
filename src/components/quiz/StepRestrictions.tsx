import { useState } from 'react';
import {
  Check,
  Drop,
  Egg,
  Fish,
  Flame,
  Grains,
  Leaf,
  Nut,
  OrangeSlice,
  Plus,
  Prohibit,
  Shrimp,
  X,
} from '@phosphor-icons/react';
import { ALLERGY_OPTIONS, DISLIKE_OPTIONS } from '@shared/ingredients';
import type { AllergenId, DislikeId } from '@shared/types';

interface StepRestrictionsProps {
  allergies: AllergenId[];
  dislikes: DislikeId[];
  customStopWords: string[];
  onToggleAllergy: (id: AllergenId) => void;
  onToggleDislike: (id: DislikeId) => void;
  onAddStopWord: (word: string) => void;
  onRemoveStopWord: (word: string) => void;
}

function AllergyIcon({ id }: { id: AllergenId }) {
  switch (id) {
    case 'nuts':
    case 'peanuts':
      return <Nut size={18} weight="regular" />;
    case 'gluten':
      return <Grains size={18} weight="regular" />;
    case 'lactose':
      return <Drop size={18} weight="regular" />;
    case 'seafood':
      return <Shrimp size={18} weight="regular" />;
    case 'eggs':
      return <Egg size={18} weight="regular" />;
    case 'fish':
      return <Fish size={18} weight="regular" />;
    case 'citrus':
      return <OrangeSlice size={18} weight="regular" />;
    default:
      return <Prohibit size={18} weight="regular" />;
  }
}

function DislikeIcon({ id }: { id: DislikeId }) {
  if (id === 'spicy') return <Flame size={18} weight="regular" />;
  if (id === 'cilantro' || id === 'olives') return <Leaf size={18} weight="regular" />;
  return <Prohibit size={18} weight="regular" />;
}

export function StepRestrictions({
  allergies,
  dislikes,
  customStopWords,
  onToggleAllergy,
  onToggleDislike,
  onAddStopWord,
  onRemoveStopWord,
}: StepRestrictionsProps) {
  const [input, setInput] = useState('');

  const submitStopWord = () => {
    const trimmed = input.trim();
    if (trimmed.length >= 2) {
      onAddStopWord(trimmed);
      setInput('');
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] sm:text-[28px] font-extrabold leading-[1.15] tracking-[-0.02em] text-[#111614]">
          Аллергии и что ты не любишь
        </h1>
        <p className="mt-2 text-sm font-medium text-[#4E5954]">
          Если ограничений нет — просто нажми «Пропустить» ниже.
        </p>
      </div>

      {/* Allergies section */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-bold text-[#4E5954]">
            Аллергии — строгое исключение
          </h2>
          {allergies.length > 0 ? (
            <span className="text-xs font-bold text-[#12372A] tabular-nums">
              Выбрано: {allergies.length}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {ALLERGY_OPTIONS.map((item) => {
            const active = allergies.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleAllergy(item.id)}
                aria-pressed={active}
                className={`korvik-tile relative flex flex-col items-center justify-center px-1.5 py-3 text-center ${
                  active ? 'korvik-tile-selected' : ''
                }`}
              >
                {active ? (
                  <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#12372A] text-white">
                    <Check size={10} weight="bold" />
                  </span>
                ) : null}
                <span className={active ? 'text-[#12372A]' : 'text-[#707C76]'}>
                  <AllergyIcon id={item.id} />
                </span>
                <span className="mt-1.5 text-[11px] font-bold leading-tight text-[#111614]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dislikes section */}
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-bold text-[#4E5954]">Не люблю</h2>
          {dislikes.length > 0 ? (
            <span className="text-xs font-bold text-[#12372A] tabular-nums">
              Выбрано: {dislikes.length}
            </span>
          ) : null}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {DISLIKE_OPTIONS.map((item) => {
            const active = dislikes.includes(item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onToggleDislike(item.id)}
                aria-pressed={active}
                className={`korvik-tile relative flex flex-col items-center justify-center px-1.5 py-3 text-center ${
                  active ? 'korvik-tile-selected' : ''
                }`}
              >
                {active ? (
                  <span className="absolute top-1.5 right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#12372A] text-white">
                    <Check size={10} weight="bold" />
                  </span>
                ) : null}
                <span className={active ? 'text-[#12372A]' : 'text-[#707C76]'}>
                  <DislikeIcon id={item.id} />
                </span>
                <span className="mt-1.5 text-[11px] font-bold leading-tight text-[#111614]">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom stop-list */}
      <div>
        <label
          htmlFor="stop-word-input"
          className="mb-2 block text-xs font-bold text-[#4E5954]"
        >
          Добавить свой продукт в стоп-лист
        </label>
        <div className="flex gap-2">
          <input
            id="stop-word-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submitStopWord();
              }
            }}
            placeholder="Например: тунец, кабачок, брокколи..."
            className="flex-1 rounded-xl border border-[#CDD5CD] bg-white px-3.5 py-2.5 text-sm font-medium text-[#111614] placeholder:text-[#707C76] focus:border-[#12372A] focus:outline-none"
          />
          <button
            type="button"
            onClick={submitStopWord}
            disabled={input.trim().length < 2}
            aria-label="Добавить продукт в стоп-лист"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#12372A] text-white transition-colors hover:bg-[#1B4D3C] disabled:opacity-35"
          >
            <Plus size={18} weight="bold" />
          </button>
        </div>

        {customStopWords.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {customStopWords.map((word) => (
              <span
                key={word}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#12372A] bg-[#EDF6F0] px-3 py-1 text-xs font-bold text-[#111614]"
              >
                {word}
                <button
                  type="button"
                  onClick={() => onRemoveStopWord(word)}
                  aria-label={`Удалить ${word}`}
                  className="text-[#12372A] hover:text-[#111614]"
                >
                  <X size={12} weight="bold" />
                </button>
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
