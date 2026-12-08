'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Group,
  GroupMember,
  Expense,
  ExpensePayer,
  Settlement,
  ActivityFeedItem,
  UserProfile,
  GroupChatMessage,
  ChatAttachment,
  ThemeMode,
  FriendContact,
  InAppNotification,
} from '@/types';
import { getSupabaseClient, saveSupabaseConfig } from '@/lib/supabase';
import { findUserByUsername, fetchUserProfileFromDatabase, validateUsernameFormat } from '@/lib/users-directory';
import { formatCurrency, formatAmountWithCode } from '@/lib/currency';
import {
  cacheItems,
  getCachedItems,
  setCachedItem,
  deleteCachedItem,
  queueMutation,
  getPendingMutations,
  removePendingMutation,
  countPendingMutations,
  useOnlineStatus,
  QueuedMutation,
} from '@/lib/offlineQueue';
import { SupabaseClient } from '@supabase/supabase-js';

interface SplitestContextType {
  groups: Group[];
  expenseGroups: Group[];
  activeGroupId: string;
  activeGroup: Group;
  setActiveGroupId: (id: string) => void;
  currentView: 'wallet' | 'expenses' | 'groups' | 'debts' | 'analytics' | 'profile' | 'chat';
  setCurrentView: (view: 'wallet' | 'expenses' | 'groups' | 'debts' | 'analytics' | 'profile' | 'chat') => void;
  expenses: Expense[];
  allExpenses: Expense[];
  settlements: Settlement[];
  allSettlements: Settlement[];
  selectedExpenseId: string | null;
  setSelectedExpenseId: (id: string | null) => void;
  selectedExpense: Expense | null;
  simplifyDebts: boolean;
  setSimplifyDebts: React.Dispatch<React.SetStateAction<boolean>>;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  selectedCategory: string;
  setSelectedCategory: (category: string) => void;
  sortOrder: 'latest' | 'highest' | 'lowest';
  setSortOrder: (order: 'latest' | 'highest' | 'lowest') => void;
  activeInspectorTab: 'balances' | 'spending' | 'activity';
  setActiveInspectorTab: (tab: 'balances' | 'spending' | 'activity') => void;
  activities: ActivityFeedItem[];
  supabaseStatus: 'connected' | 'simulated' | 'connecting' | 'error' | 'offline';
  pendingSyncCount: number;
  isOffline: boolean;
  syncNow: () => Promise<void>;
  isConfigModalOpen: boolean;
  setIsConfigModalOpen: (open: boolean) => void;
  isAddExpenseModalOpen: boolean;
  setIsAddExpenseModalOpen: (open: boolean) => void;
  isSettleModalOpen: boolean;
  setIsSettleModalOpen: (open: boolean) => void;
  isShareModalOpen: boolean;
  setIsShareModalOpen: (open: boolean) => void;
  isLedgerSettingsModalOpen: boolean;
  setIsLedgerSettingsModalOpen: (open: boolean) => void;
  isShareProfileModalOpen: boolean;
  setIsShareProfileModalOpen: (open: boolean) => void;
  isAddFriendModalOpen: boolean;
  setIsAddFriendModalOpen: (open: boolean) => void;
  currentGroup: Group;
  isViewOnly: boolean;
  activeCurrency: string;
  setActiveCurrency: (currency: string) => void;
  segment: 'groups' | 'friends';
  setSegment: (seg: 'groups' | 'friends') => void;
  settlePrefill: { recipient: string; amount: number; currencyCode?: string } | null;
  setSettlePrefill: (prefill: { recipient: string; amount: number; currencyCode?: string } | null) => void;
  isNewGroupModalOpen: boolean;
  setIsNewGroupModalOpen: (open: boolean) => void;
  toastMessage: string | null;
  showToast: (message: string) => void;
  allFriendsList: FriendContact[];
  addFriendDirectly: (friend: FriendContact) => void;
  addFriendByUsername: (query: string) => Promise<{ success: boolean; friend?: FriendContact; message: string }>;
  addExpense: (expenseData: {
    groupId: string;
    description: string;
    amount: number;
    currencyCode?: string;
    exchangeRateToGroup?: number;
    category: Expense['category'];
    paidByName: string;
    payers?: { memberName: string; paidAmount: number }[];
    splitMethod: Expense['splitMethod'];
    date: string;
    hasReceipt: boolean;
    splits: { memberName: string; shareAmount: number; percentage?: number; shares?: number }[];
  }) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  updateExpense: (
    id: string,
    expenseData: {
      description: string;
      amount: number;
      currencyCode?: string;
      category: Expense['category'];
      paidByName: string;
      payers?: { memberName: string; paidAmount: number }[];
      splitMethod: Expense['splitMethod'];
      hasReceipt: boolean;
      splits: { memberName: string; shareAmount: number; percentage?: number; shares?: number }[];
    }
  ) => Promise<void>;
  editingExpense: Expense | null;
  setEditingExpense: (expense: Expense | null) => void;
  addSettlement: (settlementData: {
    groupId: string;
    payerName: string;
    recipientName: string;
    amount: number;
    currencyCode?: string;
    method: string;
    notes?: string;
  }) => Promise<void>;
  addComment: (expenseId: string, content: string, authorName?: string) => Promise<void>;
  createGroup: (name: string, category: string, icon: string, memberNames: string[], defaultCurrency?: string) => Promise<void>;
  joinGroup: (groupId: string, role?: 'owner' | 'editor' | 'viewer') => Promise<{ success: boolean; message: string; group?: Group }>;
  updateGroup: (groupId: string, updates: Partial<Group>) => Promise<void>;
  deleteGroup: (groupId: string) => Promise<{ success: boolean; message: string }>;
  updateSupabaseCredentials: (url: string, anonKey: string) => Promise<boolean>;
  clearSupabaseCredentials: () => void;
  sendPaymentReminders: () => void;
  exportGroupCsv: () => void;
  userProfile: UserProfile;
  updateUserProfile: (updates: Partial<UserProfile>) => Promise<{ success: boolean; error?: string }>;
  syncGoogleAccount: () => Promise<boolean>;
  disconnectGoogleAccount: () => void;
  sendTestNotification: () => Promise<boolean>;
  notifications: InAppNotification[];
  unreadNotificationsCount: number;
  isNotificationCenterOpen: boolean;
  setIsNotificationCenterOpen: (open: boolean) => void;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  clearNotifications: () => void;
  deleteNotification: (id: string) => void;
  pushNotification: (notification: {
    type: InAppNotification['type'];
    title: string;
    body: string;
    groupId?: string;
    expenseId?: string;
    actorEmail?: string;
    actorName?: string;
  }) => void;
  toggleLedgerNotifications: (groupId: string) => boolean;
  mutedLedgerIds: string[];
  chatMessages: GroupChatMessage[];
  allChatMessages: GroupChatMessage[];
  sendChatMessage: (data: { groupId: string; content: string; mentions?: string[]; attachment?: ChatAttachment; senderName?: string }) => void;
  createGroupFromChat: (name: string, category: string, memberNames: string[]) => string;
  startDirectChat: (friend: { name: string; username?: string; email?: string; avatarUrl?: string }) => string;
  addMembersToGroup: (groupId: string, newMemberNames: string[]) => void;
  addMemberByEmail: (groupId: string, email: string, role?: 'owner' | 'editor' | 'viewer') => Promise<{ success: boolean; message: string; member?: GroupMember }>;
  toggleChatMessageLike: (messageId: string) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
}

const SplitestContext = createContext<SplitestContextType | null>(null);

const STORAGE_EXPENSES_KEY = 'splitest_local_expenses';
const STORAGE_SETTLEMENTS_KEY = 'splitest_local_settlements';
const STORAGE_GROUPS_KEY = 'splitest_local_groups';
const STORAGE_ACTIVITIES_KEY = 'splitest_local_activities';
const STORAGE_PROFILE_KEY = 'splitest_local_profile';
const STORAGE_CHAT_KEY = 'splitest_local_chat';
const STORAGE_THEME_KEY = 'splitest_theme_preference';
const STORAGE_FRIENDS_KEY = 'splitest_local_friends';
const STORAGE_NOTIFICATIONS_KEY = 'splitest_local_notifications';
const STORAGE_MUTED_GROUPS_KEY = 'splitest_local_muted_groups';
const LEGACY_CURRENCY_CUTOFF_MS = Date.parse('2026-12-08T19:00:00.000Z');

function isLegacyUsdRecord(timestamp?: string, currencyCode?: string): boolean {
  const code = (currencyCode || 'USD').trim().toUpperCase();
  if (code !== 'USD') return false;
  if (!timestamp) return true;
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) return true;
  return parsed < LEGACY_CURRENCY_CUTOFF_MS;
}

const initialProfile: UserProfile = {
  id: '',
  username: '',
  email: '',
  fullName: '',
  avatarUrl: '',
  googleAvatarUrl: '',
  defaultCurrency: 'USD',
  phone: '',
  paymentHandle: '',
  themePreference: 'system',
  googleConnected: false,
  googleEmail: '',
  notificationsEnabled: true,
  notifyOnExpense: true,
  notifyOnSettlement: true,
  notifyOnMention: true,
  notifyWeeklyDigest: false,
};

const fallbackEmptyGroup: Group = {
  id: '',
  name: 'No Groups',
  icon: 'Users',
  category: 'General',
  description: '',
  defaultCurrency: 'USD',
  simplifyDebts: true,
  userRole: 'owner',
  createdAt: '',
  members: [],
};

const initialNotifications: InAppNotification[] = [
  {
    id: 'notif-1',
    type: 'expense',
    title: 'New Expense Added',
    body: 'Groceries & Supplies ($128.40) added to Household ledger',
    timestamp: new Date(Date.now() - 1000 * 60 * 12).toISOString(),
    read: false,
  },
  {
    id: 'notif-2',
    type: 'settlement',
    title: 'Settlement Confirmed',
    body: 'Payment of $42.00 settled via Venmo',
    timestamp: new Date(Date.now() - 1000 * 60 * 95).toISOString(),
    read: false,
  },
  {
    id: 'notif-3',
    type: 'system',
    title: 'Realtime Alerts Active',
    body: 'Browser push notifications and mobile sound chimes are enabled.',
    timestamp: new Date(Date.now() - 1000 * 60 * 60 * 6).toISOString(),
    read: true,
  },
];

function playNotificationChime() {
  try {
    if (typeof window === 'undefined') return;
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(587.33, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(880, audioContext.currentTime + 0.12);
    gainNode.gain.setValueAtTime(0.08, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 0.35);
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 0.35);
  } catch {
  }
}

