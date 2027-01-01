/**
 * The retreat calendar shows only the days the group is here.
 * A Friday–Sunday retreat is three columns, not a week padded with empty days.
 */

import { MEAL_SLOTS, type MealSlot } from './catalog';
import { eachDate, weekdayShort } from './dates';
import { mealsOnDate } from './menu';
import type { Retreat, RetreatMeal } from './models';
import { mealHeadcount } from './scaling';

export const DEFAULT_SERVE_TIMES: Record<MealSlot, string> = {
  breakfast: '8:00 AM',
  lunch: '12:00 PM',
  dinner: '6:00 PM',
  snack: '3:00 PM',
};

export interface CountStack {
  adult: number;
  youth: number;
  staff: number;
  total: number;
}

export function retreatDays(retreat: Pick<Retreat, 'startDate' | 'endDate'>, maxDays = 21): string[] {
  return eachDate(retreat.startDate, retreat.endDate, maxDays);
}

/** Days in this list that actually have a meal. Empty days stay hidden on the calendars. */
export function daysWithMeals(dates: readonly string[], meals: readonly Pick<RetreatMeal, 'date'>[]): string[] {
  const have = new Set(meals.map((meal) => meal.date).filter(Boolean));
  return dates.filter((date) => have.has(date));
}

export function serveTime(retreat: Retreat, slot: string, meal?: Pick<RetreatMeal, 'serveTime'> | null): string {
  const override = meal?.serveTime?.trim() ?? '';
  if (override) return override;
  const custom =
    slot === 'breakfast'
      ? retreat.breakfastTime
      : slot === 'lunch'
        ? retreat.lunchTime
        : slot === 'dinner'
          ? retreat.dinnerTime
          : slot === 'snack'
            ? retreat.snackTime
            : '';
  if (custom.trim()) return custom.trim();
  if ((MEAL_SLOTS as readonly string[]).includes(slot)) return DEFAULT_SERVE_TIMES[slot as MealSlot];
  return '';
}

export function drinksForMeal(meal: Pick<RetreatMeal, 'drinks'>, templateDrinks: string, allDay: boolean): string {
  if (meal.drinks.trim()) return meal.drinks.trim();
  if (templateDrinks.trim()) return templateDrinks.trim();
  if (allDay) return 'All-day drinks';
  return '';
}

function staffBreakdown(retreat: Retreat): number {
  return (
    (retreat.volunteerCount || 0) +
    (retreat.bridgeStudentCount || 0) +
    (retreat.summerStaffCount || 0) +
    (retreat.fullTimeStaffCount || 0) +
    (retreat.fullTimerKidsCount || 0)
  );
}

/**
 * Adult / Youth / Staff / Total for one meal cell.
 * When adult and youth are both blank, every guest is shown as an adult
 * so older retreats still add up. Cook-for math stays guests + staff.
 */
export function countStack(retreat: Retreat, meal?: Pick<RetreatMeal, 'guestOverride' | 'staffOverride'>): CountStack {
  const head = meal
    ? mealHeadcount(retreat, meal)
    : { guests: retreat.guestCount, staff: retreat.staffCount, total: retreat.guestCount + retreat.staffCount, overridden: false };
  const adults = retreat.adultCount || 0;
  const youths = retreat.youthCount || 0;
  let adult = adults;
  let youth = youths;
  if (adult + youth <= 0) {
    adult = head.guests;
    youth = 0;
  } else if (head.overridden && head.guests !== adult + youth) {
    const ratio = head.guests / (adult + youth);
    adult = Math.round(adults * ratio);
    youth = Math.max(0, head.guests - adult);
  }
  const staff = head.staff > 0 ? head.staff : staffBreakdown(retreat);
  return { adult, youth, staff, total: adult + youth + staff };
}

/** The only number a retreat calendar meal cell shows. */
export function mealCellTotal(retreat: Retreat, meal?: Pick<RetreatMeal, 'guestOverride' | 'staffOverride'>): number {
  return countStack(retreat, meal).total;
}

export interface DayTotals {
  date: string;
  weekday: string;
  breakfast: number | null;
  lunch: number | null;
  dinner: number | null;
}

export function dailyMealTotals(retreat: Retreat, meals: readonly RetreatMeal[], dates: readonly string[]): DayTotals[] {
  return dates.map((date) => {
    const onDay = mealsOnDate(meals, date);
    function total(slot: string): number | null {
      const found = onDay.filter((meal) => meal.mealSlot === slot);
      if (found.length === 0) return null;
      return found.reduce((sum, meal) => sum + countStack(retreat, meal).total, 0);
    }
    return {
      date,
      weekday: weekdayShort(date),
      breakfast: total('breakfast'),
      lunch: total('lunch'),
      dinner: total('dinner'),
    };
  });
}

export function allDayDrinksLabel(value: string): 'Yes' | 'No' {
  return value === 'yes' ? 'Yes' : 'No';
}
