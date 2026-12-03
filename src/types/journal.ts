export interface JournalEntry {
  id: string;
  // Empty string when the entry has no title
  title: string;
  content: string;
  // ISO 8601 string from the Diary table's entry_date (timestamptz): the date
  // the user picked, not when the record was created
  entryDate: string;
  // When the entry was moved to Recently Deleted; null for entries in the Diary
  deletedAt: string | null;
}

export type NewJournalEntry = Pick<JournalEntry, 'title' | 'content'> & {
  // Set when the user picks a different date; otherwise the database uses now
  entryDate?: string;
};
