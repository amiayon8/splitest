import { Expense, Settlement, SimplifiedDebt, MemberBalanceSummary, CategoryBreakdownItem, Group, UserProfile } from '@/types';

export function getExpensePayers(
  expense: Expense
): { memberName: string; memberEmail: string; paidAmount: number }[] {
  if (expense.payers && expense.payers.length > 0) {
    const valid = expense.payers
      .filter((p) => Number(p.paidAmount) > 0)
      .map((p) => ({
        memberName: p.memberName,
        memberEmail: p.memberEmail || '',
        paidAmount: Number(p.paidAmount),
      }));
    if (valid.length > 0) return valid;
  }
  return [
    {
      memberName: expense.paidByName,
      memberEmail: expense.paidByEmail || '',
      paidAmount: Number(expense.amount),
    },
  ];
}

export function getExpenseUserNet(
  expense: Expense,
  isSelf: (name: string) => boolean
): { userPaid: number; userShare: number; userNet: number } {
  const payers = getExpensePayers(expense);
  const userPaid = payers
    .filter((p) => isSelf(p.memberName))
    .reduce((sum, p) => sum + Number(p.paidAmount), 0);
  const userShare = expense.splits
    .filter((s) => isSelf(s.memberName))
    .reduce((sum, s) => sum + Number(s.shareAmount), 0);
  const userNet = Math.round((userPaid - userShare) * 100) / 100;
  return {
    userPaid: Math.round(userPaid * 100) / 100,
    userShare: Math.round(userShare * 100) / 100,
    userNet,
  };
}

export function getExpensePayerSummary(
  expense: Expense,
  isSelf: (name: string) => boolean
): string {
  const payers = getExpensePayers(expense);
  if (payers.length === 1) {
    return isSelf(payers[0].memberName) ? 'You' : payers[0].memberName;
  }
  const names = payers.map((p) => (isSelf(p.memberName) ? 'You' : p.memberName));
  if (names.length === 2) {
    return `${names[0]} & ${names[1]}`;
  }
  return `${names[0]} + ${names.length - 1} others`;
}

export function calculateMemberBalances(
  members: string[],
  expenses: Expense[],
  settlements: Settlement[]
): Record<string, MemberBalanceSummary> {
  const summaries: Record<string, MemberBalanceSummary> = {};

  for (const member of members) {
    summaries[member] = {
      memberName: member,
      totalPaid: 0,
      totalOwed: 0,
      netBalance: 0,
    };
  }

  for (const expense of expenses) {
    for (const payer of getExpensePayers(expense)) {
      if (!summaries[payer.memberName]) {
        summaries[payer.memberName] = {
          memberName: payer.memberName,
          totalPaid: 0,
          totalOwed: 0,
          netBalance: 0,
        };
      }
      summaries[payer.memberName].totalPaid += Number(payer.paidAmount);
    }

    for (const split of expense.splits) {
      if (!summaries[split.memberName]) {
        summaries[split.memberName] = {
          memberName: split.memberName,
          totalPaid: 0,
          totalOwed: 0,
          netBalance: 0,
        };
      }
      summaries[split.memberName].totalOwed += Number(split.shareAmount);
    }
  }

  for (const settlement of settlements) {
    if (!summaries[settlement.payerName]) {
      summaries[settlement.payerName] = {
        memberName: settlement.payerName,
        totalPaid: 0,
        totalOwed: 0,
        netBalance: 0,
      };
    }
    if (!summaries[settlement.recipientName]) {
      summaries[settlement.recipientName] = {
        memberName: settlement.recipientName,
        totalPaid: 0,
        totalOwed: 0,
        netBalance: 0,
      };
    }
    summaries[settlement.payerName].totalPaid += Number(settlement.amount);
    summaries[settlement.recipientName].totalOwed += Number(settlement.amount);
  }

  for (const key of Object.keys(summaries)) {
    summaries[key].netBalance = Math.round((summaries[key].totalPaid - summaries[key].totalOwed) * 100) / 100;
  }

  return summaries;
}

