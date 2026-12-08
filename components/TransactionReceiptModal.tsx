"use client";

import React, { useState } from "react";
import { useSplitest } from "@/lib/store";
import { formatAmountWithCode } from "@/lib/currency";
import {
  getCurrentUserMemberName,
  isMemberCurrentUser,
  getExpensePayers,
  getExpenseUserNet,
} from "@/lib/split-calculator";
import { LocalTime } from "@/lib/timezone";
import { Expense } from "@/types";
import {
  X,
  Send,
  Trash2,
  Pencil,
  MessageSquare,
  Palmtree,
  Utensils,
  Car,
  Compass,
  ShoppingBag,
  Tag,
  type LucideIcon,
} from "lucide-react";

const CATEGORY_ICONS: Record<Expense["category"], LucideIcon> = {
  villa: Palmtree,
  dining: Utensils,
  transport: Car,
  activities: Compass,
  groceries: ShoppingBag,
  general: Tag,
};

export function TransactionReceiptModal() {
  const {
    selectedExpense,
    selectedExpenseId,
    setSelectedExpenseId,
    setEditingExpense,
    deleteExpense,
    addComment,
    isViewOnly,
    activeCurrency,
    showToast,
    currentView,
    userProfile,
    activeGroup,
    groups,
  } = useSplitest();

  const [commentText, setCommentText] = useState("");

  if (!selectedExpenseId || !selectedExpense) return null;

  const expenseGroup = groups.find((g) => g.id === selectedExpense.groupId) || activeGroup;
  const currentMemberName = getCurrentUserMemberName(expenseGroup, userProfile);
  const isSelf = (name: string) => isMemberCurrentUser(name, expenseGroup, userProfile);

  const expCurrency = selectedExpense.currencyCode || activeCurrency;
  const payers = getExpensePayers(selectedExpense);
  const { userShare: yourShare, userNet: yourNet } = getExpenseUserNet(selectedExpense, isSelf);

  const handleAddComment = async () => {
    if (!commentText.trim()) return;
    const text = commentText.trim();
    setCommentText("");
    await addComment(selectedExpense.id, text, currentMemberName);
  };

  const handleDelete = async () => {
    await deleteExpense(selectedExpense.id);
    setSelectedExpenseId(null);
    showToast(`Deleted "${selectedExpense.description}"`);
  };

  const IconComp = CATEGORY_ICONS[selectedExpense.category] || Tag;
  const isDesktopWallet = currentView === "wallet";

  return (
    <div className={`fixed inset-0 z-50 bg-black/40 dark:bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 select-none ${isDesktopWallet ? "xl:hidden" : ""}`}>
      <div className="bg-white dark:bg-[#0F172A] w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-xl p-6 flex flex-col gap-5 border border-slate-200/80 dark:border-slate-800 max-h-[90vh] overflow-y-auto thin-scrollbar">
        <div className="w-12 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto -mt-2 mb-1 sm:hidden shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2.5">
            <img
              src="/Splitest.svg"
              alt="Splitest"
              className="w-5 h-5 object-contain"
            />
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              Splitest Receipt
            </span>
          </div>

          <button
            type="button"
            onClick={() => setSelectedExpenseId(null)}
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#D1FAE5] dark:bg-[#064E3B]/50 text-[#065F46] dark:text-[#A7F3D0] flex items-center justify-center shrink-0">
            <IconComp className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
              {selectedExpense.description}
            </h2>
            <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <LocalTime isoString={selectedExpense.date} format="full" />
            </div>
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200/80 dark:border-slate-800 space-y-3">
          <div className="flex justify-between items-baseline">
            <span className="text-xs text-slate-500 dark:text-slate-400">Total amount</span>
            <span className="text-2xl font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
              {formatAmountWithCode(selectedExpense.amount, expCurrency)}
            </span>
          </div>

          <div className="h-px bg-slate-200/70 dark:bg-slate-700/60" />

          <div className="flex justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400 shrink-0">Paid by</span>
            <div className="font-semibold text-slate-800 dark:text-slate-200 text-right">
              {payers.length > 1 ? (
                <div className="space-y-0.5">
                  {payers.map((p, idx) => (
                    <div key={`${p.memberName}-${idx}`} className="tabular-nums">
                      {isSelf(p.memberName) ? "You" : p.memberName} ({formatAmountWithCode(p.paidAmount, expCurrency)})
                    </div>
                  ))}
                </div>
              ) : (
                <span>
                  {isSelf(payers[0].memberName) ? `${payers[0].memberName} (You)` : payers[0].memberName}
                </span>
              )}
            </div>
          </div>

          <div className="flex justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">Your share</span>
            <span className="font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
              {formatAmountWithCode(yourShare, expCurrency)}
            </span>
          </div>

          <div className="h-px bg-slate-200/70 dark:bg-slate-700/60" />

          <div className="flex justify-between items-center text-xs font-bold">
            <span className="text-slate-800 dark:text-slate-200">Your net balance</span>
            <span
              className={`tabular-nums text-sm ${
                yourNet > 0.009
                  ? "text-[#059669] dark:text-[#34D399]"
                  : yourNet < -0.009
                    ? "text-[#E11D48] dark:text-[#FB7185]"
                    : "text-slate-600 dark:text-slate-400"
              }`}
            >
              {Math.abs(yourNet) >= 0.01
                ? formatAmountWithCode(yourNet, expCurrency, { signed: true })
                : "Settled"}
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider block">
            Split Breakdown ({selectedExpense.splits.length})
          </span>
          <div className="space-y-1.5 max-h-40 overflow-y-auto thin-scrollbar pr-1">
            {selectedExpense.splits.map((s) => (
              <div
                key={s.id}
                className="p-2.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200/60 dark:border-slate-700 flex items-center justify-between text-xs"
              >
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  {isSelf(s.memberName) && !s.memberName.includes("(You)")
                    ? `${s.memberName} (You)`
                    : s.memberName}
                </span>
                <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatAmountWithCode(s.shareAmount, expCurrency)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
            Notes & Comments ({selectedExpense.comments.length})
          </span>

          {selectedExpense.comments.length > 0 && (
            <div className="space-y-1.5 max-h-36 overflow-y-auto thin-scrollbar">
              {selectedExpense.comments.map((comm) => (
                <div
                  key={comm.id}
                  className="p-2.5 rounded-2xl bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200/60 dark:border-slate-700 text-xs"
                >
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {comm.authorName}:{" "}
                  </span>
                  <span className="text-slate-600 dark:text-slate-300">{comm.content}</span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleAddComment()}
              placeholder="Add a comment..."
              className="flex-1 h-10 px-4 rounded-full bg-[#F8FAFC] dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-[#059669] dark:focus:border-[#10B981]"
            />
            <button
              type="button"
              onClick={handleAddComment}
              className="w-10 h-10 rounded-full bg-[#059669] hover:bg-[#047857] text-white flex items-center justify-center shrink-0 active:scale-95 transition-all"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>

        {!isViewOnly && (
          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingExpense(selectedExpense);
                setSelectedExpenseId(null);
              }}
              className="px-4 py-2 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Pencil className="w-3.5 h-3.5" />
              Edit Expense
            </button>
            <button
              type="button"
              onClick={handleDelete}
              className="px-4 py-2 rounded-full bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 text-[#E11D48] dark:text-[#FB7185] text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete Expense
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
