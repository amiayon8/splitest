'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { useSplitest } from '@/lib/store';
import {
  getCurrentUserMemberName,
  isMemberCurrentUser,
  calculateDirectDebtsByCurrency,
} from '@/lib/split-calculator';
import {
  SUPPORTED_CURRENCIES,
  getCurrencyInfo,
  formatAmountWithCode,
} from '@/lib/currency';
import { X, Handshake, Check } from 'lucide-react';

export function SettleModal() {
  const {
    activeGroup,
    expenses,
    settlements,
    userProfile,
    isSettleModalOpen,
    setIsSettleModalOpen,
    settlePrefill,
    addSettlement,
    showToast,
    activeCurrency,
  } = useSplitest();

  const currentUserName = useMemo(
    () => getCurrentUserMemberName(activeGroup, userProfile),
    [activeGroup, userProfile]
  );

  const [recipient, setRecipient] = useState(() => {
    if (settlePrefill?.recipient) return settlePrefill.recipient;
    const otherMembers = activeGroup.members.filter(
      (m) => m.name !== currentUserName && m.name !== 'You'
    );
    return otherMembers[0]?.name || '';
  });

  const [payer, setPayer] = useState(currentUserName);
  const [amountInput, setAmountInput] = useState(() => {
    if (settlePrefill?.amount) return settlePrefill.amount.toFixed(2);
    return '50.00';
  });
  const [selectedCurrency, setSelectedCurrency] = useState(
    () => settlePrefill?.currencyCode || activeGroup.defaultCurrency || activeCurrency || 'USD'
  );

  const [method, setMethod] = useState('Bank Transfer');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!isSettleModalOpen) return;
    setPayer(currentUserName);
    if (settlePrefill?.recipient) {
      setRecipient(settlePrefill.recipient);
    } else {
      const otherMembers = activeGroup.members.filter(
        (m) => m.name !== currentUserName && m.name !== 'You'
      );
      setRecipient(otherMembers[0]?.name || '');
    }
    if (settlePrefill?.amount) {
      setAmountInput(settlePrefill.amount.toFixed(2));
    }
    setSelectedCurrency(
      (settlePrefill?.currencyCode || activeGroup.defaultCurrency || activeCurrency || 'USD').toUpperCase()
    );
  }, [isSettleModalOpen, settlePrefill, currentUserName, activeGroup, activeCurrency]);

  const currentRecipient = recipient || activeGroup.members.filter((m) => m.name !== payer)[0]?.name || '';

  const pairDebts = useMemo(() => {
    const allDebts = calculateDirectDebtsByCurrency(
      expenses,
      settlements,
      activeGroup.defaultCurrency || 'USD'
    );
    return allDebts.filter(
      (d) =>
        d.debtor.toLowerCase() === payer.toLowerCase() &&
        d.creditor.toLowerCase() === currentRecipient.toLowerCase()
    );
  }, [expenses, settlements, activeGroup.defaultCurrency, payer, currentRecipient]);

  const currencyInfo = useMemo(() => getCurrencyInfo(selectedCurrency), [selectedCurrency]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const parsedAmount = parseFloat(amountInput);
    if (!currentRecipient || isNaN(parsedAmount) || parsedAmount <= 0) return;

    await addSettlement({
      groupId: activeGroup.id,
      payerName: payer,
      recipientName: currentRecipient,
      amount: parsedAmount,
      currencyCode: selectedCurrency,
      method,
      notes: notes.trim(),
    });

    setIsSettleModalOpen(false);
    showToast(
      `Recorded settlement of ${formatAmountWithCode(parsedAmount, selectedCurrency)} to ${currentRecipient}`
    );
  };

  if (!isSettleModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 dark:bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none">
      <div className="bg-white dark:bg-[#0F172A] w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-xl p-6 flex flex-col gap-5 border border-slate-200/80 dark:border-slate-800 max-h-[90vh] overflow-y-auto thin-scrollbar">
        <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-2 mb-1 sm:hidden shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#D1FAE5] dark:bg-[#064E3B]/50 text-[#065F46] dark:text-[#A7F3D0] flex items-center justify-center">
              <Handshake className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Record a payment</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">{activeGroup.name}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsSettleModalOpen(false)}
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Payer</label>
              <select
                value={payer}
                onChange={(e) => setPayer(e.target.value)}
                aria-label="Select payer"
                className="w-full h-11 px-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              >
                {activeGroup.members.map((m) => {
                  const isSelf = isMemberCurrentUser(m.name, activeGroup, userProfile);
                  return (
                    <option key={m.id} value={m.name} className="dark:bg-[#1E293B] dark:text-slate-200">
                      {m.name}{isSelf && m.name !== 'You' ? ' (You)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Recipient</label>
              <select
                value={currentRecipient}
                onChange={(e) => setRecipient(e.target.value)}
                aria-label="Select recipient"
                className="w-full h-11 px-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              >
                {activeGroup.members
                  .filter((m) => m.name !== payer)
                  .map((m) => {
                    const isSelf = isMemberCurrentUser(m.name, activeGroup, userProfile);
                    return (
                      <option key={m.id} value={m.name} className="dark:bg-[#1E293B] dark:text-slate-200">
                        {m.name}{isSelf && m.name !== 'You' ? ' (You)' : ''}
                      </option>
                    );
                  })}
              </select>
            </div>
          </div>

          {pairDebts.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mr-1">
                Owed:
              </span>
              {pairDebts.map((debt) => {
                const code = (debt.currencyCode || selectedCurrency).toUpperCase();
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() => {
                      setSelectedCurrency(code);
                      setAmountInput(debt.amount.toFixed(2));
                    }}
                    className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#D1FAE5] dark:bg-[#064E3B]/60 text-[#065F46] dark:text-[#A7F3D0] hover:opacity-90 transition-opacity tabular-nums"
                  >
                    {formatAmountWithCode(debt.amount, code)}
                  </button>
                );
              })}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Amount & Currency
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1 flex items-center">
                <span className="absolute left-4 text-sm font-bold text-slate-400 dark:text-slate-500 pointer-events-none select-none">
                  {currencyInfo.symbol}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  placeholder="0.00"
                  required
                  className="w-full h-12 pl-10 pr-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-base font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981] tabular-nums"
                />
              </div>
              <select
                value={selectedCurrency}
                onChange={(e) => setSelectedCurrency(e.target.value)}
                aria-label="Select settlement currency"
                className="h-12 px-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code} className="dark:bg-[#1E293B] dark:text-slate-200">
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Payment Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value)}
              aria-label="Select payment method"
              className="w-full h-11 px-3 rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            >
              <option value="Bank Transfer" className="dark:bg-[#1E293B] dark:text-slate-200">Bank Transfer</option>
              <option value="Cash" className="dark:bg-[#1E293B] dark:text-slate-200">Cash</option>
              <option value="Venmo" className="dark:bg-[#1E293B] dark:text-slate-200">Venmo</option>
              <option value="PayPal" className="dark:bg-[#1E293B] dark:text-slate-200">PayPal</option>
              <option value="Revolut" className="dark:bg-[#1E293B] dark:text-slate-200">Revolut</option>
              <option value="bKash" className="dark:bg-[#1E293B] dark:text-slate-200">bKash</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">Notes (optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Dinner reimbursement"
              className="w-full h-11 px-4 rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            />
          </div>

          <div className="flex items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsSettleModalOpen(false)}
              className="flex-1 h-12 rounded-full bg-slate-100 dark:bg-[#1E293B] hover:bg-slate-200 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 h-12 rounded-full bg-[#059669] hover:bg-[#047857] text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-all shadow-sm active:scale-98"
            >
              <Check className="w-4 h-4" />
              Save Payment
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
