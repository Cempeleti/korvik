import { STORE_META } from '@shared/ingredients';
import type { StoreId } from '@shared/types';

interface StoreBadgeProps {
  store: StoreId;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export function StoreBadge({ store, size = 'md' }: StoreBadgeProps) {
  const meta = STORE_META[store];
  const dims =
    size === 'xs'
      ? 'h-5 w-5 rounded-[6px]'
      : size === 'sm'
        ? 'h-7 w-7 rounded-lg'
        : size === 'lg'
          ? 'h-14 w-14 rounded-2xl'
          : size === 'xl'
            ? 'h-16 w-16 rounded-2xl'
            : 'h-9 w-9 rounded-xl';

  return (
    <span
      className={`inline-flex shrink-0 overflow-hidden bg-white ring-1 ring-black/10 ${dims}`}
    >
      <img
        src={meta.logoUrl}
        alt={meta.name}
        className="h-full w-full object-cover"
      />
    </span>
  );
}

export function StorePill({ store }: { store: StoreId }) {
  const meta = STORE_META[store];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E4E8E3] bg-[#F5F6F4] py-0.5 pr-2.5 pl-1 text-xs font-semibold text-[#111614]">
      <StoreBadge store={store} size="xs" />
      <span>{meta.name}</span>
    </span>
  );
}