export function calculateSimplifiedDebts(
  memberBalances: Record<string, MemberBalanceSummary>
): SimplifiedDebt[] {
  const debtors: { name: string; balance: number }[] = [];
  const creditors: { name: string; balance: number }[] = [];

  for (const member of Object.values(memberBalances)) {
    const rounded = Math.round(member.netBalance * 100) / 100;
    if (rounded < -0.01) {
      debtors.push({ name: member.memberName, balance: Math.abs(rounded) });
    } else if (rounded > 0.01) {
      creditors.push({ name: member.memberName, balance: rounded });
    }
  }

  debtors.sort((first, second) => second.balance - first.balance);
  creditors.sort((first, second) => second.balance - first.balance);

  const transactions: SimplifiedDebt[] = [];
  let debtorIndex = 0;
  let creditorIndex = 0;

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex];
    const creditor = creditors[creditorIndex];
    const settlementAmount = Math.min(debtor.balance, creditor.balance);

    if (settlementAmount > 0.01) {
      transactions.push({
        debtor: debtor.name,
        creditor: creditor.name,
        amount: Math.round(settlementAmount * 100) / 100,
      });
    }

    debtor.balance = Math.round((debtor.balance - settlementAmount) * 100) / 100;
    creditor.balance = Math.round((creditor.balance - settlementAmount) * 100) / 100;

    if (debtor.balance <= 0.01) {
      debtorIndex++;
    }
    if (creditor.balance <= 0.01) {
      creditorIndex++;
    }
  }

  return transactions;
}

export function calculateDirectDebts(
  expenses: Expense[],
  settlements: Settlement[]
): SimplifiedDebt[] {
  const pairwiseNet: Record<string, Record<string, number>> = {};

  function ensurePair(personA: string, personB: string) {
    if (!pairwiseNet[personA]) pairwiseNet[personA] = {};
    if (!pairwiseNet[personB]) pairwiseNet[personB] = {};
    if (pairwiseNet[personA][personB] === undefined) pairwiseNet[personA][personB] = 0;
    if (pairwiseNet[personB][personA] === undefined) pairwiseNet[personB][personA] = 0;
  }

  for (const expense of expenses) {
    const payers = getExpensePayers(expense);
    if (payers.length === 1) {
      const payer = payers[0].memberName;
      for (const split of expense.splits) {
        const debtor = split.memberName;
        if (debtor === payer) continue;
        ensurePair(debtor, payer);
        pairwiseNet[debtor][payer] += Number(split.shareAmount);
      }
    } else {
      const memberNets: Record<string, number> = {};
      for (const p of payers) {
        memberNets[p.memberName] = (memberNets[p.memberName] || 0) + Number(p.paidAmount);
      }
      for (const s of expense.splits) {
        memberNets[s.memberName] = (memberNets[s.memberName] || 0) - Number(s.shareAmount);
      }

      const creditors = Object.entries(memberNets)
        .filter(([, net]) => net > 0.001)
        .map(([name, net]) => ({ name, net }));
      const debtors = Object.entries(memberNets)
        .filter(([, net]) => net < -0.001)
        .map(([name, net]) => ({ name, net: Math.abs(net) }));

      const totalPositive = creditors.reduce((sum, c) => sum + c.net, 0);
      if (totalPositive > 0.001) {
        for (const debtor of debtors) {
          for (const creditor of creditors) {
            const share = debtor.net * (creditor.net / totalPositive);
            if (share > 0.001) {
              ensurePair(debtor.name, creditor.name);
              pairwiseNet[debtor.name][creditor.name] += share;
            }
          }
        }
      }
    }
  }

  for (const settlement of settlements) {
    const payer = settlement.payerName;
    const recipient = settlement.recipientName;
    ensurePair(payer, recipient);
    pairwiseNet[payer][recipient] -= Number(settlement.amount);
  }

  const recordedPairs = new Set<string>();
  const results: SimplifiedDebt[] = [];

  for (const personA of Object.keys(pairwiseNet)) {
    for (const personB of Object.keys(pairwiseNet[personA])) {
      if (personA === personB) continue;
      const key = [personA, personB].sort().join(':::');
      if (recordedPairs.has(key)) continue;
      recordedPairs.add(key);

      const netAtoB = (pairwiseNet[personA]?.[personB] || 0) - (pairwiseNet[personB]?.[personA] || 0);
      const rounded = Math.round(netAtoB * 100) / 100;

      if (rounded > 0.01) {
        results.push({
          debtor: personA,
          creditor: personB,
          amount: rounded,
        });
      } else if (rounded < -0.01) {
        results.push({
          debtor: personB,
          creditor: personA,
          amount: Math.abs(rounded),
        });
      }
    }
  }

  return results;
}

