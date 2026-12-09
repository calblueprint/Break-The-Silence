import type { QuizAnswers } from '@/utils/resourceMatching';
import type { ReactNode } from 'react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import supabase from '~/api/supabase/client';

interface Stored {
  answers: QuizAnswers | null;
  answeredAt: string | null;
  /** Saved resource ids, newest first */
  savedIds: string[];
}

const empty: Stored = { answers: null, answeredAt: null, savedIds: [] };

interface MatchingContextValue extends Stored {
  loading: boolean;
  error: string | null;
  saveAnswers: (answers: QuizAnswers) => void;
  isSaved: (id: string) => boolean;
  toggleSaved: (id: string) => void;
}

const MatchingContext = createContext<MatchingContextValue | null>(null);

// Keeps writes in order, including after the provider unmounts.
let storageQueue: Promise<void> = Promise.resolve();

/**
 * Quiz answers and saved resources. They stay on this device, under a separate
 * key for each account.
 */
export function MatchingProvider({ children }: { children: ReactNode }) {
  const [key, setKey] = useState<string | null>(null);
  const [state, setState] = useState<{
    key: string;
    data: Stored;
    /** False if reading failed, so that stored data is never overwritten */
    persist: boolean;
    needsSave: boolean;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ready = key !== null && state?.key === key;

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setKey(session ? `resource-matching:v1:${session.user.id}` : null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!key) return;
    let active = true;
    setError(null);
    void storageQueue
      .then(() => AsyncStorage.getItem(key))
      .then(saved => {
        const data = { ...empty, ...(saved ? JSON.parse(saved) : {}) };
        if (active) setState({ key, data, persist: true, needsSave: false });
      })
      .catch(() => {
        if (!active) return;
        // The quiz still works; changes just aren't kept after leaving.
        setState({ key, data: empty, persist: false, needsSave: false });
        setError('Couldn’t load your saved resources.');
      });
    return () => {
      active = false;
    };
  }, [key]);

  useEffect(() => {
    if (!state?.needsSave || state.key !== key) return;
    let active = true;
    storageQueue = storageQueue
      .then(() => AsyncStorage.setItem(state.key, JSON.stringify(state.data)))
      .then(() => {
        if (active) setError(null);
      })
      .catch(() => {
        if (active) setError('Couldn’t save on this device. Please try again.');
      });
    return () => {
      active = false;
    };
  }, [key, state]);

  const update = useCallback(
    (change: (data: Stored) => Stored) => {
      setState(previous => {
        if (!previous || previous.key !== key) return previous;
        return {
          ...previous,
          data: change(previous.data),
          needsSave: previous.persist,
        };
      });
    },
    [key],
  );

  const value = useMemo<MatchingContextValue>(() => {
    const data = ready ? state.data : empty;
    return {
      ...data,
      loading: !ready,
      error,
      saveAnswers: answers => {
        const answeredAt = new Date().toISOString();
        update(d => ({ ...d, answers, answeredAt }));
      },
      isSaved: id => data.savedIds.includes(id),
      toggleSaved: id =>
        update(d => ({
          ...d,
          savedIds: d.savedIds.includes(id)
            ? d.savedIds.filter(saved => saved !== id)
            : [id, ...d.savedIds],
        })),
    };
  }, [ready, state, error, update]);

  return (
    <MatchingContext.Provider value={value}>
      {children}
    </MatchingContext.Provider>
  );
}

export function useMatching() {
  const context = useContext(MatchingContext);
  if (!context) {
    throw new Error('useMatching must be used within a MatchingProvider');
  }
  return context;
}
