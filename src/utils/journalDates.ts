import type { JournalEntry } from '@/types/journal';

// How long deleted entries stay in Recently Deleted. Keep in sync with the
// erase job in supabase/migrations/20261203000000_diary_recently_deleted.sql.
export const RECENTLY_DELETED_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// "9:41 AM"
export function formatTime(date: Date) {
  const hours = date.getHours() % 12 || 12;
  const minutes = date.getMinutes().toString().padStart(2, '0');
  const period = date.getHours() < 12 ? 'AM' : 'PM';
  return `${hours}:${minutes} ${period}`;
}

// "Fri, Oct 9"
export function formatShortDate(date: Date) {
  return `${WEEKDAYS[date.getDay()]}, ${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

// "Friday, October 9 2026"
export function formatFullDate(date: Date) {
  return `${FULL_WEEKDAYS[date.getDay()]}, ${FULL_MONTHS[date.getMonth()]} ${date.getDate()} ${date.getFullYear()}`;
}

// "Fri, Oct 9 • 9:41 AM"
export function formatEntryDate(date: Date) {
  return `${formatShortDate(date)} • ${formatTime(date)}`;
}

// "October 2026"
export function formatMonthYear(date: Date) {
  return `${FULL_MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

// "Nov 5"
export function formatMonthDay(date: Date) {
  return `${MONTHS[date.getMonth()]} ${date.getDate()}`;
}

// "Nov 5, 2026"
export function formatMediumDate(date: Date) {
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`;
}

export function isSameDay(a: Date, b: Date) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

// "2026-11-05" in local time, for looking up which days have entries
export function toDayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

// Days left before a deleted entry is erased for good; 0 once it has expired
export function daysUntilErased(deletedAt: string) {
  const erasedAt =
    new Date(deletedAt).getTime() + RECENTLY_DELETED_DAYS * DAY_MS;
  return Math.max(0, Math.ceil((erasedAt - Date.now()) / DAY_MS));
}

// "30 days" / "1 day"
export function formatDaysLeft(deletedAt: string) {
  const days = daysUntilErased(deletedAt);
  return days === 1 ? '1 day' : `${days} days`;
}

export interface MonthSection {
  title: string;
  data: JournalEntry[];
}

// Entries are always sorted by date, so consecutive entries share a month
export function groupByMonth(entries: JournalEntry[]): MonthSection[] {
  const sections: MonthSection[] = [];
  for (const entry of entries) {
    const title = formatMonthYear(new Date(entry.entryDate));
    const last = sections[sections.length - 1];
    if (last && last.title === title) {
      last.data.push(entry);
    } else {
      sections.push({ title, data: [entry] });
    }
  }
  return sections;
}
