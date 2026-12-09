import type { JournalEntry, NewJournalEntry } from '@/types/journal';
import type { ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { usePathname, useRouter } from 'expo-router';
import Toast from '@/components/journal/Toast';
import { daysUntilErased } from '@/utils/journalDates';
import {
  createDiaryEntry,
  deleteDiaryEntries,
  fetchDiaryEntries,
  setDiaryEntriesDeletedAt,
  updateDiaryEntry,
} from '~/api/supabase/queries/diary';

const TOAST_DURATION_MS = 3000;
// Longer when there's a button like Undo, so there's time to tap it
const TOAST_WITH_ACTION_DURATION_MS = 8000;

export interface ToastOptions {
  icon?: 'check' | 'trash';
  // Text button on the right, like "Undo"
  actionText?: string;
  onAction?: () => void;
}

interface ToastState extends ToastOptions {
  message: string;
}

interface JournalContextValue {
  // Entries in the Diary, sorted newest first
  entries: JournalEntry[];
  // Entries in Recently Deleted, also sorted newest first
  deletedEntries: JournalEntry[];
  loading: boolean;
  // Set when loading entries fails; cleared by a successful refresh
  error: string | null;
  refresh: () => Promise<void>;
  // These throw if the Supabase request fails so screens can show an error
  addEntry: (entry: NewJournalEntry) => Promise<JournalEntry>;
  updateEntry: (
    id: string,
    updates: Partial<NewJournalEntry>,
  ) => Promise<JournalEntry>;
  // Moves the entries to Recently Deleted
  deleteEntries: (ids: string[]) => Promise<void>;
  // Moves the entries from Recently Deleted back to the Diary
  restoreEntries: (ids: string[]) => Promise<void>;
  // Erases the entries for good
  eraseEntries: (ids: string[]) => Promise<void>;
  getEntry: (id: string) => JournalEntry | undefined;
  // Shows a short message that stays visible across journal screens
  showToast: (message: string, options?: ToastOptions) => void;
}

interface JournalProviderProps {
  children: ReactNode;
}

const JournalContext = createContext<JournalContextValue | null>(null);

// Loads the signed-in user's Diary entries from Supabase and keeps them in
// state so screens can read them synchronously after the first load.
export function JournalProvider({ children }: JournalProviderProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(
      () => setToast(null),
      toast.actionText ? TOAST_WITH_ACTION_DURATION_MS : TOAST_DURATION_MS,
    );
    return () => clearTimeout(timer);
  }, [toast]);

  const showToast = useCallback(
    (message: string, options?: ToastOptions) =>
      setToast({ message, ...options }),
    [],
  );

  const loadEntries = useCallback(async () => {
    try {
      setEntries(await fetchDiaryEntries());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load entries.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEntries();
  }, [loadEntries]);

  const refresh = useCallback(async () => {
    setLoading(true);
    await loadEntries();
  }, [loadEntries]);

  const addEntry = useCallback(async (entry: NewJournalEntry) => {
    const created = await createDiaryEntry(entry);
    setEntries(prev => sortNewestFirst([created, ...prev]));
    return created;
  }, []);

  const updateEntry = useCallback(
    async (id: string, updates: Partial<NewJournalEntry>) => {
      const updated = await updateDiaryEntry(id, updates);
      // Re-sorts in case the entry's date changed
      setEntries(prev =>
        sortNewestFirst(prev.map(entry => (entry.id === id ? updated : entry))),
      );
      return updated;
    },
    [],
  );

  const setDeletedAt = useCallback(
    async (ids: string[], deletedAt: string | null) => {
      const updatedIds = await setDiaryEntriesDeletedAt(ids, deletedAt);
      setEntries(prev =>
        prev.map(entry =>
          updatedIds.includes(entry.id) ? { ...entry, deletedAt } : entry,
        ),
      );
      return updatedIds;
    },
    [],
  );

  const restoreEntries = useCallback(
    async (ids: string[]) => {
      const restoredIds = await setDeletedAt(ids, null);
      showToast(
        restoredIds.length === 1
          ? 'Entry restored to your diary'
          : `${restoredIds.length} entries restored to your diary`,
        {
          actionText: 'View',
          onAction: () =>
            restoredIds.length === 1
              ? router.push({
                  pathname: '/journal/[id]',
                  params: { id: restoredIds[0] },
                })
              : router.dismissTo('/journal'),
        },
      );
    },
    [setDeletedAt, showToast, router],
  );

  const deleteEntries = useCallback(
    async (ids: string[]) => {
      const deletedIds = await setDeletedAt(ids, new Date().toISOString());
      showToast(
        deletedIds.length === 1
          ? 'Entry deleted'
          : `${deletedIds.length} entries deleted`,
        {
          icon: 'trash',
          actionText: 'View',
          onAction: () => router.push('/journal/recently_deleted'),
        },
      );
    },
    [setDeletedAt, showToast, router],
  );

  const eraseEntries = useCallback(
    async (ids: string[]) => {
      const erasedIds = await deleteDiaryEntries(ids);
      setEntries(prev => prev.filter(entry => !erasedIds.includes(entry.id)));
      showToast(
        erasedIds.length === 1
          ? 'Entry permanently deleted'
          : `${erasedIds.length} entries permanently deleted`,
      );
    },
    [showToast],
  );

  const visibleEntries = useMemo(
    () => entries.filter(entry => !entry.deletedAt),
    [entries],
  );

  // Leaves out expired entries the daily erase job hasn't reached yet
  const deletedEntries = useMemo(
    () =>
      entries.filter(
        entry => entry.deletedAt && daysUntilErased(entry.deletedAt) > 0,
      ),
    [entries],
  );

  const getEntry = useCallback(
    (id: string) => visibleEntries.find(entry => entry.id === id),
    [visibleEntries],
  );

  const value = useMemo(
    () => ({
      entries: visibleEntries,
      deletedEntries,
      loading,
      error,
      refresh,
      addEntry,
      updateEntry,
      deleteEntries,
      restoreEntries,
      eraseEntries,
      getEntry,
      showToast,
    }),
    [
      visibleEntries,
      deletedEntries,
      loading,
      error,
      refresh,
      addEntry,
      updateEntry,
      deleteEntries,
      restoreEntries,
      eraseEntries,
      getEntry,
      showToast,
    ],
  );

  return (
    <JournalContext.Provider value={value}>
      {children}
      {toast ? (
        <Toast
          {...toast}
          // With no entries left there's no floating button to sit above,
          // and Recently Deleted has none
          raised={
            visibleEntries.length > 0 &&
            pathname !== '/journal/recently_deleted'
          }
          onAction={
            toast.onAction
              ? () => {
                  setToast(null);
                  toast.onAction?.();
                }
              : undefined
          }
        />
      ) : null}
    </JournalContext.Provider>
  );
}

export function useJournal() {
  const context = useContext(JournalContext);
  if (!context) {
    throw new Error('useJournal must be used within a JournalProvider');
  }
  return context;
}

function sortNewestFirst(entries: JournalEntry[]) {
  return [...entries].sort(
    (a, b) => new Date(b.entryDate).getTime() - new Date(a.entryDate).getTime(),
  );
}
