/**
 * The other ways to read one retreat: prep amounts, ovens, the grocery list,
 * the guest sheet, and the tall screen in the kitchen.
 */

import { mealSlotLabel } from '../domain/catalog';
import { countStack, drinksForMeal, serveTime } from '../domain/calendar';
import { formatDate, formatDateRange } from '../domain/dates';
import { itemsForMeal, mealsOnDate, scheduledDates } from '../domain/menu';
import { buildGrocery } from '../domain/ordering';
import { presentMeal } from '../domain/archive';
import type { Retreat } from '../domain/models';
import { storageLabel } from '../domain/storage';
import { href } from './router';
import { useKitchen } from './kitchen';
import { MealSheet, OvenPlanView } from './meal-sheet';
import { StorageIcon } from './tiles';
import { usePageQuery } from './search';

export function PrepPlan({ retreat }: { retreat: Retreat }) {
  const { data } = useKitchen();
  const query = usePageQuery().trim().toLowerCase();
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const dates = scheduledDates(meals).filter((date) => {
    if (!query) return true;
    return mealsOnDate(meals, date).some((meal) => mealMatches(data, meal, query));
  });
  if (dates.length === 0) return <p className="hint">{meals.length === 0 ? 'No meals scheduled yet.' : 'Nothing matches that search.'}</p>;
  return (
    <div className="stack">
      {dates.map((date) => (
        <section key={date} className="day-block">
          <h2>{formatDate(date)}</h2>
          {mealsOnDate(meals, date).map((meal) => {
            const presented = presentMeal(data, retreat, meal);
            return (
              <article key={meal.id} className="meal">
                <h3>
                  {mealSlotLabel(meal.mealSlot)} · {serveTime(retreat, meal.mealSlot, meal)}
                  {meal.name ? ` · ${meal.name}` : ''}
                </h3>
                <p className="hint">{presented.people} to feed</p>
                <MealSheet presented={presented} />
              </article>
            );
          })}
        </section>
      ))}
    </div>
  );
}

export function OvenPlan({ retreat }: { retreat: Retreat }) {
  const { data } = useKitchen();
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const dates = scheduledDates(meals);
  if (dates.length === 0) return <p className="hint">No meals scheduled yet.</p>;
  return (
    <div className="stack">
      {dates.map((date) => (
        <section key={date} className="day-block">
          <h2>{formatDate(date)}</h2>
          {mealsOnDate(meals, date).map((meal) => (
            <article key={meal.id} className="meal">
              <h3>
                {mealSlotLabel(meal.mealSlot)} · {serveTime(retreat, meal.mealSlot, meal)}
                {meal.name ? ` · ${meal.name}` : ''}
              </h3>
              <OvenPlanView plan={presentMeal(data, retreat, meal).oven} />
            </article>
          ))}
        </section>
      ))}
    </div>
  );
}

export function OrderingPlan({ retreat }: { retreat: Retreat }) {
  const { data } = useKitchen();
  const query = usePageQuery().trim().toLowerCase();
  const lines = buildGrocery(data, retreat).filter((line) => {
    if (!query) return true;
    return [line.name, line.storage, line.vendor].join(' ').toLowerCase().includes(query);
  });
  if (lines.length === 0) return <p className="hint">No amounts to order yet. Add recipes with per-person amounts first.</p>;
  const groups: { storage: string; lines: typeof lines }[] = [];
  for (const line of lines) {
    const storage = line.storage || 'No storage';
    const last = groups.at(-1);
    if (last?.storage === storage) last.lines.push(line);
    else groups.push({ storage, lines: [line] });
  }
  return (
    <div className="stack">
      {groups.map((group) => (
        <section key={group.storage}>
          <h2 className="storage-heading">
            <StorageIcon location={group.storage === 'No storage' ? '' : group.storage} />
            {group.storage === 'No storage' ? 'No storage' : storageLabel(group.storage)}
          </h2>
          <table className="data-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Amount</th>
                <th>Vendor</th>
              </tr>
            </thead>
            <tbody>
              {group.lines.map((line) => (
                <tr key={`${line.name}-${line.unit}`}>
                  <td>{line.name}</td>
                  <td>{line.label}</td>
                  <td>{line.vendor || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </div>
  );
}

export function GuestPreview({ retreat }: { retreat: Retreat }) {
  const { data } = useKitchen();
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const dates = scheduledDates(meals);
  return (
    <article className="print-sheet print-kind-guest">
      <div className="no-print row-actions">
        <a className="btn quiet" href={href(`/retreats/${retreat.id}/print/guest`)}>
          Open print view
        </a>
        <button type="button" className="btn primary" onClick={() => window.print()}>
          Print landscape PDF
        </button>
      </div>
      <p className="brand-kicker">Grand View Camp</p>
      <h2>{retreat.name}</h2>
      <p>
        {formatDateRange(retreat.startDate, retreat.endDate)}
        {retreat.eventType ? ` · ${retreat.eventType}` : ''}
      </p>
      {dates.map((date) => (
        <section key={date} className="print-day">
          <h3>{formatDate(date)}</h3>
          {mealsOnDate(meals, date).map((meal) => {
            const names = itemsForMeal(data.retreatMealItems, meal.id)
              .map((item) => data.recipes.find((recipe) => recipe.id === item.recipeId)?.name)
              .filter(Boolean);
            return (
              <p key={meal.id}>
                <strong>
                  {mealSlotLabel(meal.mealSlot)} · {serveTime(retreat, meal.mealSlot, meal)}.
                </strong>{' '}
                {names.join(', ') || meal.name || 'Menu to come'}
              </p>
            );
          })}
        </section>
      ))}
    </article>
  );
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

function mealMatches(
  data: { retreatMealItems: { retreatMealId: string; recipeId: string }[]; recipes: { id: string; name: string }[] },
  meal: { id: string; name: string },
  needle: string,
): boolean {
  if (meal.name.toLowerCase().includes(needle)) return true;
  return data.retreatMealItems.some((item) => {
    if (item.retreatMealId !== meal.id) return false;
    const name = data.recipes.find((recipe) => recipe.id === item.recipeId)?.name ?? '';
    return name.toLowerCase().includes(needle);
  });
}
