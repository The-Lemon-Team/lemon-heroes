export interface EconomyBalanceChip {
  code: string;
  amount: number;
  formattedAmount: string;
  symbol: string;
  label: string;
  badgeClass: string;
}

const CURRENCY_ORDER = ['AP', 'GAP', 'FP', 'WP'] as const;

const CURRENCY_META: Record<
  string,
  { symbol: string; label: string; badgeClass: string }
> = {
  AP: {
    symbol: '🍋',
    label: 'Ancient Point',
    badgeClass: 'bg-amber-500/15 text-amber-900 dark:text-amber-200 border border-amber-500/30',
  },
  GAP: {
    symbol: '💎',
    label: 'Guild Ancient Point',
    badgeClass: 'bg-violet-500/15 text-violet-800 dark:text-violet-200 border border-violet-500/30',
  },
  FP: {
    symbol: '⚡',
    label: 'Flow Point',
    badgeClass: 'bg-cyan-500/15 text-cyan-800 dark:text-cyan-200 border border-cyan-500/30',
  },
  WP: {
    symbol: '❄️',
    label: 'Winter Point',
    badgeClass: 'bg-indigo-500/15 text-indigo-800 dark:text-indigo-200 border border-indigo-500/30',
  },
};

const DEFAULT_CURRENCY_META = {
  symbol: '🪙',
  label: 'Токен',
  badgeClass: 'bg-surface-container-high text-on-surface border border-outline-variant/30',
};

const numberFormatter = new Intl.NumberFormat('ru-RU', {
  maximumFractionDigits: 2,
});

function currencyRank(code: string): number {
  const idx = CURRENCY_ORDER.indexOf(code as (typeof CURRENCY_ORDER)[number]);
  return idx === -1 ? CURRENCY_ORDER.length : idx;
}

export function formatEconomyBalanceEntries(
  balances: Record<string, number> | null | undefined,
): EconomyBalanceChip[] {
  if (!balances || typeof balances !== 'object') return [];

  return Object.entries(balances)
    .map(([rawCode, rawAmount]) => ({
      code: rawCode.trim().toUpperCase(),
      amount: typeof rawAmount === 'number' ? rawAmount : Number(rawAmount),
    }))
    .filter((entry) => entry.code.length > 0 && Number.isFinite(entry.amount))
    .sort((a, b) => {
      const rankDiff = currencyRank(a.code) - currencyRank(b.code);
      return rankDiff !== 0 ? rankDiff : a.code.localeCompare(b.code);
    })
    .map((entry) => {
      const meta = CURRENCY_META[entry.code] ?? DEFAULT_CURRENCY_META;
      return {
        code: entry.code,
        amount: entry.amount,
        formattedAmount: numberFormatter.format(entry.amount),
        symbol: meta.symbol,
        label: meta.label,
        badgeClass: meta.badgeClass,
      };
    });
}
