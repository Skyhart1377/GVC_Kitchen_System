/**
 * What the home page should put in front of Scott.
 * A retreat that is happening today comes first, then the next ones
 * that have not started. Finished retreats stay available but are not the focus.
 */

import { serveTime } from './calendar';
import { mealSlotLabel, slotIndex } from './catalog';
import { compareDates, daysBetween, monthDay, shiftISODate, todayISO, weekdayShort } from './dates';
import type { Retreat, RetreatMeal } from './models';

export type RetreatTiming = 'current' | 'upcoming' | 'past' | 'undated';

export function retreatTiming(retreat: Pick<Retreat, 'startDate' | 'endDate'>, today = todayISO()): RetreatTiming {
  if (!retreat.startDate || !retreat.endDate) return 'undated';
  if (retreat.endDate < today) return 'past';
  if (retreat.startDate > today) return 'upcoming';
  return 'current';
}

export interface HomeBoard {
  featured: Retreat[];
  later: Retreat[];
  past: Retreat[];
}

/** Featured is the in-progress retreat plus the next ones, up to two cards. */
export function homeBoard(retreats: readonly Retreat[], today = todayISO()): HomeBoard {
  const current = retreats
    .filter((retreat) => retreatTiming(retreat, today) === 'current')
    .sort((a, b) => compareDates(a.startDate, b.startDate));
  const upcoming = retreats
    .filter((retreat) => retreatTiming(retreat, today) === 'upcoming')
    .sort((a, b) => compareDates(a.startDate, b.startDate));
  const past = retreats
    .filter((retreat) => retreatTiming(retreat, today) === 'past')
    .sort((a, b) => compareDates(b.startDate, a.startDate));
  const undated = retreats.filter((retreat) => retreatTiming(retreat, today) === 'undated');
  const featured = [...current, ...upcoming].slice(0, 2);
  const featuredIds = new Set(featured.map((retreat) => retreat.id));
  const later = [...current, ...upcoming].filter((retreat) => !featuredIds.has(retreat.id)).concat(undated);
  return { featured, later, past };
}

export function menuLabel(retreatId: string, meals: readonly RetreatMeal[]): string {
  const count = meals.filter((meal) => meal.retreatId === retreatId).length;
  if (count === 0) return 'Menu not started';
  return count === 1 ? '1 meal planned' : `${count} meals planned`;
}

/** Day 1 is the start date. Null when today is outside the retreat. */
export function retreatDayProgress(
  retreat: Pick<Retreat, 'startDate' | 'endDate'>,
  today = todayISO(),
): { day: number; of: number } | null {
  if (!retreat.startDate || !retreat.endDate) return null;
  if (today < retreat.startDate || today > retreat.endDate) return null;
  return {
    day: daysBetween(retreat.startDate, today) + 1,
    of: daysBetween(retreat.startDate, retreat.endDate) + 1,
  };
}

/** Minutes from midnight. Accepts 18:00 or 6:00 PM. */
export function serveMinutes(label: string): number | null {
  const trimmed = label.trim();
  const twentyFour = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
  if (twentyFour) {
    const hours = Number(twentyFour[1]);
    const minutes = Number(twentyFour[2]);
    if (hours > 23 || minutes > 59) return null;
    return hours * 60 + minutes;
  }
  const twelve = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(trimmed);
  if (!twelve) return null;
  let hours = Number(twelve[1]) % 12;
  const minutes = Number(twelve[2]);
  if (minutes > 59) return null;
  if (twelve[3]?.toUpperCase() === 'PM') hours += 12;
  return hours * 60 + minutes;
}

/**
 * The next meal still ahead: later today if its serve time has not passed,
 * otherwise the first meal on a later day.
 */
export function nextRetreatMeal(
  retreat: Retreat,
  meals: readonly RetreatMeal[],
  today = todayISO(),
  nowMinutes = new Date().getHours() * 60 + new Date().getMinutes(),
): RetreatMeal | null {
  const ordered = meals
    .filter((meal) => meal.retreatId === retreat.id && meal.date)
    .sort((a, b) => a.date.localeCompare(b.date) || slotIndex(a.mealSlot) - slotIndex(b.mealSlot) || a.sortOrder - b.sortOrder);
  for (const meal of ordered) {
    if (meal.date > today) return meal;
    if (meal.date < today) continue;
    const minutes = serveMinutes(serveTime(retreat, meal.mealSlot, meal));
    if (minutes === null || minutes >= nowMinutes) return meal;
  }
  return null;
}

/** Today, Tomorrow, or the weekday date, then the meal slot and serve time. */
export function nextMealDayLine(
  retreat: Retreat,
  meal: RetreatMeal,
  today = todayISO(),
): string {
  const day = meal.date === today ? 'Today' : meal.date === shiftISODate(today, 1) ? 'Tomorrow' : `${weekdayShort(meal.date)} ${monthDay(meal.date)}`;
  const when = `${weekdayShort(meal.date)} ${monthDay(meal.date)}`;
  const slot = mealSlotLabel(meal.mealSlot);
  if (day === when) return `${when} · ${slot} ${serveTime(retreat, meal.mealSlot, meal)}`;
  return `${day} · ${when} · ${slot} ${serveTime(retreat, meal.mealSlot, meal)}`;
}
