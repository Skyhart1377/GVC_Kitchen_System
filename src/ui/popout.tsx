/**
 * Portrait board for the kitchen monitors.
 * The window name is gvc-meal-board so a second pop-out reuses it.
 * The board route stays the same and now shows the per-meal prep page.
 */

import { MealPrepPage } from './meal-prep';

export function openMealBoard(retreatId: string, mealId: string) {
  const url = `${window.location.pathname}${window.location.search}#/retreats/${retreatId}/board/${mealId}`;
  window.open(url, 'gvc-meal-board', 'popup,width=900,height=1400');
}

export function MealBoard({ retreatId, mealId }: { retreatId: string; mealId: string }) {
  return <MealPrepPage retreatId={retreatId} mealId={mealId} popout />;
}
