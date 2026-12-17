/**
 * What the home page should put in front of Scott.
 * A retreat that is happening today comes first, then the next ones
 * that have not started. Finished retreats stay available but are not the focus.
 */

import { compareDates, todayISO } from './dates';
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
