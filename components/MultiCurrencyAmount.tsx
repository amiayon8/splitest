'use client';

import React from 'react';
import { formatAmountWithCode, getNonZeroCurrencyEntries } from '@/lib/currency';

interface MultiCurrencyAmountProps {
  balances: Record<string, number>;
  signed?: boolean;
  emptyText?: string;
  colorMode?: 'sign' | 'neutral' | 'inherit';
  className?: string;
}

export function MultiCurrencyAmount({
  balances,
  signed = true,
  emptyText = 'Settled',
  colorMode = 'sign',
  className = '',
}: MultiCurrencyAmountProps) {
  const entries = getNonZeroCurrencyEntries(balances);

  if (entries.length === 0) {
    return <span className={className}>{emptyText}</span>;
  }

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 ${className}`}>
      {entries.map((entry, index) => {
        const text = formatAmountWithCode(entry.amount, entry.currencyCode, { signed });
        const toneClass =
          colorMode === 'sign'
            ? entry.amount > 0
              ? 'text-[#059669] dark:text-[#34D399]'
              : 'text-[#E11D48] dark:text-[#FB7185]'
            : '';

        return (
          <React.Fragment key={entry.currencyCode}>
            <span className={toneClass}>{text}</span>
            {index < entries.length - 1 && (
              <span className="opacity-50">,</span>
            )}
          </React.Fragment>
        );
      })}
    </span>
  );
}
