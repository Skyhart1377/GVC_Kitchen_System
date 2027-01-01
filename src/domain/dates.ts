/**
 * Dates are stored as YYYY-MM-DD text so a hand edit in the spreadsheet
 * cannot be shifted by a timezone. Never parse these with Date.parse —
 * that treats the date as UTC and can show the previous day in US time zones.
 */

import { LEGACY_SEASONS, SEASONS, type Season } from './catalog';

export function todayISO(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseISODate(iso: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(year, month - 1, day);
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) {
    return null;
  }
  return { year, month, day };
}

export function isValidISODate(iso: string): boolean {
  return parseISODate(iso) !== null;
}

/** Inclusive list of dates from start through end. Empty if either date is invalid. */
export function eachDate(start: string, end: string, maxDays = 45): string[] {
  const first = parseISODate(start);
  const last = parseISODate(end);
  if (!first || !last) return [];
  const cursor = new Date(first.year, first.month - 1, first.day);
  const stop = new Date(last.year, last.month - 1, last.day);
  if (stop < cursor) return [];
  const dates: string[] = [];
  while (cursor <= stop && dates.length < maxDays) {
    dates.push(todayISO(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

export function spanTooLong(start: string, end: string, maxDays = 45): boolean {
  const first = parseISODate(start);
  const last = parseISODate(end);
  if (!first || !last) return false;
  const startMs = new Date(first.year, first.month - 1, first.day).getTime();
  const endMs = new Date(last.year, last.month - 1, last.day).getTime();
  const days = Math.round((endMs - startMs) / 86_400_000) + 1;
  return days > maxDays;
}

/**
 * Season is chosen by hand on the retreat form.
 * This helper no longer guesses a season from the month, and it never returns Winter.
 */
export function seasonForMonth(_month: number): Season | '' {
  return '';
}

/** Year can still follow the start date. Season stays whatever Scott picked. */
export function suggestSeasonYear(startDate: string): { season: ''; year: string } | null {
  const parsed = parseISODate(startDate);
  if (!parsed) return null;
  return { season: '', year: String(parsed.year) };
}

export function isSeason(value: string): value is Season {
  return (SEASONS as readonly string[]).includes(value);
}

/** True for a current season or an older Winter value already on a retreat. */
export function isKnownSeason(value: string): boolean {
  return isSeason(value) || (LEGACY_SEASONS as readonly string[]).includes(value);
}

/** Years offered on the New retreat form. Uses the computer's local year, not a locked time zone. */
export function yearChoices(now = new Date(), extra: readonly string[] = []): string[] {
  const current = now.getFullYear();
  const years = new Set<string>();
  for (let year = current - 1; year <= current + 5; year += 1) years.add(String(year));
  for (const year of extra) {
    const trimmed = year.trim();
    if (trimmed) years.add(trimmed);
  }
  return [...years].sort();
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(iso: string, withWeekday = true): string {
  const parsed = parseISODate(iso);
  if (!parsed) return iso || 'Date not set';
  const date = new Date(parsed.year, parsed.month - 1, parsed.day);
  const month = MONTHS[parsed.month - 1] ?? '';
  const body = `${month} ${parsed.day}, ${parsed.year}`;
  if (!withWeekday) return body;
  return `${WEEKDAYS[date.getDay()] ?? ''}, ${body}`;
}

export function formatDateRange(start: string, end: string): string {
  if (!start && !end) return 'Dates not set';
  if (start === end || !end) return formatDate(start, false);
  const a = parseISODate(start);
  const b = parseISODate(end);
  if (!a || !b) return `${start} – ${end}`;
  if (a.year === b.year && a.month === b.month) {
    return `${MONTHS[a.month - 1] ?? ''} ${a.day}–${b.day}, ${a.year}`;
  }
  if (a.year === b.year) {
    return `${MONTHS[a.month - 1] ?? ''} ${a.day} – ${MONTHS[b.month - 1] ?? ''} ${b.day}, ${a.year}`;
  }
  return `${formatDate(start, false)} – ${formatDate(end, false)}`;
}

export function compareDates(a: string, b: string): number {
  return a.localeCompare(b);
}

export function weekdayShort(iso: string): string {
  const parsed = parseISODate(iso);
  if (!parsed) return '';
  const date = new Date(parsed.year, parsed.month - 1, parsed.day);
  return WEEKDAYS[date.getDay()] ?? '';
}

export function monthDay(iso: string): string {
  const parsed = parseISODate(iso);
  if (!parsed) return iso;
  return `${MONTHS[parsed.month - 1] ?? ''} ${parsed.day}`;
}

/** Whole days from `from` to `to`. Zero when either date is not a real calendar day. */
export function daysBetween(from: string, to: string): number {
  const start = parseISODate(from);
  const end = parseISODate(to);
  if (!start || !end) return 0;
  const startMs = new Date(start.year, start.month - 1, start.day).getTime();
  const endMs = new Date(end.year, end.month - 1, end.day).getTime();
  return Math.round((endMs - startMs) / 86_400_000);
}

export function shiftISODate(iso: string, days: number): string {
  const parsed = parseISODate(iso);
  if (!parsed || !Number.isFinite(days)) return iso;
  const date = new Date(parsed.year, parsed.month - 1, parsed.day);
  date.setDate(date.getDate() + Math.round(days));
  return todayISO(date);
}

/** Same month and day, the given number of years later. Feb 29 lands on Feb 28. */
export function addYearsISO(iso: string, years: number): string {
  const parsed = parseISODate(iso);
  if (!parsed) return iso;
  const date = new Date(parsed.year + years, parsed.month - 1, parsed.day);
  if (date.getMonth() !== parsed.month - 1) date.setDate(0);
  return todayISO(date);
}

export function dateOrderProblem(start: string, end: string): boolean {
  if (!isValidISODate(start) || !isValidISODate(end)) return false;
  return end < start;
}
