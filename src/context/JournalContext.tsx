import type { JournalEntry, NewJournalEntry } from '@/types/journal';
import type { ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert } from 'react-native';
import Toast from '@/components/journal/Toast';
import {
  createDiaryEntry,
  deleteDiaryEntry,
  fetchDiaryEntries,
  updateDiaryEntry,
} from '~/api/supabase/queries/diary';

const TOAST_DURATION_MS = 3000;
// Longer when there's a button like Undo, so there's time to tap it. Deleted
// entries are only removed from Supabase once this runs out.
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
  // Sorted newest first
  entries: JournalEntry[];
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
  deleteEntry: (id: string) => Promise<void>;
  // Hides the entries and shows an Undo toast; they're only deleted in
  // Supabase when the toast runs out, so Undo never has to re-create them.
  deleteEntries: (ids: string[]) => void;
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
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  // Entries waiting to be deleted, hidden from screens
  const [hiddenIds, setHiddenIds] = useState<Set<string>>(new Set());
  // The batch that can still be undone
  const pendingDelete = useRef<{
    ids: string[];
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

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

  const deleteEntry = useCallback(async (id: string) => {
    await deleteDiaryEntry(id);
    setEntries(prev => prev.filter(entry => entry.id !== id));
  }, []);

  // If the app closes before this runs, the entries are simply never deleted
  const commitDelete = useCallback(async (ids: string[]) => {
    const results = await Promise.allSettled(ids.map(deleteDiaryEntry));
    const deleted = ids.filter((_, i) => results[i].status === 'fulfilled');
    setEntries(prev => prev.filter(entry => !deleted.includes(entry.id)));
    // Ones that failed show up again
    setHiddenIds(prev => without(prev, ids));
    if (deleted.length < ids.length) {
      Alert.alert(
        'Could not delete some entries',
        'Please check your connection and try again.',
      );
    }
  }, []);

  const deleteEntries = useCallback(
    (ids: string[]) => {
      // Only one batch can be undone at a time, so the previous one goes now
      if (pendingDelete.current) {
        clearTimeout(pendingDelete.current.timer);
        commitDelete(pendingDelete.current.ids);
      }
      const timer = setTimeout(() => {
        pendingDelete.current = null;
        commitDelete(ids);
      }, TOAST_WITH_ACTION_DURATION_MS);
      pendingDelete.current = { ids, timer };
      setHiddenIds(prev => new Set([...prev, ...ids]));
      showToast(
        ids.length === 1 ? 'Entry deleted' : `${ids.length} entries deleted`,
        {
          icon: 'trash',
          actionText: 'Undo',
          onAction: () => {
            clearTimeout(timer);
            pendingDelete.current = null;
            setHiddenIds(prev => without(prev, ids));
          },
        },
      );
    },
    [commitDelete, showToast],
  );

  const visibleEntries = useMemo(
    () => entries.filter(entry => !hiddenIds.has(entry.id)),
    [entries, hiddenIds],
  );

  const getEntry = useCallback(
    (id: string) => visibleEntries.find(entry => entry.id === id),
    [visibleEntries],
  );

  const value = useMemo(
    () => ({
      entries: visibleEntries,
      loading,
      error,
      refresh,
      addEntry,
      updateEntry,
      deleteEntry,
      deleteEntries,
      getEntry,
      showToast,
    }),
    [
      visibleEntries,
      loading,
      error,
      refresh,
      addEntry,
      updateEntry,
      deleteEntry,
      deleteEntries,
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
          // With no entries left there's no floating button to sit above
          raised={visibleEntries.length > 0}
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
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

function without(ids: Set<string>, toRemove: string[]) {
  const next = new Set(ids);
  toRemove.forEach(id => next.delete(id));
  return next;
}