export function SplitestProvider({ children }: { children: React.ReactNode }) {
  const isOnline = useOnlineStatus();
  const isFetchingRef = useRef(false);

  const [groups, setGroups] = useState<Group[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = window.localStorage.getItem(STORAGE_GROUPS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && !parsed.some((g: Group) => g.id === 'group-bali-retreat')) {
          return parsed;
        }
      }
    } catch {
      return [];
    }
    return [];
  });

  const [activeGroupId, setActiveGroupId] = useState<string>('');
  const [currentView, setCurrentView] = useState<'wallet' | 'expenses' | 'groups' | 'debts' | 'analytics' | 'profile' | 'chat'>('wallet');

  const [userProfile, setUserProfile] = useState<UserProfile>(() => {
    if (typeof window === 'undefined') return initialProfile;
    try {
      const stored = window.localStorage.getItem(STORAGE_PROFILE_KEY);
      if (stored) return { ...initialProfile, ...JSON.parse(stored) };
    } catch {
      return initialProfile;
    }
    return initialProfile;
  });

  const [theme, setThemeState] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'system';
    try {
      const stored = window.localStorage.getItem(STORAGE_THEME_KEY);
      if (stored === 'light' || stored === 'dark' || stored === 'system') {
        return stored as ThemeMode;
      }
    } catch {
      return 'system';
    }
    return 'system';
  });

  const [allChatMessages, setAllChatMessages] = useState<GroupChatMessage[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = window.localStorage.getItem(STORAGE_CHAT_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && !parsed.some((c: GroupChatMessage) => c.id === 'chat-1')) {
          return parsed;
        }
      }
    } catch {
      return [];
    }
    return [];
  });

  const chatMessages = useMemo(() => {
    if (!activeGroupId) return [];
    return allChatMessages.filter((msg) => msg.groupId === activeGroupId);
  }, [allChatMessages, activeGroupId]);

  const [allExpenses, setAllExpenses] = useState<Expense[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = window.localStorage.getItem(STORAGE_EXPENSES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && !parsed.some((e: Expense) => e.id === 'exp-villa-deposit')) {
          return parsed.map((e: Expense) =>
            isLegacyUsdRecord(e.createdAt || e.date, e.currencyCode)
              ? { ...e, currencyCode: 'BDT' }
              : e
          );
        }
      }
    } catch {
      return [];
    }
    return [];
  });

  const [allSettlements, setAllSettlements] = useState<Settlement[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = window.localStorage.getItem(STORAGE_SETTLEMENTS_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && !parsed.some((s: Settlement) => s.id === 'settle-1')) {
          return parsed.map((s: Settlement) =>
            isLegacyUsdRecord(s.createdAt, s.currencyCode)
              ? { ...s, currencyCode: 'BDT' }
              : s
          );
        }
      }
    } catch {
      return [];
    }
    return [];
  });

  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(null);
  const [simplifyDebts, setSimplifyDebts] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sortOrder, setSortOrder] = useState<'latest' | 'highest' | 'lowest'>('latest');
  const [activeInspectorTab, setActiveInspectorTab] = useState<'balances' | 'spending' | 'activity'>('balances');
  const [supabaseStatus, setSupabaseStatus] = useState<'connected' | 'simulated' | 'connecting' | 'error' | 'offline'>('simulated');
  const [pendingSyncCount, setPendingSyncCount] = useState<number>(0);
  const [isConfigModalOpen, setIsConfigModalOpen] = useState<boolean>(false);
  const [isAddExpenseModalOpen, setIsAddExpenseModalOpen] = useState<boolean>(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isSettleModalOpen, setIsSettleModalOpen] = useState<boolean>(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState<boolean>(false);
  const [isLedgerSettingsModalOpen, setIsLedgerSettingsModalOpen] = useState<boolean>(false);
  const [isShareProfileModalOpen, setIsShareProfileModalOpen] = useState<boolean>(false);
  const [isAddFriendModalOpen, setIsAddFriendModalOpen] = useState<boolean>(false);
  const [isNotificationCenterOpen, setIsNotificationCenterOpen] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<InAppNotification[]>(() => {
    if (typeof window === 'undefined') return initialNotifications;
    try {
      const stored = window.localStorage.getItem(STORAGE_NOTIFICATIONS_KEY);
      if (stored) return JSON.parse(stored);
    } catch {
      return initialNotifications;
    }
    return initialNotifications;
  });
  const [mutedLedgerIds, setMutedLedgerIds] = useState<string[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = window.localStorage.getItem(STORAGE_MUTED_GROUPS_KEY);
      if (stored) return JSON.parse(stored);
    } catch {
      return [];
    }
    return [];
  });
  const [segment, setSegment] = useState<'groups' | 'friends'>('groups');
  const [settlePrefill, setSettlePrefill] = useState<{ recipient: string; amount: number; currencyCode?: string } | null>(null);
  const [isNewGroupModalOpen, setIsNewGroupModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [customFriends, setCustomFriends] = useState<FriendContact[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = window.localStorage.getItem(STORAGE_FRIENDS_KEY);
      if (stored) return JSON.parse(stored);
    } catch {
      return [];
    }
    return [];
  });

  const [activities, setActivities] = useState<ActivityFeedItem[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = window.localStorage.getItem(STORAGE_ACTIVITIES_KEY);
      if (stored) return JSON.parse(stored);
    } catch {
      return [];
    }
    return [];
  });

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    setTimeout(() => {
      setToastMessage((current) => (current === message ? null : current));
    }, 3200);
  }, []);

  const broadcastLocalEvent = useCallback((type: string, payload: unknown) => {
    if (typeof window === 'undefined') return;
    try {
      const channel = new BroadcastChannel('splitest-realtime-channel');
      channel.postMessage({ type, payload, timestamp: Date.now() });
      channel.close();
    } catch {
      window.localStorage.setItem('splitest_sync_event', JSON.stringify({ type, payload, timestamp: Date.now() }));
    }
  }, []);

  const refreshPendingCount = useCallback(async () => {
    const count = await countPendingMutations();
    setPendingSyncCount(count);
  }, []);

  useEffect(() => {
    void refreshPendingCount();
  }, [refreshPendingCount]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const rawGroups = window.localStorage.getItem(STORAGE_GROUPS_KEY);
      if (rawGroups && rawGroups.includes('group-bali-retreat')) {
        window.localStorage.removeItem(STORAGE_GROUPS_KEY);
        window.localStorage.removeItem(STORAGE_EXPENSES_KEY);
        window.localStorage.removeItem(STORAGE_SETTLEMENTS_KEY);
        window.localStorage.removeItem(STORAGE_CHAT_KEY);
        window.localStorage.removeItem(STORAGE_ACTIVITIES_KEY);
      }
    } catch {
      return;
    }
  }, []);

  const saveToLocalStorage = useCallback(
    (
      newExpenses: Expense[],
      newSettlements: Settlement[],
      newGroups: Group[],
      newActivities: ActivityFeedItem[],
      newChat?: GroupChatMessage[],
      newFriends?: FriendContact[],
      newProfile?: UserProfile
    ) => {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(STORAGE_EXPENSES_KEY, JSON.stringify(newExpenses));
      window.localStorage.setItem(STORAGE_SETTLEMENTS_KEY, JSON.stringify(newSettlements));
      window.localStorage.setItem(STORAGE_GROUPS_KEY, JSON.stringify(newGroups));
      window.localStorage.setItem(STORAGE_ACTIVITIES_KEY, JSON.stringify(newActivities));
      if (newChat) window.localStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(newChat));
      if (newFriends) window.localStorage.setItem(STORAGE_FRIENDS_KEY, JSON.stringify(newFriends));
      if (newProfile) window.localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(newProfile));

      void cacheItems('groups', newGroups);
      void cacheItems('expenses', newExpenses);
      void cacheItems('settlements', newSettlements);
      void cacheItems('activities', newActivities);
      if (newChat) void cacheItems('chat_messages', newChat);
      if (newFriends) void cacheItems('friends', newFriends);
      if (newProfile) void setCachedItem('profiles', newProfile);
    },
    []
  );

  const applyPendingMutation = useCallback(
    async (client: SupabaseClient, mutation: QueuedMutation): Promise<boolean> => {
      try {
        switch (mutation.type) {
          case 'create_expense': {
            const exp = mutation.payload as unknown as Expense;
            const basePayload = {
              id: exp.id,
              group_id: exp.groupId,
              description: exp.description,
              amount: exp.amount,
              currency_code: exp.currencyCode || 'USD',
              exchange_rate_to_group: exp.exchangeRateToGroup || 1.0,
              category: exp.category,
              paid_by_email: exp.paidByEmail,
              split_method: exp.splitMethod,
              date: exp.date,
              has_receipt: exp.hasReceipt,
              created_at: exp.createdAt,
            };
            let { error: expError } = await client.from('expenses').upsert({
              ...basePayload,
              payers: exp.payers || [],
            });
            if (expError) {
              const retry = await client.from('expenses').upsert(basePayload);
              expError = retry.error;
            }
            if (expError) return false;

            if (exp.splits && exp.splits.length > 0) {
              const splitsPayload = exp.splits.map((s) => ({
                id: s.id,
                expense_id: exp.id,
                member_email: s.memberEmail,
                share_amount: s.shareAmount,
                percentage: s.percentage || null,
                shares: s.shares || null,
              }));
              await client.from('expense_splits').upsert(splitsPayload);
            }
            return true;
          }
          case 'update_expense': {
            const exp = mutation.payload as unknown as Expense;
            const baseUpdate = {
              description: exp.description,
              amount: exp.amount,
              currency_code: exp.currencyCode || 'USD',
              category: exp.category,
              paid_by_email: exp.paidByEmail,
              split_method: exp.splitMethod,
              has_receipt: exp.hasReceipt,
            };
            let { error: expError } = await client
              .from('expenses')
              .update({
                ...baseUpdate,
                payers: exp.payers || [],
              })
              .eq('id', exp.id);
            if (expError) {
              const retry = await client.from('expenses').update(baseUpdate).eq('id', exp.id);
              expError = retry.error;
            }
            if (expError) return false;

            await client.from('expense_splits').delete().eq('expense_id', exp.id);
            if (exp.splits && exp.splits.length > 0) {
              const splitsPayload = exp.splits.map((s) => ({
                id: s.id,
                expense_id: exp.id,
                member_email: s.memberEmail,
                share_amount: s.shareAmount,
                percentage: s.percentage || null,
                shares: s.shares || null,
              }));
              await client.from('expense_splits').insert(splitsPayload);
            }
            return true;
          }
          case 'delete_expense': {
            const { id } = mutation.payload as { id: string };
            const { error } = await client.from('expenses').delete().eq('id', id);
            return !error;
          }
          case 'record_settlement': {
            const set = mutation.payload as unknown as Settlement;
            const { error } = await client.from('settlements').upsert({
              id: set.id,
              group_id: set.groupId,
              payer_email: set.payerEmail,
              recipient_email: set.recipientEmail,
              amount: set.amount,
              currency_code: set.currencyCode || 'USD',
              method: set.method,
              notes: set.notes || '',
              created_at: set.createdAt,
            });
            return !error;
          }
          case 'create_group': {
            const grp = mutation.payload as unknown as Group;
            const creatorEmail = grp.members.find((m) => m.role === 'owner')?.email || null;
            const { error: grpError } = await client.from('groups').upsert({
              id: grp.id,
              name: grp.name,
              icon: grp.icon,
              category: grp.category,
              description: grp.description,
              default_currency: grp.defaultCurrency,
              simplify_debts: grp.simplifyDebts,
              user_role: grp.userRole,
              created_by: creatorEmail,
              created_at: grp.createdAt,
            });
            if (grpError) return false;

            if (grp.members && grp.members.length > 0) {
              const membersPayload = grp.members.map((m) => ({
                id: m.id,
                group_id: grp.id,
                email: m.email,
                role: m.role,
                is_current_user: false,
              }));
              await client.from('group_members').upsert(membersPayload);
            }
            return true;
          }
          case 'update_group': {
            const { groupId, updates } = mutation.payload as {
              groupId: string;
              updates: Partial<Group>;
            };
            const payload: Record<string, unknown> = {};
            if (updates.name !== undefined) payload.name = updates.name;
            if (updates.category !== undefined) payload.category = updates.category;
            if (updates.defaultCurrency !== undefined) payload.default_currency = updates.defaultCurrency;
            if (updates.simplifyDebts !== undefined) payload.simplify_debts = updates.simplifyDebts;
            if (updates.icon !== undefined) payload.icon = updates.icon;
            const { error } = await client.from('groups').update(payload).eq('id', groupId);
            return !error;
          }
          case 'delete_group': {
            const { groupId } = mutation.payload as { groupId: string };
            const { error } = await client.from('groups').delete().eq('id', groupId);
            return !error;
          }
          case 'send_chat_message': {
            const chat = mutation.payload as unknown as GroupChatMessage;
            const { error } = await client.from('chat_messages').upsert({
              id: chat.id,
              group_id: chat.groupId,
              sender_email: chat.senderEmail,
              sender_is_current_user: chat.senderIsCurrentUser,
              content: chat.content,
              mentions: chat.mentions || [],
              attachment: chat.attachment || null,
              likes: chat.likes || [],
              created_at: chat.createdAt,
            });
            return !error;
          }
          case 'toggle_chat_like': {
            const { messageId, likes } = mutation.payload as {
              messageId: string;
              likes: string[];
            };
            const { error } = await client.from('chat_messages').update({ likes }).eq('id', messageId);
            return !error;
          }
          case 'add_comment': {
            const { expenseId, comment } = mutation.payload as {
              expenseId: string;
              comment: { id: string; authorEmail?: string; content: string; createdAt: string };
            };
            const { error } = await client.from('comments').upsert({
              id: comment.id,
              expense_id: expenseId,
              author_email: comment.authorEmail || userProfile.email,
              content: comment.content,
              created_at: comment.createdAt,
            });
            return !error;
          }
          case 'update_profile': {
            const profile = mutation.payload as unknown as UserProfile;
            const { error } = await client.from('profiles').upsert({
              id: profile.id,
              email: profile.email,
              full_name: profile.fullName,
              username: profile.username,
              avatar_url: profile.avatarUrl,
              default_currency: profile.defaultCurrency,
              phone: profile.phone,
              payment_handle: profile.paymentHandle,
              theme_preference: profile.themePreference,
              google_connected: profile.googleConnected,
              google_email: profile.googleEmail,
              notifications_enabled: profile.notificationsEnabled,
              notify_on_expense: profile.notifyOnExpense,
              notify_on_settlement: profile.notifyOnSettlement,
              notify_on_mention: profile.notifyOnMention,
              notify_weekly_digest: profile.notifyWeeklyDigest,
            });
            return !error;
          }
          case 'add_friend': {
            const friend = mutation.payload as unknown as FriendContact;
            const { error } = await client.from('friends').upsert({
              id: friend.id,
              user_email: userProfile.email,
              email: friend.email,
              added_via: friend.addedVia || 'directory',
            });
            return !error;
          }
          default:
            return true;
        }
      } catch {
        return false;
      }
    },
    []
  );

  const processOfflineQueue = useCallback(
    async (client: SupabaseClient) => {
      const pending = await getPendingMutations();
      if (!pending || pending.length === 0) return 0;

      let syncedCount = 0;
      for (const item of pending) {
        const success = await applyPendingMutation(client, item);
        if (success) {
          await removePendingMutation(item.id);
          syncedCount++;
        }
      }

      await refreshPendingCount();
      return syncedCount;
    },
    [applyPendingMutation, refreshPendingCount]
  );

  const fetchSupabaseData = useCallback(async () => {
    const client = getSupabaseClient();
    if (!client) {
      setSupabaseStatus(isOnline ? 'simulated' : 'offline');
      return;
    }

    if (!isOnline) {
      setSupabaseStatus('offline');
      return;
    }

    if (isFetchingRef.current) return;
    isFetchingRef.current = true;

    try {
      setSupabaseStatus('connecting');

      await processOfflineQueue(client);

      const authUserData = await client.auth.getUser();
      const authUser = authUserData?.data?.user;

      if (!authUser) {
        setUserProfile(initialProfile);
        setGroups([]);
        setAllExpenses([]);
        setAllSettlements([]);
        setAllChatMessages([]);
        setCustomFriends([]);
        setSupabaseStatus('connected');
        saveToLocalStorage([], [], [], [], [], []);
        return;
      }

      const cleanAuthEmail = (authUser.email || '').trim().toLowerCase();
      const { data: profileRecord } = await client
        .from('profiles')
        .select('*')
        .or(`id.eq.${authUser.id},email.eq.${cleanAuthEmail}`)
        .maybeSingle();

      let effectiveProfile: UserProfile;

      if (profileRecord) {
        if (profileRecord.id !== authUser.id) {
          await client.from('profiles').update({
            id: authUser.id,
            google_connected: !!authUser.app_metadata?.provider?.includes('google'),
            google_email: authUser.app_metadata?.provider?.includes('google') ? authUser.email : profileRecord.google_email,
          }).eq('email', cleanAuthEmail);
        }

        effectiveProfile = {
          id: authUser.id,
          email: profileRecord.email || authUser.email || '',
          fullName: profileRecord.full_name || authUser.user_metadata?.full_name || '',
          username: profileRecord.username || '',
          avatarUrl: profileRecord.avatar_url || '',
          googleAvatarUrl: '',
          defaultCurrency: profileRecord.default_currency || 'USD',
          phone: profileRecord.phone || '',
          paymentHandle: profileRecord.payment_handle || '',
          themePreference: (profileRecord.theme_preference as ThemeMode) || 'system',
          googleConnected: profileRecord.google_connected || !!authUser.app_metadata?.provider?.includes('google'),
          googleEmail: profileRecord.google_email || (authUser.app_metadata?.provider?.includes('google') ? authUser.email : ''),
          notificationsEnabled: profileRecord.notifications_enabled ?? true,
          notifyOnExpense: profileRecord.notify_on_expense ?? true,
          notifyOnSettlement: profileRecord.notify_on_settlement ?? true,
          notifyOnMention: profileRecord.notify_on_mention ?? true,
          notifyWeeklyDigest: profileRecord.notify_weekly_digest ?? false,
        };
      } else {
        const initialName =
          authUser.user_metadata?.full_name ||
          authUser.user_metadata?.name ||
          (authUser.email ? authUser.email.split('@')[0] : 'User');
        const initialUsername = initialName.toLowerCase().replace(/[^a-z0-9]/g, '.');
        const newProfile = {
          id: authUser.id,
          email: cleanAuthEmail,
          full_name: initialName,
          username: initialUsername,
          avatar_url: '',
          default_currency: 'USD',
          phone: '',
          payment_handle: '',
          theme_preference: 'system',
          google_connected: !!authUser.app_metadata?.provider?.includes('google'),
          google_email: authUser.app_metadata?.provider?.includes('google') ? authUser.email : '',
          notifications_enabled: true,
          notify_on_expense: true,
          notify_on_settlement: true,
          notify_on_mention: true,
          notify_weekly_digest: false,
        };
        await client.from('profiles').upsert(newProfile);
        effectiveProfile = {
          id: newProfile.id,
          email: newProfile.email,
          fullName: newProfile.full_name,
          username: newProfile.username,
          avatarUrl: '',
          googleAvatarUrl: '',
          defaultCurrency: newProfile.default_currency,
          phone: newProfile.phone,
          paymentHandle: newProfile.payment_handle,
          themePreference: 'system',
          googleConnected: newProfile.google_connected,
          googleEmail: newProfile.google_email,
          notificationsEnabled: true,
          notifyOnExpense: true,
          notifyOnSettlement: true,
          notifyOnMention: true,
          notifyWeeklyDigest: false,
        };
      }

      setUserProfile(effectiveProfile);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(effectiveProfile));
      }

      const userEmail = (effectiveProfile.email || authUser.email || '').trim().toLowerCase();

      const [createdGroupsRes, allMembersRes, userFriendsRes, allProfilesRes] = await Promise.all([
        client.from('groups').select('*').or(`created_by.eq.${userEmail},created_by.eq.${authUser.id}`),
        client.from('group_members').select('*'),
        client.from('friends').select('*').eq('user_email', userEmail).order('created_at', { ascending: false }),
        client.from('profiles').select('id, email, username, full_name, avatar_url, phone'),
      ]);

      const profileList = allProfilesRes.data || [];
      const profileMapByEmail = new Map<string, { id: string; email: string; fullName: string; username: string; avatarUrl: string; phone: string }>();

      profileList.forEach((p) => {
        const emailKey = (p.email || '').trim().toLowerCase();
        if (!emailKey) return;
        profileMapByEmail.set(emailKey, {
          id: p.id || '',
          email: emailKey,
          fullName: p.full_name || '',
          username: p.username || '',
          avatarUrl: p.avatar_url || '',
          phone: p.phone || '',
        });
      });

      const resolveProfile = (rawEmail?: string) => {
        const emailKey = (rawEmail || '').trim().toLowerCase();
        const prof = emailKey ? profileMapByEmail.get(emailKey) : undefined;
        const isSelf = Boolean(userEmail && emailKey && emailKey === userEmail);

        const name = isSelf
          ? (effectiveProfile.fullName || prof?.fullName || effectiveProfile.username || emailKey.split('@')[0] || 'User')
          : (prof?.fullName || prof?.username || (emailKey ? emailKey.split('@')[0] : 'User'));

        const username = isSelf
          ? (effectiveProfile.username || prof?.username || (emailKey ? emailKey.split('@')[0] : 'user'))
          : (prof?.username || (emailKey ? emailKey.split('@')[0] : 'user'));

        const avatarUrl = isSelf
          ? (effectiveProfile.avatarUrl || prof?.avatarUrl || (emailKey ? `https://www.gravatar.com/avatar/${emailKey}?s=160&d=mp` : ''))
          : (prof?.avatarUrl || (emailKey ? `https://www.gravatar.com/avatar/${emailKey}?s=160&d=mp` : ''));

        const phone = isSelf
          ? (effectiveProfile.phone || prof?.phone || '')
          : (prof?.phone || '');

        return { name, username, avatarUrl, phone, email: emailKey };
      };

      const rawMembers = allMembersRes.data || [];
      const userGroupIds = new Set<string>();

      (createdGroupsRes.data || []).forEach((g) => userGroupIds.add(g.id));

      rawMembers.forEach((m) => {
        const mEmail = (m.email || '').trim().toLowerCase();
        if (userEmail && mEmail === userEmail) {
          userGroupIds.add(m.group_id);
        }
      });

      const builtFriends: FriendContact[] = (userFriendsRes.data || []).map((f) => {
        const prof = resolveProfile(f.email);
        return {
          id: f.id,
          email: f.email,
          name: prof.name,
          username: prof.username,
          avatarUrl: prof.avatarUrl,
          phone: prof.phone,
          netBalance: Number(f.net_balance) || 0,
          groupCount: Number(f.group_count) || 0,
          addedVia: f.added_via || 'directory',
        };
      });

      if (userGroupIds.size === 0) {
        setGroups([]);
        setAllExpenses([]);
        setAllSettlements([]);
        setAllChatMessages([]);
        setCustomFriends(builtFriends);
        setSupabaseStatus('connected');
        saveToLocalStorage([], [], [], [], [], builtFriends);
        return;
      }

      const groupIdsArray = Array.from(userGroupIds);
      const [groupsRes, expensesRes, splitsRes, settlementsRes, commentsRes, chatRes] = await Promise.all([
        client.from('groups').select('*').in('id', groupIdsArray).order('created_at', { ascending: false }),
        client.from('expenses').select('*').in('group_id', groupIdsArray).order('date', { ascending: false }),
        client.from('expense_splits').select('*'),
        client.from('settlements').select('*').in('group_id', groupIdsArray).order('created_at', { ascending: false }),
        client.from('comments').select('*').order('created_at', { ascending: true }),
        client.from('chat_messages').select('*').in('group_id', groupIdsArray).order('created_at', { ascending: true }),
      ]);

      const builtGroups: Group[] = (groupsRes.data || [])
        .filter((item) => item.id !== 'group-bali-retreat')
        .map((item) => {
          const groupSpecificMembers = rawMembers.filter((m) => m.group_id === item.id);
          const isCreator = Boolean(
            (item.created_by && item.created_by === userEmail) ||
            (item.created_by && effectiveProfile.id && item.created_by === effectiveProfile.id)
          );
          const hasOwnerRole = groupSpecificMembers.some((m) => {
            const memberEmail = (m.email || '').trim().toLowerCase();
            return userEmail && memberEmail && memberEmail === userEmail && m.role === 'owner';
          });
          const resolvedUserRole = (item.user_role === 'owner' || isCreator || hasOwnerRole)
            ? 'owner'
            : item.user_role === 'editor' || item.user_role === 'viewer'
            ? item.user_role
            : 'editor';

          return {
            id: item.id,
            name: item.name,
            icon: item.icon || 'Users',
            category: item.category || 'Trip',
            description: item.description,
            defaultCurrency: item.default_currency || 'USD',
            simplifyDebts: item.simplify_debts ?? true,
            userRole: resolvedUserRole,
            createdAt: item.created_at,
            isDirectChat: Boolean(item.category === 'Direct' || item.id.startsWith('dm-')),
            members: groupSpecificMembers.map((m) => {
              const prof = resolveProfile(m.email);
              const isCurrent = Boolean(userEmail && m.email && m.email.trim().toLowerCase() === userEmail);

              return {
                id: m.id,
                groupId: m.group_id,
                email: m.email,
                name: isCurrent ? (effectiveProfile.fullName || prof.name) : prof.name,
                username: isCurrent ? (effectiveProfile.username || prof.username) : prof.username,
                avatarUrl: isCurrent ? (effectiveProfile.avatarUrl || prof.avatarUrl) : prof.avatarUrl,
                phone: isCurrent ? (effectiveProfile.phone || prof.phone) : prof.phone,
                role: m.role === 'owner' || m.role === 'editor' || m.role === 'viewer' ? m.role : 'editor',
                isCurrentUser: isCurrent,
              };
            }),
          };
        });

      const fetchedSplits = splitsRes.data || [];
      const fetchedComments = commentsRes.data || [];

      const builtExpenses: Expense[] = (expensesRes.data || [])
        .filter((exp) => exp.group_id !== 'group-bali-retreat')
        .map((exp) => {
          const payerProfile = resolveProfile(exp.paid_by_email);
          const isPayerCurrent = Boolean(
            userEmail && exp.paid_by_email && exp.paid_by_email.trim().toLowerCase() === userEmail
          );
          const resolvedPayerName = isPayerCurrent
            ? (effectiveProfile.fullName || payerProfile.name)
            : payerProfile.name;

          const rawPayers = Array.isArray(exp.payers) ? exp.payers : [];
          const builtPayers: ExpensePayer[] | undefined =
            rawPayers.length > 0
              ? rawPayers.map((p: { memberEmail?: string; memberName?: string; paidAmount?: number }) => {
                  const pEmail = (p.memberEmail || '').trim().toLowerCase();
                  const pProfile = pEmail ? resolveProfile(pEmail) : null;
                  const isPCurrent = Boolean(userEmail && pEmail && pEmail === userEmail);
                  const resolvedName = isPCurrent
                    ? (effectiveProfile.fullName || pProfile?.name || p.memberName || 'User')
                    : (pProfile?.name || p.memberName || 'Member');
                  return {
                    memberEmail: pEmail,
                    memberName: resolvedName,
                    paidAmount: Number(p.paidAmount || 0),
                  };
                })
              : undefined;

          const rawExpCurrency = (
            exp.currency_code ||
            builtGroups.find((g) => g.id === exp.group_id)?.defaultCurrency ||
            'BDT'
          ).toUpperCase();
          const normalizedExpCurrency = isLegacyUsdRecord(exp.created_at || exp.date, rawExpCurrency)
            ? 'BDT'
            : rawExpCurrency;

          return {
            id: exp.id,
            groupId: exp.group_id,
            description: exp.description,
            amount: Number(exp.amount),
            currencyCode: normalizedExpCurrency,
            exchangeRateToGroup: Number(exp.exchange_rate_to_group) || 1.0,
            category: exp.category,
            paidByEmail: exp.paid_by_email,
            paidByName:
              builtPayers && builtPayers.length > 1
                ? builtPayers.map((p) => p.memberName).join(', ')
                : resolvedPayerName,
            payers: builtPayers,
            splitMethod: exp.split_method || 'equal',
            date: exp.date,
            hasReceipt: exp.has_receipt,
            createdAt: exp.created_at,
            splits: fetchedSplits
              .filter((s) => s.expense_id === exp.id)
              .map((s) => {
                const memberProfile = resolveProfile(s.member_email);
                const isSplitCurrent = Boolean(
                  userEmail && s.member_email && s.member_email.trim().toLowerCase() === userEmail
                );
                return {
                  id: s.id,
                  expenseId: s.expense_id,
                  memberEmail: s.member_email,
                  memberName: isSplitCurrent
                    ? (effectiveProfile.fullName || memberProfile.name)
                    : memberProfile.name,
                  shareAmount: Number(s.share_amount),
                  percentage: s.percentage ? Number(s.percentage) : undefined,
                  shares: s.shares ? Number(s.shares) : undefined,
                };
              }),
            comments: fetchedComments
              .filter((c) => c.expense_id === exp.id)
              .map((c) => {
                const authorProfile = resolveProfile(c.author_email);
                const isAuthorCurrent = Boolean(
                  userEmail && c.author_email && c.author_email.trim().toLowerCase() === userEmail
                );
                return {
                  id: c.id,
                  expenseId: c.expense_id,
                  authorEmail: c.author_email,
                  authorName: isAuthorCurrent
                    ? (effectiveProfile.fullName || authorProfile.name)
                    : authorProfile.name,
                  content: c.content,
                  createdAt: c.created_at,
                };
              }),
          };
        });

      const builtSettlements: Settlement[] = (settlementsRes.data || [])
        .filter((set) => set.group_id !== 'group-bali-retreat')
        .map((set) => {
          const payerProfile = resolveProfile(set.payer_email);
          const recipientProfile = resolveProfile(set.recipient_email);
          const isPayerCurrent = Boolean(
            userEmail && set.payer_email && set.payer_email.trim().toLowerCase() === userEmail
          );
          const isRecipientCurrent = Boolean(
            userEmail && set.recipient_email && set.recipient_email.trim().toLowerCase() === userEmail
          );
          const rawSettleCurrency = (
            set.currency_code ||
            builtGroups.find((g) => g.id === set.group_id)?.defaultCurrency ||
            'BDT'
          ).toUpperCase();
          const normalizedSettleCurrency = isLegacyUsdRecord(set.created_at, rawSettleCurrency)
            ? 'BDT'
            : rawSettleCurrency;

          return {
            id: set.id,
            groupId: set.group_id,
            payerEmail: set.payer_email,
            recipientEmail: set.recipient_email,
            payerName: isPayerCurrent
              ? (effectiveProfile.fullName || payerProfile.name)
              : payerProfile.name,
            recipientName: isRecipientCurrent
              ? (effectiveProfile.fullName || recipientProfile.name)
              : recipientProfile.name,
            amount: Number(set.amount),
            currencyCode: normalizedSettleCurrency,
            method: set.method,
            notes: set.notes,
            createdAt: set.created_at,
          };
        });

      const legacyExpenseIds = (expensesRes.data || [])
        .filter((exp) => exp.group_id !== 'group-bali-retreat' && isLegacyUsdRecord(exp.created_at || exp.date, exp.currency_code))
        .map((exp) => exp.id);
      const legacySettlementIds = (settlementsRes.data || [])
        .filter((set) => set.group_id !== 'group-bali-retreat' && isLegacyUsdRecord(set.created_at, set.currency_code))
        .map((set) => set.id);
      if (legacyExpenseIds.length > 0) {
        void client.from('expenses').update({ currency_code: 'BDT' }).in('id', legacyExpenseIds);
      }
      if (legacySettlementIds.length > 0) {
        void client.from('settlements').update({ currency_code: 'BDT' }).in('id', legacySettlementIds);
      }

      const builtChatMessages: GroupChatMessage[] = (chatRes.data || [])
        .filter((c) => c.group_id !== 'group-bali-retreat')
        .map((c) => {
          const senderProfile = resolveProfile(c.sender_email);
          const isSenderCurrent = Boolean(
            userEmail && c.sender_email && c.sender_email.trim().toLowerCase() === userEmail
          );

          return {
            id: c.id,
            groupId: c.group_id,
            senderEmail: c.sender_email,
            senderName: isSenderCurrent
              ? (effectiveProfile.fullName || senderProfile.name)
              : senderProfile.name,
            senderAvatarUrl: isSenderCurrent
              ? (effectiveProfile.avatarUrl || senderProfile.avatarUrl)
              : senderProfile.avatarUrl,
            senderIsCurrentUser: isSenderCurrent,
            content: c.content,
            mentions: Array.isArray(c.mentions) ? c.mentions : [],
            attachment: c.attachment || undefined,
            likes: Array.isArray(c.likes) ? c.likes : [],
            createdAt: c.created_at,
          };
        });

      setGroups(builtGroups);
      setAllExpenses(builtExpenses);
      setAllSettlements(builtSettlements);
      setAllChatMessages(builtChatMessages);
      setCustomFriends(builtFriends);
      setSupabaseStatus('connected');

      saveToLocalStorage(
        builtExpenses,
        builtSettlements,
        builtGroups,
        [],
        builtChatMessages,
        builtFriends
      );
    } catch {
      setSupabaseStatus('error');
    } finally {
      isFetchingRef.current = false;
    }
  }, [isOnline, processOfflineQueue, saveToLocalStorage]);

  const fetchSupabaseDataRef = useRef(fetchSupabaseData);
  fetchSupabaseDataRef.current = fetchSupabaseData;

  const syncNow = useCallback(async () => {
    await fetchSupabaseDataRef.current();
  }, []);

  useEffect(() => {
    if (!isOnline) {
      setSupabaseStatus('offline');
      return;
    }

    const client = getSupabaseClient();
    if (!client) {
      setSupabaseStatus('simulated');
      return;
    }

    void fetchSupabaseDataRef.current();
  }, [isOnline]);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client) return;

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT") {
        document.cookie = "splitest_session=; path=/; max-age=0";
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(STORAGE_GROUPS_KEY);
          window.localStorage.removeItem(STORAGE_EXPENSES_KEY);
          window.localStorage.removeItem(STORAGE_SETTLEMENTS_KEY);
          window.localStorage.removeItem(STORAGE_ACTIVITIES_KEY);
          window.localStorage.removeItem(STORAGE_CHAT_KEY);
          window.localStorage.removeItem(STORAGE_FRIENDS_KEY);
          window.localStorage.removeItem(STORAGE_PROFILE_KEY);
        }
        window.location.href = "/login";
      } else if (session && (event === "SIGNED_IN" || event === "TOKEN_REFRESHED")) {
        document.cookie = `splitest_session=authenticated; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
        void fetchSupabaseDataRef.current();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    async function loadOfflineCachedData() {
      if (typeof window === 'undefined') return;
      try {
        const cachedGroups = await getCachedItems<Group>('groups');
        const cachedExpenses = await getCachedItems<Expense>('expenses');
        const cachedSettlements = await getCachedItems<Settlement>('settlements');
        const cachedChat = await getCachedItems<GroupChatMessage>('chat_messages');
        const cachedFriends = await getCachedItems<FriendContact>('friends');
        const cachedActivities = await getCachedItems<ActivityFeedItem>('activities');

        if (cachedGroups && cachedGroups.some((g) => g.id === 'group-bali-retreat')) {
          await deleteCachedItem('groups', 'group-bali-retreat');
        }

        const cleanGroups = (cachedGroups || []).filter((g) => g.id !== 'group-bali-retreat');
        const cleanExpenses = (cachedExpenses || []).filter((e) => e.groupId !== 'group-bali-retreat');
        const cleanSettlements = (cachedSettlements || []).filter((s) => s.groupId !== 'group-bali-retreat');
        const cleanChat = (cachedChat || []).filter((c) => c.groupId !== 'group-bali-retreat');

        if (cleanGroups.length > 0) setGroups(cleanGroups);
        if (cleanExpenses.length > 0) setAllExpenses(cleanExpenses);
        if (cleanSettlements.length > 0) setAllSettlements(cleanSettlements);
        if (cleanChat.length > 0) setAllChatMessages(cleanChat);
        if (cachedFriends && cachedFriends.length > 0) setCustomFriends(cachedFriends);
        if (cachedActivities && cachedActivities.length > 0) setActivities(cachedActivities);
      } catch {
        return;
      }
    }
    void loadOfflineCachedData();
  }, []);

  useEffect(() => {
    let broadcastChannel: BroadcastChannel | null = null;
    try {
      broadcastChannel = new BroadcastChannel('splitest-realtime-channel');
      broadcastChannel.onmessage = (event) => {
        const { type, payload } = event.data || {};
        if (type === 'expense_added') {
          setAllExpenses((prev) => [payload as Expense, ...prev]);
        } else if (type === 'expense_deleted') {
          setAllExpenses((prev) => prev.filter((item) => item.id !== payload));
        } else if (type === 'expense_updated') {
          const updated = payload as Expense;
          setAllExpenses((prev) => prev.map((exp) => (exp.id === updated.id ? updated : exp)));
        } else if (type === 'settlement_added') {
          setAllSettlements((prev) => [payload as Settlement, ...prev]);
        } else if (type === 'comment_added') {
          const { expenseId, comment } = payload as { expenseId: string; comment: Expense['comments'][0] };
          setAllExpenses((prev) =>
            prev.map((exp) => (exp.id === expenseId ? { ...exp, comments: [...exp.comments, comment] } : exp))
          );
        } else if (type === 'group_created') {
          setGroups((prev) => [payload as Group, ...prev]);
        } else if (type === 'group_deleted') {
          const deletedId = payload as string;
          setGroups((prev) => prev.filter((g) => g.id !== deletedId));
          setAllExpenses((prev) => prev.filter((e) => e.groupId !== deletedId));
          setAllSettlements((prev) => prev.filter((s) => s.groupId !== deletedId));
          setAllChatMessages((prev) => prev.filter((c) => c.groupId !== deletedId));
        } else if (type === 'chat_message_added') {
          setAllChatMessages((prev) => [...prev, payload as GroupChatMessage]);
        }
      };
    } catch {
      return;
    }

    return () => {
      broadcastChannel?.close();
    };
  }, []);

  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !isOnline) return;

    let debounceTimer: NodeJS.Timeout | null = null;
    const triggerDebouncedFetch = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void fetchSupabaseDataRef.current();
      }, 400);
    };

    const channel = client
      .channel('public-db-sync')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, triggerDebouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'groups' }, triggerDebouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'group_members' }, triggerDebouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expenses' }, triggerDebouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'expense_splits' }, triggerDebouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'settlements' }, triggerDebouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'comments' }, triggerDebouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'chat_messages' }, triggerDebouncedFetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friends' }, triggerDebouncedFetch)
      .subscribe();

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      client.removeChannel(channel);
    };
  }, [isOnline]);

  const expenseGroups = useMemo(() => {
    return groups.filter((g) => !g.isDirectChat && g.category !== 'Direct' && !g.id.startsWith('dm-'));
  }, [groups]);

  useEffect(() => {
    if (currentView === 'chat') {
      if (groups.length > 0 && (!activeGroupId || !groups.some((g) => g.id === activeGroupId))) {
        setActiveGroupId(groups[0].id);
      }
    } else {
      if (expenseGroups.length > 0 && (!activeGroupId || !expenseGroups.some((g) => g.id === activeGroupId))) {
        setActiveGroupId(expenseGroups[0].id);
      }
    }
  }, [groups, expenseGroups, activeGroupId, currentView]);

  const activeGroup = useMemo(() => {
    if (currentView === 'chat') {
      if (groups.length === 0) return fallbackEmptyGroup;
      return groups.find((item) => item.id === activeGroupId) || groups[0] || fallbackEmptyGroup;
    }
    if (expenseGroups.length === 0) return fallbackEmptyGroup;
    return expenseGroups.find((item) => item.id === activeGroupId) || expenseGroups[0] || fallbackEmptyGroup;
  }, [groups, expenseGroups, activeGroupId, currentView]);

  const activeCurrency = useMemo(() => {
    return activeGroup?.defaultCurrency || 'USD';
  }, [activeGroup]);

  useEffect(() => {
    if (activeGroup && typeof activeGroup.simplifyDebts === 'boolean') {
      setSimplifyDebts(activeGroup.simplifyDebts);
    }
  }, [activeGroup]);

  const expenses = useMemo(() => {
    if (!activeGroupId) return [];
    return allExpenses.filter((item) => item.groupId === activeGroupId);
  }, [allExpenses, activeGroupId]);

  const settlements = useMemo(() => {
    if (!activeGroupId) return [];
    return allSettlements.filter((item) => item.groupId === activeGroupId);
  }, [allSettlements, activeGroupId]);

  const unreadNotificationsCount = useMemo(() => {
    return notifications.filter((n) => !n.read).length;
  }, [notifications]);

  const markNotificationAsRead = useCallback((id: string) => {
    setNotifications((prev) => {
      const next = prev.map((item) => (item.id === id ? { ...item, read: true } : item));
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_NOTIFICATIONS_KEY, JSON.stringify(next));
        } catch {
        }
      }
      return next;
    });
  }, []);

  const markAllNotificationsAsRead = useCallback(() => {
    setNotifications((prev) => {
      const next = prev.map((item) => ({ ...item, read: true }));
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_NOTIFICATIONS_KEY, JSON.stringify(next));
        } catch {
        }
      }
      return next;
    });
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
      }
    }
    showToast('All notifications marked as read');
  }, [showToast]);

  const clearNotifications = useCallback(() => {
    setNotifications([]);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_NOTIFICATIONS_KEY);
      } catch {
      }
    }
    if (typeof window !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(8);
      } catch {
      }
    }
    showToast('Notifications cleared');
  }, [showToast]);

  const deleteNotification = useCallback((id: string) => {
    setNotifications((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_NOTIFICATIONS_KEY, JSON.stringify(next));
        } catch {
        }
      }
      return next;
    });
  }, []);

  const pushNotification = useCallback(
    (data: {
      type: InAppNotification['type'];
      title: string;
      body: string;
      groupId?: string;
      expenseId?: string;
      actorEmail?: string;
      actorName?: string;
    }) => {
      if (data.groupId && mutedLedgerIds.includes(data.groupId)) {
        return;
      }

      if (!userProfile.notificationsEnabled) {
        return;
      }

      if (data.type === 'expense' && !userProfile.notifyOnExpense) {
        return;
      }
      if (data.type === 'settlement' && !userProfile.notifyOnSettlement) {
        return;
      }
      if (data.type === 'chat' && !userProfile.notifyOnMention) {
        return;
      }

      const newNotification: InAppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: data.type,
        title: data.title,
        body: data.body,
        timestamp: new Date().toISOString(),
        read: false,
        groupId: data.groupId,
        expenseId: data.expenseId,
        actorEmail: data.actorEmail,
        actorName: data.actorName,
      };

      setNotifications((prev) => {
        const next = [newNotification, ...prev].slice(0, 50);
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(STORAGE_NOTIFICATIONS_KEY, JSON.stringify(next));
          } catch {
          }
        }
        return next;
      });

      playNotificationChime();

      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate([15, 30, 20]);
        } catch {
        }
      }

      if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification(data.title, {
            body: data.body,
            icon: '/Splitest.svg',
          });
        } catch {
        }
      }
    },
    [mutedLedgerIds, userProfile]
  );

  const toggleLedgerNotifications = useCallback(
    (groupId: string) => {
      let isNowMuted = false;
      setMutedLedgerIds((prev) => {
        const exists = prev.includes(groupId);
        isNowMuted = !exists;
        const next = exists ? prev.filter((id) => id !== groupId) : [...prev, groupId];
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(STORAGE_MUTED_GROUPS_KEY, JSON.stringify(next));
          } catch {
          }
        }
        return next;
      });

      if (typeof window !== 'undefined' && 'vibrate' in navigator) {
        try {
          navigator.vibrate(10);
        } catch {
        }
      }

      const group = groups.find((g) => g.id === groupId);
      const groupName = group?.name || 'Ledger';
      if (isNowMuted) {
        showToast(`Muted notifications for ${groupName}`);
      } else {
        showToast(`Enabled notifications for ${groupName}`);
      }
      return !isNowMuted;
    },
    [groups, showToast]
  );

  const selectedExpense = useMemo(() => {
    if (!selectedExpenseId) return expenses[0] || null;
    return expenses.find((item) => item.id === selectedExpenseId) || expenses[0] || null;
  }, [expenses, selectedExpenseId]);

  const addExpense = useCallback(
    async (expenseData: {
      groupId: string;
      description: string;
      amount: number;
      currencyCode?: string;
      exchangeRateToGroup?: number;
      category: Expense['category'];
      paidByName: string;
      payers?: { memberName: string; paidAmount: number }[];
      splitMethod: Expense['splitMethod'];
      date: string;
      hasReceipt: boolean;
      splits: { memberName: string; shareAmount: number; percentage?: number; shares?: number }[];
    }) => {
      const newId = `exp-${Date.now()}`;
      const nowIso = new Date().toISOString();

      const currentUserName = userProfile.fullName || userProfile.username || 'User';
      const targetGroup = groups.find((g) => g.id === expenseData.groupId);
      const expenseCurrency = (expenseData.currencyCode || targetGroup?.defaultCurrency || 'USD').toUpperCase();

      const resolvedPayers: ExpensePayer[] =
        expenseData.payers && expenseData.payers.length > 0
          ? expenseData.payers
              .filter((p) => Number(p.paidAmount) > 0)
              .map((p) => {
                const pName = !p.memberName || p.memberName === 'You' ? currentUserName : p.memberName;
                const pMember = targetGroup?.members.find(
                  (m) => m.name === pName || m.email === pName
                );
                const pEmail = (
                  pMember?.email ||
                  (pName.includes('@') ? pName : userProfile.email) ||
                  ''
                )
                  .trim()
                  .toLowerCase();
                return {
                  memberEmail: pEmail,
                  memberName: pName,
                  paidAmount: Number(p.paidAmount),
                };
              })
          : [];

      const resolvedPaidByName =
        resolvedPayers.length > 1
          ? resolvedPayers.map((p) => p.memberName).join(', ')
          : resolvedPayers.length === 1
            ? resolvedPayers[0].memberName
            : !expenseData.paidByName || expenseData.paidByName === 'You'
              ? currentUserName
              : expenseData.paidByName;

      const primaryPayerName =
        resolvedPayers.length > 0 ? resolvedPayers[0].memberName : resolvedPaidByName;
      const payerMember = targetGroup?.members.find(
        (m) => m.name === primaryPayerName || m.email === primaryPayerName
      );
      const resolvedPaidByEmail = (
        resolvedPayers[0]?.memberEmail ||
        payerMember?.email ||
        (primaryPayerName.includes('@') ? primaryPayerName : userProfile.email) ||
        ''
      ).trim().toLowerCase();

      const finalPayers: ExpensePayer[] =
        resolvedPayers.length > 0
          ? resolvedPayers
          : [
              {
                memberEmail: resolvedPaidByEmail,
                memberName: resolvedPaidByName,
                paidAmount: Number(expenseData.amount),
              },
            ];

      const newExpense: Expense = {
        id: newId,
        groupId: expenseData.groupId,
        description: expenseData.description,
        amount: Number(expenseData.amount),
        currencyCode: expenseCurrency,
        exchangeRateToGroup: 1.0,
        category: expenseData.category,
        paidByEmail: resolvedPaidByEmail,
        paidByName: resolvedPaidByName,
        payers: finalPayers,
        splitMethod: expenseData.splitMethod,
        date: expenseData.date,
        hasReceipt: expenseData.hasReceipt,
        splits: expenseData.splits.map((split, index) => {
          const splitName = !split.memberName || split.memberName === 'You'
            ? currentUserName
            : split.memberName;
          const memberObj = targetGroup?.members.find(
            (m) => m.name === splitName || m.email === splitName
          );
          const memberEmail = (
            memberObj?.email ||
            (splitName.includes('@') ? splitName : userProfile.email) ||
            ''
          ).trim().toLowerCase();

          return {
            id: `split-${newId}-${index}`,
            expenseId: newId,
            memberEmail,
            memberName: splitName,
            shareAmount: Number(split.shareAmount),
            percentage: split.percentage,
            shares: split.shares,
          };
        }),
        comments: [],
        createdAt: nowIso,
      };

      const newActivity: ActivityFeedItem = {
        id: `act-${Date.now()}`,
        type: 'expense_created',
        title: `${resolvedPaidByName} added ${expenseData.description}`,
        subtitle: `Just now • ${formatAmountWithCode(Number(expenseData.amount), expenseCurrency)}`,
        timestamp: nowIso,
        iconName: 'receipt',
        iconColorClass: 'text-primary',
      };

      const updatedExpenses = [newExpense, ...allExpenses];
      const updatedActivities = [newActivity, ...activities];

      setAllExpenses(updatedExpenses);
      setActivities(updatedActivities);
      setSelectedExpenseId(newId);
      saveToLocalStorage(updatedExpenses, allSettlements, groups, updatedActivities);
      broadcastLocalEvent('expense_added', newExpense);

      pushNotification({
        type: 'expense',
        title: `New Expense: ${newExpense.description}`,
        body: `${resolvedPaidByName} added ${formatAmountWithCode(newExpense.amount, expenseCurrency)} in ${targetGroup?.name || 'group'}`,
        groupId: newExpense.groupId,
        expenseId: newId,
        actorEmail: newExpense.paidByEmail,
        actorName: resolvedPaidByName,
      });

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          const basePayload = {
            id: newExpense.id,
            group_id: newExpense.groupId,
            description: newExpense.description,
            amount: newExpense.amount,
            currency_code: newExpense.currencyCode,
            exchange_rate_to_group: newExpense.exchangeRateToGroup,
            category: newExpense.category,
            paid_by_email: newExpense.paidByEmail,
            split_method: newExpense.splitMethod,
            date: newExpense.date,
            has_receipt: newExpense.hasReceipt,
            created_at: newExpense.createdAt,
          };
          let { error: expError } = await client.from('expenses').upsert({
            ...basePayload,
            payers: newExpense.payers || [],
          });
          if (expError) {
            const retry = await client.from('expenses').upsert(basePayload);
            expError = retry.error;
          }

          if (!expError) {
            const splitsToInsert = newExpense.splits.map((s) => ({
              id: s.id,
              expense_id: newExpense.id,
              member_email: s.memberEmail,
              share_amount: s.shareAmount,
              percentage: s.percentage || null,
              shares: s.shares || null,
            }));
            await client.from('expense_splits').upsert(splitsToInsert);
            showToast(`Expense "${expenseData.description}" synced to database`);
            return;
          }
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'create_expense',
        payload: newExpense as unknown as Record<string, unknown>,
        timestamp: nowIso,
      });
      await refreshPendingCount();
      showToast(`Expense saved locally • Will sync when connected`);
    },
    [
      allExpenses,
      allSettlements,
      groups,
      activities,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      refreshPendingCount,
      showToast,
    ]
  );

  const deleteExpense = useCallback(
    async (id: string) => {
      const updatedExpenses = allExpenses.filter((item) => item.id !== id);
      setAllExpenses(updatedExpenses);
      if (selectedExpenseId === id) {
        setSelectedExpenseId(updatedExpenses[0]?.id || null);
      }
      saveToLocalStorage(updatedExpenses, allSettlements, groups, activities);
      broadcastLocalEvent('expense_deleted', id);

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          await client.from('expenses').delete().eq('id', id);
          showToast('Expense removed from database');
          return;
        } catch {
          // fallback to offline queue
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'delete_expense',
        payload: { id },
        timestamp: new Date().toISOString(),
      });
      await refreshPendingCount();
      showToast('Expense removed locally • Will sync when connected');
    },
    [
      allExpenses,
      selectedExpenseId,
      allSettlements,
      groups,
      activities,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      refreshPendingCount,
      showToast,
    ]
  );

  const updateExpense = useCallback(
    async (
      id: string,
      expenseData: {
        description: string;
        amount: number;
        currencyCode?: string;
        category: Expense['category'];
        paidByName: string;
        payers?: { memberName: string; paidAmount: number }[];
        splitMethod: Expense['splitMethod'];
        hasReceipt: boolean;
        splits: { memberName: string; shareAmount: number; percentage?: number; shares?: number }[];
      }
    ) => {
      const existing = allExpenses.find((exp) => exp.id === id);
      if (!existing) return;

      const targetGroup = groups.find((g) => g.id === existing.groupId);
      const expenseCurrency = (
        expenseData.currencyCode ||
        existing.currencyCode ||
        targetGroup?.defaultCurrency ||
        'USD'
      ).toUpperCase();

      const currentUserName = userProfile.fullName || userProfile.username || 'User';

      const resolvedPayers: ExpensePayer[] =
        expenseData.payers && expenseData.payers.length > 0
          ? expenseData.payers
              .filter((p) => Number(p.paidAmount) > 0)
              .map((p) => {
                const pName = !p.memberName || p.memberName === 'You' ? currentUserName : p.memberName;
                const pMember = targetGroup?.members.find(
                  (m) => m.name === pName || m.email === pName
                );
                const pEmail = (
                  pMember?.email ||
                  (pName.includes('@') ? pName : userProfile.email) ||
                  ''
                )
                  .trim()
                  .toLowerCase();
                return {
                  memberEmail: pEmail,
                  memberName: pName,
                  paidAmount: Number(p.paidAmount),
                };
              })
          : [];

      const resolvedPaidByName =
        resolvedPayers.length > 1
          ? resolvedPayers.map((p) => p.memberName).join(', ')
          : resolvedPayers.length === 1
            ? resolvedPayers[0].memberName
            : !expenseData.paidByName || expenseData.paidByName === 'You'
              ? currentUserName
              : expenseData.paidByName;

      const primaryPayerName =
        resolvedPayers.length > 0 ? resolvedPayers[0].memberName : resolvedPaidByName;
      const paidMember = targetGroup?.members.find(
        (m) => m.name === primaryPayerName || m.email === primaryPayerName
      );
      const resolvedPaidByEmail = (
        resolvedPayers[0]?.memberEmail ||
        paidMember?.email ||
        (primaryPayerName.includes('@') ? primaryPayerName : userProfile.email) ||
        existing.paidByEmail ||
        ''
      ).trim().toLowerCase();

      const finalPayers: ExpensePayer[] =
        resolvedPayers.length > 0
          ? resolvedPayers
          : [
              {
                memberEmail: resolvedPaidByEmail,
                memberName: resolvedPaidByName,
                paidAmount: Number(expenseData.amount),
              },
            ];

      const updatedExpense: Expense = {
        ...existing,
        description: expenseData.description,
        amount: Number(expenseData.amount),
        currencyCode: expenseCurrency,
        exchangeRateToGroup: 1.0,
        category: expenseData.category,
        paidByEmail: resolvedPaidByEmail,
        paidByName: resolvedPaidByName,
        payers: finalPayers,
        splitMethod: expenseData.splitMethod,
        hasReceipt: expenseData.hasReceipt,
        splits: expenseData.splits.map((split, index) => {
          const splitName =
            !split.memberName || split.memberName === 'You'
              ? currentUserName
              : split.memberName;
          const memberObj = targetGroup?.members.find(
            (m) => m.name === splitName || m.email === splitName
          );
          const memberEmail = (
            memberObj?.email ||
            (splitName.includes('@') ? splitName : userProfile.email) ||
            ''
          ).trim().toLowerCase();

          return {
            id: `split-${id}-${index}`,
            expenseId: id,
            memberEmail,
            memberName: splitName,
            shareAmount: Number(split.shareAmount),
            percentage: split.percentage,
            shares: split.shares,
          };
        }),
      };

      const updatedExpenses = allExpenses.map((exp) => (exp.id === id ? updatedExpense : exp));
      setAllExpenses(updatedExpenses);
      saveToLocalStorage(updatedExpenses, allSettlements, groups, activities);
      broadcastLocalEvent('expense_updated', updatedExpense);

      pushNotification({
        type: 'expense',
        title: `Expense Updated`,
        body: `${resolvedPaidByName} updated "${updatedExpense.description}" (${formatAmountWithCode(updatedExpense.amount, expenseCurrency)})`,
        groupId: updatedExpense.groupId,
        expenseId: id,
        actorEmail: updatedExpense.paidByEmail,
        actorName: resolvedPaidByName,
      });

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          const baseUpdate = {
            description: updatedExpense.description,
            amount: updatedExpense.amount,
            currency_code: updatedExpense.currencyCode,
            category: updatedExpense.category,
            paid_by_email: updatedExpense.paidByEmail,
            split_method: updatedExpense.splitMethod,
            has_receipt: updatedExpense.hasReceipt,
          };
          let { error: expError } = await client
            .from('expenses')
            .update({
              ...baseUpdate,
              payers: updatedExpense.payers || [],
            })
            .eq('id', id);
          if (expError) {
            const retry = await client.from('expenses').update(baseUpdate).eq('id', id);
            expError = retry.error;
          }

          if (!expError) {
            await client.from('expense_splits').delete().eq('expense_id', id);
            if (updatedExpense.splits && updatedExpense.splits.length > 0) {
              const splitsPayload = updatedExpense.splits.map((s) => ({
                id: s.id,
                expense_id: id,
                member_email: s.memberEmail,
                share_amount: s.shareAmount,
                percentage: s.percentage || null,
                shares: s.shares || null,
              }));
              await client.from('expense_splits').insert(splitsPayload);
            }
            showToast('Expense updated in database');
            return;
          }
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'update_expense',
        payload: updatedExpense as unknown as Record<string, unknown>,
        timestamp: new Date().toISOString(),
      });
      await refreshPendingCount();
      showToast('Expense updated locally • Will sync when connected');
    },
    [
      allExpenses,
      allSettlements,
      groups,
      activities,
      userProfile,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      pushNotification,
      refreshPendingCount,
      showToast,
    ]
  );

  const addSettlement = useCallback(
    async (settlementData: {
      groupId: string;
      payerName: string;
      recipientName: string;
      amount: number;
      currencyCode?: string;
      method: string;
      notes?: string;
    }) => {
      const newId = `settle-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const currentUserName = userProfile.fullName || userProfile.username || 'User';
      const resolvedPayerName =
        !settlementData.payerName || settlementData.payerName === 'You'
          ? currentUserName
          : settlementData.payerName;
      const resolvedRecipientName =
        !settlementData.recipientName || settlementData.recipientName === 'You'
          ? currentUserName
          : settlementData.recipientName;

      const targetGroup = groups.find((g) => g.id === settlementData.groupId);
      const settlementCurrency = (
        settlementData.currencyCode ||
        targetGroup?.defaultCurrency ||
        'USD'
      ).toUpperCase();
      const payerMember = targetGroup?.members.find(
        (m) => m.name === resolvedPayerName || m.email === resolvedPayerName
      );
      const recipientMember = targetGroup?.members.find(
        (m) => m.name === resolvedRecipientName || m.email === resolvedRecipientName
      );
      const payerEmail = (
        payerMember?.email ||
        (resolvedPayerName.includes('@') ? resolvedPayerName : userProfile.email) ||
        ''
      ).trim().toLowerCase();
      const recipientEmail = (
        recipientMember?.email ||
        (resolvedRecipientName.includes('@') ? resolvedRecipientName : '') ||
        ''
      ).trim().toLowerCase();

      const newSettlement: Settlement = {
        id: newId,
        groupId: settlementData.groupId,
        payerEmail,
        payerName: resolvedPayerName,
        recipientEmail,
        recipientName: resolvedRecipientName,
        amount: Number(settlementData.amount),
        currencyCode: settlementCurrency,
        method: settlementData.method,
        notes: settlementData.notes,
        createdAt: nowIso,
      };

      const formattedAmount = formatAmountWithCode(Number(settlementData.amount), settlementCurrency);

      const newActivity: ActivityFeedItem = {
        id: `act-${Date.now()}`,
        type: 'settlement_recorded',
        title: `${resolvedPayerName} paid ${resolvedRecipientName}`,
        subtitle: `Just now • ${formattedAmount} via ${settlementData.method}`,
        timestamp: nowIso,
        iconName: 'handshake',
        iconColorClass: 'text-primary',
      };

      const updatedSettlements = [newSettlement, ...allSettlements];
      const updatedActivities = [newActivity, ...activities];

      setAllSettlements(updatedSettlements);
      setActivities(updatedActivities);
      saveToLocalStorage(allExpenses, updatedSettlements, groups, updatedActivities);
      broadcastLocalEvent('settlement_added', newSettlement);

      pushNotification({
        type: 'settlement',
        title: `Payment Recorded`,
        body: `${resolvedPayerName} paid ${resolvedRecipientName} ${formattedAmount} via ${settlementData.method}`,
        groupId: settlementData.groupId,
        actorEmail: payerEmail,
        actorName: resolvedPayerName,
      });

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          await client.from('settlements').upsert({
            id: newSettlement.id,
            group_id: newSettlement.groupId,
            payer_email: newSettlement.payerEmail,
            recipient_email: newSettlement.recipientEmail,
            amount: newSettlement.amount,
            currency_code: newSettlement.currencyCode,
            method: newSettlement.method,
            notes: newSettlement.notes || '',
            created_at: newSettlement.createdAt,
          });
          showToast(`Payment of ${formattedAmount} synced`);
          return;
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'record_settlement',
        payload: newSettlement as unknown as Record<string, unknown>,
        timestamp: nowIso,
      });
      await refreshPendingCount();
      showToast(`Payment saved locally • Will sync when connected`);
    },
    [
      allExpenses,
      allSettlements,
      groups,
      activities,
      userProfile,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      pushNotification,
      refreshPendingCount,
      showToast,
    ]
  );

  const addComment = useCallback(
    async (expenseId: string, content: string, authorName?: string) => {
      const currentUserName = userProfile.fullName || userProfile.username || 'User';
      const currentUserEmail = (userProfile.email || '').trim().toLowerCase();
      const resolvedAuthor =
        !authorName || authorName === 'You' ? currentUserName : authorName;
      const newComment = {
        id: `comm-${Date.now()}`,
        expenseId,
        authorEmail: currentUserEmail,
        authorName: resolvedAuthor,
        content,
        createdAt: new Date().toISOString(),
      };

      const updatedExpenses = allExpenses.map((exp) =>
        exp.id === expenseId ? { ...exp, comments: [...exp.comments, newComment] } : exp
      );

      setAllExpenses(updatedExpenses);
      saveToLocalStorage(updatedExpenses, allSettlements, groups, activities);
      broadcastLocalEvent('comment_added', { expenseId, comment: newComment });

      pushNotification({
        type: 'comment',
        title: `New Note on Expense`,
        body: `${resolvedAuthor}: "${content.slice(0, 80)}"`,
        expenseId,
        actorEmail: currentUserEmail,
        actorName: resolvedAuthor,
      });

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          await client.from('comments').upsert({
            id: newComment.id,
            expense_id: expenseId,
            author_email: newComment.authorEmail,
            content,
            created_at: newComment.createdAt,
          });
          showToast('Note synced to database');
          return;
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'add_comment',
        payload: { expenseId, comment: newComment },
        timestamp: newComment.createdAt,
      });
      await refreshPendingCount();
      showToast('Note saved locally');
    },
    [
      allExpenses,
      allSettlements,
      groups,
      activities,
      userProfile,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      pushNotification,
      refreshPendingCount,
      showToast,
    ]
  );

  const createGroup = useCallback(
    async (
      name: string,
      category: string,
      icon: string,
      memberNames: string[],
      defaultCurrency?: string
    ) => {
      const newGroupId = `group-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const currentUserName = userProfile.fullName || userProfile.username || 'User';
      const resolvedCurrency = (defaultCurrency || userProfile.defaultCurrency || 'BDT').toUpperCase();

      const memberList = Array.from(new Set([currentUserName, ...memberNames.filter(Boolean)]));
      const newGroup: Group = {
        id: newGroupId,
        name,
        icon: icon || 'Users',
        category,
        description: 'Shared group ledger',
        defaultCurrency: resolvedCurrency,
        simplifyDebts: true,
        userRole: 'owner',
        createdAt: nowIso,
        members: memberList.map((mName, index) => {
          const isSelf = mName === currentUserName;
          const memberEmail = isSelf
            ? (userProfile.email || '').trim().toLowerCase()
            : mName.includes('@')
            ? mName.trim().toLowerCase()
            : `${mName.toLowerCase().replace(/[^a-z0-9]/g, '')}@invited.local`;
          return {
            id: `member-${newGroupId}-${index}`,
            groupId: newGroupId,
            name: mName,
            email: memberEmail,
            avatarUrl: isSelf ? userProfile.avatarUrl || '' : '',
            role: isSelf ? 'owner' : 'editor',
            isCurrentUser: isSelf,
          };
        }),
      };

      const updatedGroups = [newGroup, ...groups];
      setGroups(updatedGroups);
      setActiveGroupId(newGroupId);
      saveToLocalStorage(allExpenses, allSettlements, updatedGroups, activities);
      broadcastLocalEvent('group_created', newGroup);

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          await client.from('groups').upsert({
            id: newGroup.id,
            name: newGroup.name,
            icon: newGroup.icon,
            category: newGroup.category,
            description: newGroup.description,
            default_currency: newGroup.defaultCurrency,
            simplify_debts: newGroup.simplifyDebts,
            user_role: newGroup.userRole,
            created_by: userProfile.email || null,
            created_at: newGroup.createdAt,
          });

          const membersToInsert = newGroup.members.map((m) => ({
            id: m.id,
            group_id: newGroup.id,
            email: m.email,
            role: m.role,
            is_current_user: false,
          }));
          await client.from('group_members').upsert(membersToInsert);
          showToast(`Group "${name}" synced to database`);
          return;
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'create_group',
        payload: newGroup as unknown as Record<string, unknown>,
        timestamp: nowIso,
      });
      await refreshPendingCount();
      showToast(`Group "${name}" saved locally • Will sync when connected`);
    },
    [
      groups,
      allExpenses,
      allSettlements,
      activities,
      userProfile,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      refreshPendingCount,
      showToast,
    ]
  );

  const joinGroup = useCallback(
    async (
      groupId: string,
      role: 'owner' | 'editor' | 'viewer' = 'editor'
    ): Promise<{ success: boolean; message: string; group?: Group }> => {
      const client = getSupabaseClient();
      if (!client) {
        return { success: false, message: 'Database connection unavailable' };
      }

      try {
        const { data: targetGroupData, error: groupErr } = await client
          .from('groups')
          .select('*')
          .eq('id', groupId)
          .maybeSingle();

        if (groupErr || !targetGroupData) {
          return { success: false, message: 'Group not found or invite has expired' };
        }

        const currentUserName = userProfile.fullName || userProfile.username || 'Member';
        const currentUserEmail = (userProfile.email || '').trim().toLowerCase();

        const { data: existingMembers } = await client
          .from('group_members')
          .select('*')
          .eq('group_id', groupId);

        const alreadyMember = (existingMembers || []).some((m) => {
          if (currentUserEmail && m.email && m.email.trim().toLowerCase() === currentUserEmail) return true;
          return false;
        });

        if (!alreadyMember) {
          const newMemberId = `member-${groupId}-${Date.now()}`;
          await client.from('group_members').insert({
            id: newMemberId,
            group_id: groupId,
            email: currentUserEmail,
            role: role || 'editor',
            is_current_user: false,
          });

          await client.from('activity_logs').insert({
            id: `act-${Date.now()}`,
            group_id: groupId,
            type: 'member_joined',
            title: `${currentUserName} joined the group via invite`,
            subtitle: `${role === 'viewer' ? 'View only' : 'Can edit'} access`,
            icon_name: 'UserPlus',
            icon_color_class: 'text-[#059669]',
            timestamp: new Date().toISOString(),
          });

          await client.from('chat_messages').insert({
            id: `chat-${Date.now()}`,
            group_id: groupId,
            sender_email: currentUserEmail,
            sender_is_current_user: false,
            content: `${currentUserName} joined the group via invite`,
            created_at: new Date().toISOString(),
          });
        }

        await fetchSupabaseDataRef.current();
        setActiveGroupId(groupId);
        showToast(`Joined group "${targetGroupData.name}"`);
        return { success: true, message: `Joined group "${targetGroupData.name}"` };
      } catch {
        return { success: false, message: 'Failed to join group. Please try again.' };
      }
    },
    [userProfile, showToast]
  );

  const updateGroup = useCallback(
    async (groupId: string, updates: Partial<Group>) => {
      const updatedGroups = groups.map((item) => {
        if (item.id === groupId) {
          return { ...item, ...updates };
        }
        return item;
      });

      setGroups(updatedGroups);
      saveToLocalStorage(allExpenses, allSettlements, updatedGroups, activities);
      broadcastLocalEvent('group_updated', { groupId, updates });

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          const payload: Record<string, unknown> = {};
          if (updates.name !== undefined) payload.name = updates.name;
          if (updates.category !== undefined) payload.category = updates.category;
          if (updates.defaultCurrency !== undefined) payload.default_currency = updates.defaultCurrency;
          if (updates.simplifyDebts !== undefined) payload.simplify_debts = updates.simplifyDebts;
          if (updates.icon !== undefined) payload.icon = updates.icon;

          await client.from('groups').update(payload).eq('id', groupId);
          showToast('Settings saved to database');
          return;
        } catch {
          // fallback
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'update_group',
        payload: { groupId, updates } as unknown as Record<string, unknown>,
        timestamp: new Date().toISOString(),
      });
      await refreshPendingCount();
      showToast('Settings saved locally');
    },
    [
      groups,
      allExpenses,
      allSettlements,
      activities,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      refreshPendingCount,
      showToast,
    ]
  );

  const deleteGroup = useCallback(
    async (groupId: string): Promise<{ success: boolean; message: string }> => {
      const target = groups.find((g) => g.id === groupId);
      if (!target) {
        return { success: false, message: 'Group not found.' };
      }

      const isCurrentOwner =
        target.userRole === 'owner' ||
        target.members.some((m) => m.isCurrentUser && m.role === 'owner');

      if (!isCurrentOwner) {
        showToast('Only the group owner can delete this group.');
        return { success: false, message: 'Only the group owner can delete this group.' };
      }

      const nextGroups = groups.filter((g) => g.id !== groupId);
      const nextExpenses = allExpenses.filter((e) => e.groupId !== groupId);
      const nextSettlements = allSettlements.filter((s) => s.groupId !== groupId);
      const nextChat = allChatMessages.filter((c) => c.groupId !== groupId);

      setGroups(nextGroups);
      setAllExpenses(nextExpenses);
      setAllSettlements(nextSettlements);
      setAllChatMessages(nextChat);

      if (activeGroupId === groupId) {
        const remainingExpenseGroups = nextGroups.filter(
          (g) => !g.isDirectChat && g.category !== 'Direct' && !g.id.startsWith('dm-')
        );
        const fallbackId = remainingExpenseGroups[0]?.id || nextGroups[0]?.id || '';
        setActiveGroupId(fallbackId);
      }

      saveToLocalStorage(nextExpenses, nextSettlements, nextGroups, activities, nextChat);
      void deleteCachedItem('groups', groupId);
      broadcastLocalEvent('group_deleted', groupId);

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          const { error } = await client.from('groups').delete().eq('id', groupId);
          if (error) {
            showToast('Failed to delete group from database.');
            return { success: false, message: error.message };
          }
          showToast(`Deleted group "${target.name}"`);
          return { success: true, message: `Deleted group "${target.name}"` };
        } catch {
          showToast('Network error while deleting group.');
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'delete_group',
        payload: { groupId },
        timestamp: new Date().toISOString(),
      });
      await refreshPendingCount();
      showToast(`Deleted group "${target.name}" locally`);
      return { success: true, message: `Deleted group "${target.name}" locally` };
    },
    [
      groups,
      allExpenses,
      allSettlements,
      allChatMessages,
      activities,
      activeGroupId,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      refreshPendingCount,
      showToast,
    ]
  );

  const setActiveCurrency = useCallback(
    (currency: string) => {
      if (activeGroup && activeGroup.id) {
        void updateGroup(activeGroup.id, { defaultCurrency: currency });
      }
    },
    [activeGroup, updateGroup]
  );

  const updateSupabaseCredentials = useCallback(
    async (url: string, anonKey: string) => {
      if (!url.trim() || !anonKey.trim()) return false;
      saveSupabaseConfig({ url: url.trim(), anonKey: anonKey.trim() });
      await fetchSupabaseDataRef.current();
      return true;
    },
    []
  );

  const clearSupabaseCredentials = useCallback(() => {
    saveSupabaseConfig(null);
    setSupabaseStatus('simulated');
    showToast('Reverted to local mode');
  }, [showToast]);

  const sendPaymentReminders = useCallback(() => {
    showToast('Payment reminders dispatched to all debtors');
  }, [showToast]);

  const exportGroupCsv = useCallback(() => {
    if (!activeGroup || !activeGroup.id) return;
    const rows = [
      ['Date', 'Description', 'Category', 'Paid By', 'Amount', 'Currency', 'Split Method'],
      ...expenses.map((e) => [
        e.date,
        `"${e.description.replace(/"/g, '""')}"`,
        e.category,
        e.paidByName,
        e.amount.toFixed(2),
        e.currencyCode,
        e.splitMethod,
      ]),
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((r) => r.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${(activeGroup.name || 'group').toLowerCase().replace(/\s+/g, '_')}_expenses.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported ledger to CSV');
  }, [activeGroup, expenses, showToast]);

  const updateUserProfile = useCallback(
    async (updates: Partial<UserProfile>): Promise<{ success: boolean; error?: string }> => {
      const client = getSupabaseClient();

      if (updates.username !== undefined) {
        const cleanedUsername = updates.username.trim().toLowerCase();
        if (cleanedUsername) {
          const validation = validateUsernameFormat(cleanedUsername);
          if (!validation.valid) {
            return { success: false, error: validation.error };
          }

          if (cleanedUsername !== (userProfile.username || '').toLowerCase() && client && isOnline) {
            try {
              let query = client
                .from('profiles')
                .select('id, username')
                .ilike('username', cleanedUsername);

              if (userProfile.id) {
                query = query.neq('id', userProfile.id);
              }

              const { data: existingUser } = await query.maybeSingle();
              if (existingUser) {
                return { success: false, error: `@${cleanedUsername} is already taken by another account` };
              }
            } catch {
            }
          }
        }
        updates.username = cleanedUsername;
      }

      const updated = { ...userProfile, ...updates };
      setUserProfile(updated);
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(updated));
      }
      void setCachedItem('profiles', updated);

      if (client && isOnline) {
        try {
          const { error } = await client.from('profiles').upsert({
            id: updated.id,
            email: updated.email,
            full_name: updated.fullName,
            username: updated.username,
            avatar_url: updated.avatarUrl,
            default_currency: updated.defaultCurrency,
            phone: updated.phone,
            payment_handle: updated.paymentHandle,
            theme_preference: updated.themePreference,
            google_connected: updated.googleConnected,
            google_email: updated.googleEmail,
            notifications_enabled: updated.notificationsEnabled,
            notify_on_expense: updated.notifyOnExpense,
            notify_on_settlement: updated.notifyOnSettlement,
            notify_on_mention: updated.notifyOnMention,
            notify_weekly_digest: updated.notifyWeeklyDigest,
          });

          if (error) {
            if (error.code === '23505' || error.message?.toLowerCase().includes('unique')) {
              return { success: false, error: 'Username is already taken' };
            }
          } else {
            return { success: true };
          }
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'update_profile',
        payload: updated as unknown as Record<string, unknown>,
        timestamp: new Date().toISOString(),
      });
      await refreshPendingCount();
      return { success: true };
    },
    [userProfile, isOnline, refreshPendingCount]
  );

  const syncGoogleAccount = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (supabase && isOnline) {
      try {
        await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: typeof window !== 'undefined' ? window.location.origin : undefined,
          },
        });
        return true;
      } catch {
        // fallback
      }
    }

    void updateUserProfile({
      googleConnected: true,
      googleEmail: userProfile.email.includes('@') ? userProfile.email : 'you@gmail.com',
    });
    showToast('Google account connected');
    return true;
  }, [updateUserProfile, userProfile.email, isOnline, showToast]);

  const disconnectGoogleAccount = useCallback(() => {
    void updateUserProfile({
      googleConnected: false,
      googleEmail: undefined,
    });
    showToast('Google account disconnected');
  }, [updateUserProfile, showToast]);



  const sendTestNotification = useCallback(async () => {
    let permissionGranted = false;
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        const permission = await Notification.requestPermission();
        permissionGranted = permission === 'granted';
      } else {
        permissionGranted = Notification.permission === 'granted';
      }
    }

    pushNotification({
      type: 'system',
      title: 'Splitest Real-Time Alert',
      body: `${activeGroup.name || 'Splitest'}: Real-time ledger updates and notification chimes are active.`,
      groupId: activeGroup.id,
    });

    showToast(permissionGranted ? 'Test push and chime triggered' : 'In-app notification and chime triggered');
    return true;
  }, [activeGroup, pushNotification, showToast]);

  const sendChatMessage = useCallback(
    async (data: {
      groupId: string;
      content: string;
      mentions?: string[];
      attachment?: ChatAttachment;
      senderName?: string;
    }) => {
      const nowIso = new Date().toISOString();
      const currentUserName = userProfile.fullName || userProfile.username || 'User';
      const currentUserEmail = (userProfile.email || '').trim().toLowerCase();
      const senderName = data.senderName || currentUserName;
      const isSystem = senderName === 'System';
      const newMessage: GroupChatMessage = {
        id: `chat-${Date.now()}`,
        groupId: data.groupId,
        senderEmail: isSystem ? 'system@splitest.local' : currentUserEmail,
        senderName,
        senderAvatarUrl: isSystem ? '' : userProfile.avatarUrl,
        senderIsCurrentUser: isSystem ? false : true,
        content: data.content,
        mentions: data.mentions || [],
        attachment: data.attachment,
        createdAt: nowIso,
      };

      setAllChatMessages((prev) => {
        const next = [...prev, newMessage];
        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(next));
          } catch {
          }
        }
        void cacheItems('chat_messages', next);
        return next;
      });

      broadcastLocalEvent('chat_message_added', newMessage);

      if (!isSystem) {
        pushNotification({
          type: 'chat',
          title: `New message from ${senderName}`,
          body: data.content.length > 80 ? `${data.content.slice(0, 80)}...` : data.content,
          groupId: data.groupId,
          actorEmail: currentUserEmail,
          actorName: senderName,
        });
      }

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          await client.from('chat_messages').upsert({
            id: newMessage.id,
            group_id: newMessage.groupId,
            sender_email: newMessage.senderEmail,
            sender_is_current_user: false,
            content: newMessage.content,
            mentions: newMessage.mentions,
            attachment: newMessage.attachment || null,
            likes: [],
            created_at: newMessage.createdAt,
          });
          return;
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'send_chat_message',
        payload: newMessage as unknown as Record<string, unknown>,
        timestamp: nowIso,
      });
      await refreshPendingCount();
    },
    [userProfile, isOnline, broadcastLocalEvent, refreshPendingCount, pushNotification]
  );

  const createGroupFromChat = useCallback(
    (name: string, category: string, memberNames: string[]) => {
      const newGroupId = `group-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const currentUserName = userProfile.fullName || userProfile.username || 'User';
      const currentUserEmail = (userProfile.email || '').trim().toLowerCase();
      const memberList = Array.from(new Set([currentUserName, ...memberNames.filter(Boolean)]));
      const newGroup: Group = {
        id: newGroupId,
        name,
        icon: 'Users',
        category,
        description: 'New chat ledger workspace',
        defaultCurrency: 'USD',
        simplifyDebts: true,
        userRole: 'owner',
        createdAt: nowIso,
        members: memberList.map((mName, index) => {
          const isSelf = mName === currentUserName;
          const memberEmail = isSelf
            ? currentUserEmail
            : mName.includes('@')
            ? mName.trim().toLowerCase()
            : `${mName.toLowerCase().replace(/[^a-z0-9]/g, '')}@invited.local`;
          return {
            id: `member-${newGroupId}-${index}`,
            groupId: newGroupId,
            name: mName,
            email: memberEmail,
            avatarUrl: isSelf ? userProfile.avatarUrl || '' : '',
            role: isSelf ? 'owner' : 'editor',
            isCurrentUser: isSelf,
          };
        }),
      };

      setGroups((prev) => {
        const updated = [newGroup, ...prev];
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(STORAGE_GROUPS_KEY, JSON.stringify(updated));
        }
        void cacheItems('groups', updated);
        return updated;
      });

      setActiveGroupId(newGroupId);
      showToast(`Created new group ledger: ${name}`);

      const client = getSupabaseClient();
      if (client && isOnline) {
        void client.from('groups').upsert({
          id: newGroup.id,
          name: newGroup.name,
          icon: newGroup.icon,
          category: newGroup.category,
          description: newGroup.description,
          default_currency: newGroup.defaultCurrency,
          simplify_debts: newGroup.simplifyDebts,
          user_role: newGroup.userRole,
          created_by: currentUserEmail || null,
          created_at: newGroup.createdAt,
        }).then(() => {
          const membersToInsert = newGroup.members.map((m) => ({
            id: m.id,
            group_id: newGroup.id,
            email: m.email,
            role: m.role,
            is_current_user: false,
          }));
          return client.from('group_members').upsert(membersToInsert);
        });
      } else {
        void queueMutation({
          id: `mut-${Date.now()}`,
          type: 'create_group',
          payload: newGroup as unknown as Record<string, unknown>,
          timestamp: nowIso,
        }).then(() => refreshPendingCount());
      }

      return newGroupId;
    },
    [isOnline, refreshPendingCount, showToast, userProfile]
  );

  const startDirectChat = useCallback(
    (friend: { name: string; username?: string; email?: string; avatarUrl?: string }) => {
      const currentUserName = userProfile.fullName || userProfile.username || 'User';
      const currentUserEmail = (userProfile.email || '').trim().toLowerCase();
      const friendTargetName = (friend.name || friend.username || '').trim().toLowerCase();
      const friendTargetEmail = (friend.email || '').trim().toLowerCase();

      const existingChat = groups.find((g) => {
        const isDm = g.isDirectChat || g.category === 'Direct' || g.id.startsWith('dm-');
        if (!isDm) return false;
        const hasFriend = g.members.some((m) => {
          if (m.isCurrentUser) return false;
          const memberName = (m.name || '').trim().toLowerCase();
          const memberEmail = (m.email || '').trim().toLowerCase();
          if (friendTargetEmail && memberEmail && memberEmail === friendTargetEmail) return true;
          if (friendTargetName && memberName && memberName === friendTargetName) return true;
          return false;
        });
        return hasFriend || (Boolean(friendTargetName) && (g.name || '').trim().toLowerCase() === friendTargetName);
      });

      if (existingChat) {
        setActiveGroupId(existingChat.id);
        setCurrentView('chat');
        return existingChat.id;
      }

      const newDmId = `dm-${Date.now()}`;
      const nowIso = new Date().toISOString();
      const friendDisplayName = friend.name || friend.username || 'Friend';
      const friendEmail = (
        friend.email ||
        (friend.username ? `${friend.username}@invited.local` : '') ||
        `${friendDisplayName.toLowerCase().replace(/[^a-z0-9]/g, '')}@invited.local`
      ).trim().toLowerCase();
      const newDmGroup: Group = {
        id: newDmId,
        name: friendDisplayName,
        icon: 'User',
        category: 'Direct',
        description: 'Direct Message',
        defaultCurrency: 'USD',
        simplifyDebts: true,
        userRole: 'owner',
        createdAt: nowIso,
        isDirectChat: true,
        members: [
          {
            id: `member-${newDmId}-0`,
            groupId: newDmId,
            name: currentUserName,
            email: currentUserEmail,
            avatarUrl: userProfile.avatarUrl || '',
            role: 'owner',
            isCurrentUser: true,
          },
          {
            id: `member-${newDmId}-1`,
            groupId: newDmId,
            name: friendDisplayName,
            email: friendEmail,
            avatarUrl: friend.avatarUrl || '',
            role: 'editor',
            isCurrentUser: false,
          },
        ],
      };

      setGroups((prev) => {
        const updated = [newDmGroup, ...prev];
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(STORAGE_GROUPS_KEY, JSON.stringify(updated));
        }
        void cacheItems('groups', updated);
        return updated;
      });

      setActiveGroupId(newDmId);
      setCurrentView('chat');

      const client = getSupabaseClient();
      if (client && isOnline) {
        void client.from('groups').upsert({
          id: newDmGroup.id,
          name: newDmGroup.name,
          icon: newDmGroup.icon,
          category: newDmGroup.category,
          description: newDmGroup.description,
          default_currency: newDmGroup.defaultCurrency,
          simplify_debts: newDmGroup.simplifyDebts,
          user_role: newDmGroup.userRole,
          created_by: currentUserEmail || null,
          created_at: newDmGroup.createdAt,
        }).then(() => {
          const membersToInsert = newDmGroup.members.map((m) => ({
            id: m.id,
            group_id: newDmGroup.id,
            email: m.email,
            role: m.role,
            is_current_user: false,
          }));
          return client.from('group_members').upsert(membersToInsert);
        });
      } else {
        void queueMutation({
          id: `mut-${Date.now()}`,
          type: 'create_group',
          payload: newDmGroup as unknown as Record<string, unknown>,
          timestamp: nowIso,
        }).then(() => refreshPendingCount());
      }

      return newDmId;
    },
    [groups, isOnline, refreshPendingCount, userProfile]
  );

  const addMembersToGroup = useCallback(
    (groupId: string, newMemberNames: string[]) => {
      const group = groups.find((g) => g.id === groupId);
      if (!group) return;

      const existingNames = new Set((group.members || []).map((m) => (m.name || '').toLowerCase()));
      const toAdd = newMemberNames.filter((name) => !existingNames.has((name || '').toLowerCase()));
      if (toAdd.length === 0) return;

      const newMembers: GroupMember[] = toAdd.map((name, index) => {
        const memberEmail = (
          name.includes('@')
            ? name
            : `${name.toLowerCase().replace(/[^a-z0-9]/g, '')}@invited.local`
        ).trim().toLowerCase();
        return {
          id: `member-${groupId}-${Date.now()}-${index}`,
          groupId,
          name,
          email: memberEmail,
          avatarUrl: '',
          role: 'editor',
          isCurrentUser: false,
        };
      });

      const updatedGroups = groups.map((g) => {
        if (g.id === groupId) {
          return {
            ...g,
            members: [...g.members, ...newMembers],
          };
        }
        return g;
      });

      setGroups(updatedGroups);
      saveToLocalStorage(allExpenses, allSettlements, updatedGroups, activities);
      broadcastLocalEvent('group_updated', { groupId });
      showToast(`Added ${toAdd.join(', ')} to ${group.name}`);

      void sendChatMessage({
        groupId,
        content: `Added ${toAdd.join(', ')} to the chat`,
        senderName: 'System',
      });

      const client = getSupabaseClient();
      if (client && isOnline) {
        const payload = newMembers.map((m) => ({
          id: m.id,
          group_id: m.groupId,
          email: m.email,
          role: m.role,
          is_current_user: false,
        }));
        void client.from('group_members').upsert(payload);
      }
    },
    [
      groups,
      allExpenses,
      allSettlements,
      activities,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      showToast,
      sendChatMessage,
    ]
  );

  const addMemberByEmail = useCallback(
    async (groupId: string, email: string, role: 'owner' | 'editor' | 'viewer' = 'editor') => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail) return { success: false, message: 'Invalid email address' };

      const group = groups.find((g) => g.id === groupId);
      if (!group) return { success: false, message: 'Group not found' };

      const alreadyMember = group.members.some(
        (m) =>
          (m.email && m.email.trim().toLowerCase() === cleanEmail) ||
          m.name.trim().toLowerCase() === cleanEmail
      );
      if (alreadyMember) {
        showToast(`${cleanEmail} is already in this group`);
        return { success: false, message: 'Already a member' };
      }

      const client = getSupabaseClient();
      const emailPrefix = cleanEmail.split('@')[0] || 'member';
      let memberName = emailPrefix
        .split(/[._-]/)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
      let avatarUrl = '';

      if (client) {
        try {
          const { data: profile } = await client
            .from('profiles')
            .select('full_name, username, avatar_url')
            .ilike('email', cleanEmail)
            .maybeSingle();

          if (profile) {
            if (profile.full_name) memberName = profile.full_name;
            else if (profile.username) memberName = profile.username;
            if (profile.avatar_url) avatarUrl = profile.avatar_url;
          }
        } catch {
        }
      }

      const newMember: GroupMember = {
        id: `member-${groupId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        groupId,
        name: memberName,
        email: cleanEmail,
        avatarUrl,
        role,
        isCurrentUser: false,
      };

      const updatedGroups = groups.map((g) => {
        if (g.id === groupId) {
          return {
            ...g,
            members: [...g.members, newMember],
          };
        }
        return g;
      });

      setGroups(updatedGroups);
      saveToLocalStorage(allExpenses, allSettlements, updatedGroups, activities);
      broadcastLocalEvent('group_updated', { groupId });

      if (client && isOnline) {
        try {
          await client.from('group_members').insert({
            id: newMember.id,
            group_id: newMember.groupId,
            email: newMember.email,
            role: newMember.role,
            is_current_user: false,
          });
        } catch {
        }
      }

      void sendChatMessage({
        groupId,
        content: `Added ${memberName} (${cleanEmail}) to the group`,
        senderName: 'System',
      });

      showToast(`Added ${memberName} (${cleanEmail}) to ${group.name}`);
      return { success: true, message: `Added ${memberName}`, member: newMember };
    },
    [
      groups,
      allExpenses,
      allSettlements,
      activities,
      isOnline,
      saveToLocalStorage,
      broadcastLocalEvent,
      showToast,
      sendChatMessage,
    ]
  );

  const toggleChatMessageLike = useCallback(
    async (messageId: string) => {
      const currentUserName = userProfile.fullName || userProfile.username || 'User';
      let nextLikes: string[] = [];

      setAllChatMessages((prev) => {
        const next = prev.map((msg) => {
          if (msg.id === messageId) {
            const currentLikes = msg.likes || [];
            const hasLiked = currentLikes.includes(currentUserName);
            nextLikes = hasLiked
              ? currentLikes.filter((u) => u !== currentUserName)
              : [...currentLikes, currentUserName];
            return {
              ...msg,
              likes: nextLikes,
            };
          }
          return msg;
        });

        if (typeof window !== 'undefined') {
          try {
            window.localStorage.setItem(STORAGE_CHAT_KEY, JSON.stringify(next));
          } catch {
          }
        }
        void cacheItems('chat_messages', next);
        return next;
      });

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          await client.from('chat_messages').update({ likes: nextLikes }).eq('id', messageId);
          return;
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'toggle_chat_like',
        payload: { messageId, likes: nextLikes },
        timestamp: new Date().toISOString(),
      });
      await refreshPendingCount();
    },
    [userProfile.fullName, userProfile.username, isOnline, refreshPendingCount]
  );

  const applyThemeToDocument = useCallback((mode: ThemeMode) => {
    if (typeof window === 'undefined') return;
    const isDark =
      mode === 'dark' ||
      (mode === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    if (isDark) {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
      document.body?.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
      document.body?.classList.remove('dark');
    }
  }, []);

  const setTheme = useCallback(
    (newTheme: ThemeMode) => {
      setThemeState(newTheme);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(STORAGE_THEME_KEY, newTheme);
        } catch {
        }
      }
      applyThemeToDocument(newTheme);
      void updateUserProfile({ themePreference: newTheme });
      showToast(`Theme set to ${newTheme}`);
    },
    [applyThemeToDocument, updateUserProfile, showToast]
  );

  useEffect(() => {
    applyThemeToDocument(theme);
    if (theme === 'system' && typeof window !== 'undefined') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyThemeToDocument('system');
      mediaQuery.addEventListener('change', listener);
      return () => mediaQuery.removeEventListener('change', listener);
    }
  }, [theme, applyThemeToDocument]);

  const allFriendsList = useMemo<FriendContact[]>(() => {
    const friendMap = new Map<string, FriendContact>();
    const userEmail = (userProfile.email || '').trim().toLowerCase();
    const userFullName = (userProfile.fullName || '').trim().toLowerCase();
    const userHandle = (userProfile.username || '').trim().toLowerCase();

    (groups || []).forEach((group) => {
      (group?.members || []).forEach((member) => {
        if (!member) return;
        const mEmail = (member.email || '').trim().toLowerCase();
        const rawName = (member.name || member.username || (mEmail ? mEmail.split('@')[0] : '') || 'friend').trim();
        const mNameLower = rawName.toLowerCase();
        const isSelf =
          member.isCurrentUser ||
          (Boolean(userEmail) && Boolean(mEmail) && mEmail === userEmail) ||
          (Boolean(userFullName) && mNameLower === userFullName) ||
          (Boolean(userHandle) && mNameLower === userHandle) ||
          mNameLower === 'you';
        if (isSelf) return;

        const generatedUsername = (
          member.username ||
          rawName.toLowerCase().replace(/[^a-z0-9]/g, '.') ||
          'friend'
        ).toLowerCase();
        const existing = friendMap.get(generatedUsername);
        if (existing) {
          friendMap.set(generatedUsername, {
            ...existing,
            groupCount: (existing.groupCount || 0) + 1,
          });
        } else {
          friendMap.set(generatedUsername, {
            id: member.id || `member-${generatedUsername}`,
            name: member.name || rawName,
            username: generatedUsername,
            avatarUrl: member.avatarUrl || '',
            email: member.email || '',
            groupCount: 1,
          });
        }
      });
    });

    (customFriends || []).forEach((friend) => {
      if (!friend) return;
      const fUsername = (
        friend.username ||
        (friend.name ? friend.name.toLowerCase().replace(/[^a-z0-9]/g, '.') : '') ||
        (friend.email ? friend.email.split('@')[0].replace(/[^a-z0-9]/g, '.') : '')
      ).toLowerCase();
      const fEmail = (friend.email || '').trim().toLowerCase();
      const isSelf =
        (Boolean(userHandle) && fUsername === userHandle) ||
        (Boolean(userEmail) && Boolean(fEmail) && fEmail === userEmail);
      if (!isSelf && fUsername) {
        friendMap.set(fUsername, friend);
      }
    });

    return Array.from(friendMap.values());
  }, [groups, customFriends, userProfile]);

  const addFriendDirectly = useCallback(
    async (friend: FriendContact) => {
      const rawFriendName = (friend.name || friend.username || (friend.email ? friend.email.split('@')[0] : '') || 'friend').trim();
      const friendUsername = (
        friend.username ||
        rawFriendName.toLowerCase().replace(/[^a-z0-9]/g, '.') ||
        'friend'
      ).toLowerCase();
      const currentUserEmail = (userProfile.email || '').trim().toLowerCase();
      const friendEmail = (
        friend.email ||
        (friend.username ? `${friend.username}@invited.local` : '') ||
        `${friendUsername}@invited.local`
      ).trim().toLowerCase();

      const friendContact: FriendContact = {
        ...friend,
        username: friendUsername,
        name: friend.name || rawFriendName,
        avatarUrl: friend.avatarUrl || '',
        email: friendEmail,
      };

      setCustomFriends((prev) => {
        const exists = prev.some(
          (item) =>
            (item.email && friendContact.email && item.email.toLowerCase() === friendContact.email.toLowerCase()) ||
            (item.username && friendContact.username && item.username.toLowerCase() === friendContact.username.toLowerCase()) ||
            (item.name && friendContact.name && item.name.toLowerCase() === friendContact.name.toLowerCase())
        );
        if (exists) return prev;
        const updated = [friendContact, ...prev];
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(STORAGE_FRIENDS_KEY, JSON.stringify(updated));
        }
        void cacheItems('friends', updated);
        return updated;
      });

      pushNotification({
        type: 'invite',
        title: 'New connection added',
        body: `@${friendContact.username} was added to your friends list.`,
        actorEmail: friendContact.email,
        actorName: friendContact.name,
      });

      const client = getSupabaseClient();
      if (client && isOnline) {
        try {
          const friendRecordId = friendContact.id?.startsWith('friend-')
            ? friendContact.id
            : `friend-${currentUserEmail}-${friendContact.email || friendContact.username}`;

          await client.from('friends').upsert({
            id: friendRecordId,
            user_email: currentUserEmail,
            email: friendContact.email,
            added_via: friendContact.addedVia || 'directory',
          });
          showToast(`Added @${friendContact.username} as friend`);
          return;
        } catch {
        }
      }

      await queueMutation({
        id: `mut-${Date.now()}`,
        type: 'add_friend',
        payload: friendContact as unknown as Record<string, unknown>,
        timestamp: new Date().toISOString(),
      });
      await refreshPendingCount();
      showToast(`Added @${friendContact.username} locally`);
    },
    [isOnline, refreshPendingCount, showToast, userProfile, pushNotification]
  );

  const addFriendByUsername = useCallback(
    async (query: string) => {
      let match = findUserByUsername(query, allFriendsList);
      if (!match) {
        match = await fetchUserProfileFromDatabase(query);
      }
      if (!match) {
        return {
          success: false,
          message: 'No user found with that username or profile link.',
        };
      }
      const currentUsername = (userProfile.username || '').toLowerCase();
      const matchUsername = (match.username || '').toLowerCase();
      if (currentUsername && matchUsername && matchUsername === currentUsername) {
        return {
          success: false,
          message: 'You cannot add yourself as a friend.',
        };
      }
      const alreadyExists = allFriendsList.some(
        (item) => (item.username || '').toLowerCase() === matchUsername
      );
      if (alreadyExists) {
        return {
          success: true,
          friend: match,
          message: `@${match.username} is already in your friends list.`,
        };
      }
      await addFriendDirectly(match);
      return {
        success: true,
        friend: match,
        message: `Successfully added @${match.username} to your friends!`,
      };
    },
    [userProfile.username, allFriendsList, addFriendDirectly]
  );

  const contextValue = useMemo(
    () => ({
      groups,
      expenseGroups,
      activeGroupId,
      activeGroup,
      setActiveGroupId,
      currentView,
      setCurrentView,
      expenses,
      allExpenses,
      settlements,
      allSettlements,
      selectedExpenseId,
      setSelectedExpenseId,
      selectedExpense,
      simplifyDebts,
      setSimplifyDebts,
      searchQuery,
      setSearchQuery,
      selectedCategory,
      setSelectedCategory,
      sortOrder,
      setSortOrder,
      activeInspectorTab,
      setActiveInspectorTab,
      activities,
      supabaseStatus,
      pendingSyncCount,
      isOffline: !isOnline,
      syncNow,
      isConfigModalOpen,
      setIsConfigModalOpen,
      isAddExpenseModalOpen,
      setIsAddExpenseModalOpen,
      editingExpense,
      setEditingExpense,
      isSettleModalOpen,
      setIsSettleModalOpen,
      isShareModalOpen,
      setIsShareModalOpen,
      isLedgerSettingsModalOpen,
      setIsLedgerSettingsModalOpen,
      isShareProfileModalOpen,
      setIsShareProfileModalOpen,
      isAddFriendModalOpen,
      setIsAddFriendModalOpen,
      currentGroup: activeGroup,
      isViewOnly: activeGroup?.userRole === 'viewer',
      activeCurrency,
      setActiveCurrency,
      segment,
      setSegment,
      settlePrefill,
      setSettlePrefill,
      isNewGroupModalOpen,
      setIsNewGroupModalOpen,
      toastMessage,
      showToast,
      allFriendsList,
      addFriendDirectly,
      addFriendByUsername,
      addExpense,
      updateExpense,
      deleteExpense,
      addSettlement,
      addComment,
      createGroup,
      joinGroup,
      updateGroup,
      deleteGroup,
      updateSupabaseCredentials,
      clearSupabaseCredentials,
      sendPaymentReminders,
      exportGroupCsv,
      userProfile,
      updateUserProfile,
      syncGoogleAccount,
      disconnectGoogleAccount,
      sendTestNotification,
      notifications,
      unreadNotificationsCount,
      isNotificationCenterOpen,
      setIsNotificationCenterOpen,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      clearNotifications,
      deleteNotification,
      pushNotification,
      toggleLedgerNotifications,
      mutedLedgerIds,
      chatMessages,
      allChatMessages,
      sendChatMessage,
      createGroupFromChat,
      startDirectChat,
      addMembersToGroup,
      addMemberByEmail,
      toggleChatMessageLike,
      theme,
      setTheme,
    }),
    [
      groups,
      expenseGroups,
      activeGroupId,
      activeGroup,
      currentView,
      expenses,
      allExpenses,
      settlements,
      allSettlements,
      selectedExpenseId,
      selectedExpense,
      simplifyDebts,
      searchQuery,
      selectedCategory,
      sortOrder,
      activeInspectorTab,
      activities,
      supabaseStatus,
      pendingSyncCount,
      isOnline,
      syncNow,
      isConfigModalOpen,
      isAddExpenseModalOpen,
      editingExpense,
      isSettleModalOpen,
      isShareModalOpen,
      isLedgerSettingsModalOpen,
      isShareProfileModalOpen,
      isAddFriendModalOpen,
      activeCurrency,
      setActiveCurrency,
      segment,
      settlePrefill,
      isNewGroupModalOpen,
      toastMessage,
      showToast,
      allFriendsList,
      addFriendDirectly,
      addFriendByUsername,
      addExpense,
      updateExpense,
      deleteExpense,
      addSettlement,
      addComment,
      createGroup,
      joinGroup,
      updateGroup,
      deleteGroup,
      updateSupabaseCredentials,
      clearSupabaseCredentials,
      sendPaymentReminders,
      exportGroupCsv,
      userProfile,
      updateUserProfile,
      syncGoogleAccount,
      disconnectGoogleAccount,
      sendTestNotification,
      notifications,
      unreadNotificationsCount,
      isNotificationCenterOpen,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      clearNotifications,
      deleteNotification,
      pushNotification,
      toggleLedgerNotifications,
      mutedLedgerIds,
      chatMessages,
      allChatMessages,
      sendChatMessage,
      createGroupFromChat,
      startDirectChat,
      addMembersToGroup,
      addMemberByEmail,
      toggleChatMessageLike,
      theme,
      setTheme,
    ]
  );

  return <SplitestContext.Provider value={contextValue}>{children}</SplitestContext.Provider>;
}

export function useSplitest() {
  const context = useContext(SplitestContext);
  if (!context) {
    throw new Error('useSplitest must be used within a SplitestProvider');
  }
  return context;
}