export function calculateCategoryBreakdown(expenses: Expense[]): CategoryBreakdownItem[] {
  const categoryTotals: Record<string, number> = {
    villa: 0,
    dining: 0,
    transport: 0,
    activities: 0,
    groceries: 0,
    general: 0,
  };

  const categoryColors: Record<string, string> = {
    villa: '#006948',
    dining: '#e21e49',
    transport: '#4d5d73',
    activities: '#85f8c4',
    groceries: '#d4af37',
    general: '#6d7a72',
  };

  let totalSpent = 0;

  for (const expense of expenses) {
    const amount = Number(expense.amount);
    totalSpent += amount;
    const category = expense.category in categoryTotals ? expense.category : 'general';
    categoryTotals[category] += amount;
  }

  if (totalSpent === 0) {
    return [];
  }

  return Object.entries(categoryTotals)
    .filter(([, total]) => total > 0)
    .map(([category, total]) => ({
      category,
      total: Math.round(total * 100) / 100,
      percentage: Math.round((total / totalSpent) * 100),
      color: categoryColors[category] || '#6d7a72',
    }))
    .sort((first, second) => second.total - first.total);
}

export function formatCurrency(amount: number): string {
  const absoluteValue = Math.abs(amount).toFixed(2);
  if (amount < 0) {
    return `-$${absoluteValue}`;
  }
  if (amount > 0) {
    return `+$${absoluteValue}`;
  }
  return `$0.00`;
}

export function formatAbsoluteCurrency(amount: number): string {
  return `$${Math.abs(amount).toFixed(2)}`;
}

export function getCurrentUserMemberName(
  group?: Group | null,
  userProfile?: UserProfile | null
): string {
  if (!group || !group.members || group.members.length === 0) {
    return userProfile?.fullName || userProfile?.username || 'You';
  }

  const email = (userProfile?.email || '').trim().toLowerCase();
  const name = (userProfile?.fullName || '').trim().toLowerCase();
  const handle = (userProfile?.username || '').trim().toLowerCase();

  if (email) {
    const matchByEmail = group.members.find(
      (m) => m.email && m.email.trim().toLowerCase() === email
    );
    if (matchByEmail) return matchByEmail.name;
  }

  if (handle) {
    const matchByHandle = group.members.find((m) => {
      const mName = m.name.trim().toLowerCase();
      const mEmail = (m.email || '').trim().toLowerCase();
      return mName === handle || (mEmail && mEmail.split('@')[0] === handle);
    });
    if (matchByHandle) return matchByHandle.name;
  }

  if (name) {
    const matchByName = group.members.find(
      (m) => m.name.trim().toLowerCase() === name
    );
    if (matchByName) return matchByName.name;
  }

  const matchByFlag = group.members.find((m) => {
    if (!m.isCurrentUser) return false;
    if (email && m.email && m.email.trim().toLowerCase() !== email) return false;
    return true;
  });
  if (matchByFlag) return matchByFlag.name;

  const matchYou = group.members.find((m) => (m.name || '').trim().toLowerCase() === 'you');
  if (matchYou) return matchYou.name;

  return userProfile?.fullName || userProfile?.username || group.members[0]?.name || 'You';
}

