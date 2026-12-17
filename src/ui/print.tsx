/**
 * Paper views. The browser print dialog can save a PDF.
 * The guest sheet has the retreat name, dates, and meal names only.
 */

import { MEAL_SLOTS, mealSlotLabel } from '../domain/catalog';
import { eachDate, formatDate, formatDateRange } from '../domain/dates';
import { presentMeal, viewRecipe } from '../domain/archive';
import { itemsForMeal, mealsOnDate, scheduledDates } from '../domain/menu';
import { weekContaining } from '../domain/phase1';
import { href } from './router';
import { useEffect } from 'react';
import { serveTime } from '../domain/calendar';
import { useKitchen } from './kitchen';
import { dishLabels, WeekGrid } from './calendar';
import { MealSheet } from './meal-sheet';
import { Page } from './widgets';

function GuestWeeks({ retreatId }: { retreatId: string }) {
  const { data } = useKitchen();
  const retreat = data.retreats.find((item) => item.id === retreatId);
  if (!retreat?.startDate || !retreat.endDate) return null;
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const slots = meals.some((meal) => meal.mealSlot === 'snack') ? [...MEAL_SLOTS] : (['breakfast', 'lunch', 'dinner'] as const);
  const weeks: { start: string; end: string }[] = [];
  let cursor = weekContaining(retreat.startDate).start;
  const last = weekContaining(retreat.endDate).start;
  while (cursor <= last) {
    const week = weekContaining(cursor);
    weeks.push(week);
    const [year, month, day] = week.end.split('-').map(Number);
    const next = new Date(year || 2027, (month || 1) - 1, (day || 1) + 1);
    cursor = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}-${String(next.getDate()).padStart(2, '0')}`;
  }
  return (
    <>
      {weeks.map((week) => (
        <section key={week.start} className="guest-week">
          <h2>
            {formatDate(week.start, false)} – {formatDate(week.end, false)}
          </h2>
          <WeekGrid days={eachDate(week.start, week.end)} slots={slots} meals={meals} labels={(mealId) => dishLabels(data, retreat, mealId)} />
        </section>
      ))}
    </>
  );
}

export function PrintView({ id, kind }: { id: string; kind: 'guest' | 'wall' | 'prep' }) {
  const { data } = useKitchen();
  const retreat = data.retreats.find((item) => item.id === id);
  useEffect(() => {
    document.body.dataset.print = kind;
    return () => {
      delete document.body.dataset.print;
    };
  }, [kind]);
  if (!retreat) {
    return (
      <Page narrow>
        <h1>Retreat not found</h1>
      </Page>
    );
  }
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const dates = scheduledDates(meals);
  const title = kind === 'guest' ? 'Guest menu' : kind === 'wall' ? 'Kitchen wall menu' : 'Prep sheet';

  return (
    <Page>
      <div className="no-print row-actions">
        <a className="btn quiet" href={href(`/retreats/${retreat.id}`)}>
          Back
        </a>
        <button type="button" className="btn primary" onClick={() => window.print()}>
          Print or save as PDF
        </button>
      </div>
      <article className={`print-sheet print-kind-${kind}`}>
        <p className="brand-kicker">Grand View Camp</p>
        <h1>{retreat.name}</h1>
        <p>
          {retreat.season} {retreat.year} · {formatDateRange(retreat.startDate, retreat.endDate)}
        </p>
        <p className="hint">{title}</p>
        {kind === 'guest'
          ? dates.map((date) => (
              <section key={date} className="print-day">
                <h2>{formatDate(date)}</h2>
                {mealsOnDate(meals, date).map((meal) => {
                  const names = itemsForMeal(data.retreatMealItems, meal.id)
                    .map((item) => viewRecipe(data, retreat, item.recipeId)?.name)
                    .filter(Boolean);
                  const dishes = names.join(', ');
                  const title = meal.name && meal.name !== dishes ? `${meal.name}. ` : '';
                  return (
                    <p key={meal.id}>
                      <strong>
                        {mealSlotLabel(meal.mealSlot)} · {serveTime(retreat, meal.mealSlot, meal)}.{' '}
                      </strong>
                      {title}
                      {dishes}
                    </p>
                  );
                })}
              </section>
            ))
          : null}
        {kind === 'guest' ? <GuestWeeks retreatId={retreat.id} /> : null}
        {kind === 'wall'
          ? dates.map((date) => (
              <section key={date} className="print-day">
                <h2>{formatDate(date)}</h2>
                {mealsOnDate(meals, date).map((meal) => {
                  const presented = presentMeal(data, retreat, meal);
                  return (
                    <section key={meal.id}>
                      <h3>
                        {mealSlotLabel(meal.mealSlot)} · {meal.name || 'Meal'} · {presented.people} to feed
                      </h3>
                      {presented.dishes.map((dish) => (
                        <p key={`${meal.id}:${dish.view.id}`}>
                          {dish.view.name}
                          {dish.view.ovenTemp > 0 ? ` · ${dish.view.ovenTemp}°F` : ''}
                          {dish.view.cookMinutes > 0 ? ` · ${dish.view.cookMinutes} min` : ''}
                        </p>
                      ))}
                    </section>
                  );
                })}
              </section>
            ))
          : null}
        {kind === 'prep'
          ? dates.map((date) => (
              <section key={date} className="print-day">
                <h2>{formatDate(date)}</h2>
                {mealsOnDate(meals, date).map((meal) => (
                  <section key={meal.id}>
                    <h3>
                      {mealSlotLabel(meal.mealSlot)} · {meal.name || 'Meal'}
                    </h3>
                    <MealSheet presented={presentMeal(data, retreat, meal)} />
                  </section>
                ))}
              </section>
            ))
          : null}
      </article>
    </Page>
  );
}
