import type { JournalEntry, NewJournalEntry } from '@/types/journal';
import supabase from '../client';

// Row shape of the Diary table (only the columns the app reads)
interface DiaryRow {
  id: string;
  title: string | null;
  description: string | null;
  entry_date: string;
  deleted_at: string | null;
}

const DIARY_COLUMNS = 'id, title, description, entry_date, deleted_at';

function toJournalEntry(row: DiaryRow): JournalEntry {
  return {
    id: row.id,
    title: row.title ?? '',
    content: row.description ?? '',
    entryDate: row.entry_date,
    deletedAt: row.deleted_at,
  };
}

// Blank titles are stored as null since title is optional
function toDiaryColumns(entry: Partial<NewJournalEntry>) {
  return {
    ...(entry.title !== undefined && { title: entry.title.trim() || null }),
    ...(entry.content !== undefined && { description: entry.content }),
    ...(entry.entryDate !== undefined && { entry_date: entry.entryDate }),
  };
}

// RLS limits every query below to the signed-in user's own rows, and user_id
// defaults to auth.uid() on insert, so the app never sends a user ID.

// Current user's entries, newest first, including ones in Recently Deleted
export async function fetchDiaryEntries(): Promise<JournalEntry[]> {
  const { data, error } = await supabase
    .from('Diary')
    .select(DIARY_COLUMNS)
    .order('entry_date', { ascending: false });

  if (error) {
    throw new Error(`Error fetching diary entries: ${error.message}`);
  }

  return data.map(toJournalEntry);
}

// Returns null if the entry does not exist or belongs to another user
export async function fetchDiaryEntry(
  id: string,
): Promise<JournalEntry | null> {
  const { data, error } = await supabase
    .from('Diary')
    .select(DIARY_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    throw new Error(`Error fetching diary entry: ${error.message}`);
  }

  return data ? toJournalEntry(data) : null;
}

export async function createDiaryEntry(
  entry: NewJournalEntry,
): Promise<JournalEntry> {
  const { data, error } = await supabase
    .from('Diary')
    .insert(toDiaryColumns(entry))
    .select(DIARY_COLUMNS)
    .single();

  if (error) {
    throw new Error(`Error creating diary entry: ${error.message}`);
  }

  return toJournalEntry(data);
}

export async function updateDiaryEntry(
  id: string,
  updates: Partial<NewJournalEntry>,
): Promise<JournalEntry> {
  const { data, error } = await supabase
    .from('Diary')
    .update({
      ...toDiaryColumns(updates),
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .select(DIARY_COLUMNS)
    .single();

  if (error) {
    throw new Error(`Error updating diary entry: ${error.message}`);
  }

  return toJournalEntry(data);
}

// Moves entries to Recently Deleted, or back out of it when deletedAt is null
export async function setDiaryEntriesDeletedAt(
  ids: string[],
  deletedAt: string | null,
): Promise<string[]> {
  const query = supabase
    .from('Diary')
    .update({ deleted_at: deletedAt })
    .in('id', ids);
  const { data, error } = await (
    deletedAt === null
      ? query.not('deleted_at', 'is', null)
      : query.is('deleted_at', null)
  ).select('id');

  if (error) {
    throw new Error(`Error updating diary entries: ${error.message}`);
  }
  if (!data.length) {
    throw new Error('No diary entries were updated.');
  }
  return data.map(entry => entry.id as string);
}

// Erases entries for good
export async function deleteDiaryEntries(ids: string[]): Promise<string[]> {
  const { data, error } = await supabase
    .from('Diary')
    .delete()
    .in('id', ids)
    .not('deleted_at', 'is', null)
    .select('id');

  if (error) {
    throw new Error(`Error deleting diary entries: ${error.message}`);
  }
  if (!data.length) {
    throw new Error('No diary entries were permanently deleted.');
  }
  return data.map(entry => entry.id as string);
}