export function getCurrentUserBalance(
  balances: Record<string, MemberBalanceSummary>,
  group?: Group | null,
  userProfile?: UserProfile | null
): MemberBalanceSummary | undefined {
  const currentName = getCurrentUserMemberName(group, userProfile);
  if (balances[currentName]) return balances[currentName];

  for (const [key, value] of Object.entries(balances)) {
    if (key.trim().toLowerCase() === currentName.trim().toLowerCase()) {
      return value;
    }
  }

  if (userProfile?.fullName) {
    for (const [key, value] of Object.entries(balances)) {
      if (key.trim().toLowerCase() === userProfile.fullName.trim().toLowerCase()) {
        return value;
      }
    }
  }

  if (userProfile?.username) {
    for (const [key, value] of Object.entries(balances)) {
      if (key.trim().toLowerCase() === userProfile.username.trim().toLowerCase()) {
        return value;
      }
    }
  }

  return balances['You'];
}

export function isMemberCurrentUser(
  memberName: string,
  group?: Group | null,
  userProfile?: UserProfile | null
): boolean {
  if (!memberName) return false;
  const currentName = getCurrentUserMemberName(group, userProfile);
  const cleanTarget = memberName.trim().toLowerCase();
  if (cleanTarget === currentName.trim().toLowerCase()) {
    return true;
  }

  if (userProfile) {
    const email = (userProfile.email || '').trim().toLowerCase();
    const handle = (userProfile.username || '').trim().toLowerCase();
    const fullName = (userProfile.fullName || '').trim().toLowerCase();

    if (handle && cleanTarget === handle) return true;
    if (fullName && cleanTarget === fullName) return true;

    if (email && group?.members) {
      const match = group.members.find(
        (m) => (m.name || '').trim().toLowerCase() === cleanTarget
      );
      if (match?.email && match.email.trim().toLowerCase() === email) {
        return true;
      }
    }
  }

  return false;
}

export function getDistinctCurrencies(
  expenses: Expense[],
  settlements: Settlement[],
  defaultCurrency: string = 'USD'
): string[] {
  const codes = new Set<string>();
  for (const exp of expenses) {
    codes.add((exp.currencyCode || defaultCurrency || 'USD').toUpperCase());
  }
  for (const settle of settlements) {
    codes.add((settle.currencyCode || defaultCurrency || 'USD').toUpperCase());
  }
  if (codes.size === 0) {
    codes.add((defaultCurrency || 'USD').toUpperCase());
  }
  return Array.from(codes);
}

export function calculateMemberBalancesByCurrency(
  members: string[],
  expenses: Expense[],
  settlements: Settlement[],
  defaultCurrency: string = 'USD'
): Record<string, Record<string, MemberBalanceSummary>> {
  const currencies = getDistinctCurrencies(expenses, settlements, defaultCurrency);
  const result: Record<string, Record<string, MemberBalanceSummary>> = {};

  for (const code of currencies) {
    const expInCurrency = expenses.filter(
      (e) => (e.currencyCode || defaultCurrency || 'USD').toUpperCase() === code
    );
    const settleInCurrency = settlements.filter(
      (s) => (s.currencyCode || defaultCurrency || 'USD').toUpperCase() === code
    );
    result[code] = calculateMemberBalances(members, expInCurrency, settleInCurrency);
  }

  return result;
}

export function calculateSimplifiedDebtsByCurrency(
  members: string[],
  expenses: Expense[],
  settlements: Settlement[],
  defaultCurrency: string = 'USD'
): SimplifiedDebt[] {
  const byCurrency = calculateMemberBalancesByCurrency(members, expenses, settlements, defaultCurrency);
  const allDebts: SimplifiedDebt[] = [];

  for (const [code, balances] of Object.entries(byCurrency)) {
    const debts = calculateSimplifiedDebts(balances);
    for (const d of debts) {
      allDebts.push({ ...d, currencyCode: code });
    }
  }

  return allDebts;
}

