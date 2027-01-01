/**
 * The other ways to read one retreat: the grocery list, the guest sheet,
 * and the tall screen in the kitchen. Oven steps live on each meal's prep page.
 */

import { mealSlotLabel } from '../domain/catalog';
import { countStack, drinksForMeal, serveTime } from '../domain/calendar';
import { formatDate, formatDateRange } from '../domain/dates';
import { itemsForMeal, mealsOnDate, scheduledDates } from '../domain/menu';
import type { Retreat } from '../domain/models';
import { href } from './router';
import { useKitchen } from './kitchen';
import { GuestMenuPage } from './guest-menu';

export { OrderingPlan } from './ordering';

export function GuestPreview({ retreat }: { retreat: Retreat }) {
  return <GuestMenuPage retreat={retreat} />;
}

/** Portrait layout for a 1080×1920 kitchen monitor. */
export function BoardPlan({ retreat }: { retreat: Retreat }) {
  const { data } = useKitchen();
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const dates = scheduledDates(meals);
  return (
    <div className="board-plan">
      <a className="board-exit" href={href(`/retreats/${retreat.id}`)}>
        Exit kitchen screen
      </a>
      <p className="brand-kicker">Grand View Camp</p>
      <h1>{retreat.name}</h1>
      <p className="board-meta">
        {formatDateRange(retreat.startDate, retreat.endDate)}
        {retreat.eventType ? ` · ${retreat.eventType}` : ''} · All-day drinks: {retreat.allDayDrinks === 'yes' ? 'Yes' : 'No'}
      </p>
      {dates.length === 0 ? <p>No meals scheduled yet.</p> : null}
      {dates.map((date) => (
        <section key={date} className="board-day">
          <h2>{formatDate(date)}</h2>
          {mealsOnDate(meals, date).map((meal) => {
            const dishes = itemsForMeal(data.retreatMealItems, meal.id)
              .map((item) => data.recipes.find((recipe) => recipe.id === item.recipeId)?.name)
              .filter(Boolean);
            const stack = countStack(retreat, meal);
            const template = data.mealTemplates.find((item) => item.id === meal.templateId);
            const drinks = drinksForMeal(meal, template?.drinks ?? '', retreat.allDayDrinks === 'yes');
            return (
              <article key={meal.id} className="board-meal">
                <header>
                  <h3>
                    {mealSlotLabel(meal.mealSlot)}
                    <small>{serveTime(retreat, meal.mealSlot, meal)}</small>
                  </h3>
                  {meal.name ? <p>{meal.name}</p> : null}
                </header>
                <ul>
                  {dishes.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
                <dl className="count-stack">
                  <div><dt>Adult</dt><dd>{stack.adult}</dd></div>
                  <div><dt>Youth</dt><dd>{stack.youth}</dd></div>
                  <div><dt>Staff</dt><dd>{stack.staff}</dd></div>
                  <div className="total"><dt>Total</dt><dd>{stack.total}</dd></div>
                </dl>
                <p className="cal-drinks">Drinks: {drinks || '—'}</p>
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}

