/**
 * Opens one retreat in its own browser window so it can sit on another monitor.
 * The window name is tied to the retreat, so a second click reuses that window.
 * Hash routing is kept: the path stays after # so GitHub Pages still finds the page.
 */

import { MealPrepPage } from './meal-prep';

export function retreatPopoutUrl(retreatId: string): string {
  // Keep the current site path (including the GitHub Pages folder) and only change the hash.
  const base = `${window.location.origin}${window.location.pathname}${window.location.search}`;
  return `${base}#/retreats/${retreatId}?popout=1`;
}

export function openRetreatPopout(retreatId: string) {
  window.open(retreatPopoutUrl(retreatId), `gvc-retreat-${retreatId}`, 'popup=yes,width=1400,height=900');
}

export function openMealBoard(retreatId: string, mealId: string) {
  const url = `${window.location.pathname}${window.location.search}#/retreats/${retreatId}/board/${mealId}`;
  window.open(url, 'gvc-meal-board', 'popup,width=900,height=1400');
}

export function MealBoard({ retreatId, mealId }: { retreatId: string; mealId: string }) {
  return <MealPrepPage retreatId={retreatId} mealId={mealId} popout />;
}