export function calculateDirectDebtsByCurrency(
  expenses: Expense[],
  settlements: Settlement[],
  defaultCurrency: string = 'USD'
): SimplifiedDebt[] {
  const currencies = getDistinctCurrencies(expenses, settlements, defaultCurrency);
  const allDebts: SimplifiedDebt[] = [];

  for (const code of currencies) {
    const expInCurrency = expenses.filter(
      (e) => (e.currencyCode || defaultCurrency || 'USD').toUpperCase() === code
    );
    const settleInCurrency = settlements.filter(
      (s) => (s.currencyCode || defaultCurrency || 'USD').toUpperCase() === code
    );
    const debts = calculateDirectDebts(expInCurrency, settleInCurrency);
    for (const d of debts) {
      allDebts.push({ ...d, currencyCode: code });
    }
  }

  return allDebts;
}

export function getMemberNetBalancesByCurrency(
  balancesByCurrency: Record<string, Record<string, MemberBalanceSummary>>,
  group?: Group | null,
  userProfile?: UserProfile | null,
  memberName?: string
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const [code, balances] of Object.entries(balancesByCurrency)) {
    const summary = memberName
      ? balances[memberName] ||
        Object.entries(balances).find(
          ([k]) => k.trim().toLowerCase() === memberName.trim().toLowerCase()
        )?.[1]
      : getCurrentUserBalance(balances, group, userProfile);
    if (summary && Math.abs(summary.netBalance) >= 0.01) {
      result[code] = summary.netBalance;
    }
  }
  return result;
}

export function getMemberPaidAndOwedByCurrency(
  balancesByCurrency: Record<string, Record<string, MemberBalanceSummary>>,
  memberName: string
): {
  totalPaid: Record<string, number>;
  totalOwed: Record<string, number>;
  netBalance: Record<string, number>;
} {
  const totalPaid: Record<string, number> = {};
  const totalOwed: Record<string, number> = {};
  const netBalance: Record<string, number> = {};

  for (const [code, balances] of Object.entries(balancesByCurrency)) {
    const summary =
      balances[memberName] ||
      Object.entries(balances).find(
        ([k]) => k.trim().toLowerCase() === memberName.trim().toLowerCase()
      )?.[1];
    if (summary) {
      if (summary.totalPaid >= 0.01) totalPaid[code] = summary.totalPaid;
      if (summary.totalOwed >= 0.01) totalOwed[code] = summary.totalOwed;
      if (Math.abs(summary.netBalance) >= 0.01) netBalance[code] = summary.netBalance;
    }
  }

  return { totalPaid, totalOwed, netBalance };
}

export function calculateUserOweAndOwedByCurrency(
  expenses: Expense[],
  settlements: Settlement[],
  isSelf: (name: string) => boolean,
  defaultCurrency: string = 'USD'
): { youOwe: Record<string, number>; youAreOwed: Record<string, number> } {
  const directDebts = calculateDirectDebtsByCurrency(expenses, settlements, defaultCurrency);
  const youOwe: Record<string, number> = {};
  const youAreOwed: Record<string, number> = {};

  for (const debt of directDebts) {
    const code = (debt.currencyCode || defaultCurrency || 'USD').toUpperCase();
    if (isSelf(debt.debtor)) {
      youOwe[code] = Math.round(((youOwe[code] || 0) + debt.amount) * 100) / 100;
    } else if (isSelf(debt.creditor)) {
      youAreOwed[code] = Math.round(((youAreOwed[code] || 0) + debt.amount) * 100) / 100;
    }
  }

  return { youOwe, youAreOwed };
}

export function calculateTotalsByCurrency(
  expenses: Expense[],
  defaultCurrency: string = 'USD'
): Record<string, number> {
  const totals: Record<string, number> = {};
  for (const exp of expenses) {
    const code = (exp.currencyCode || defaultCurrency || 'USD').toUpperCase();
    totals[code] = Math.round(((totals[code] || 0) + Number(exp.amount)) * 100) / 100;
  }
  return totals;
}

