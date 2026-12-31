/**
 * Portrait board for the kitchen monitors.
 * The window name is gvc-meal-board so a second pop-out reuses it.
 * There are no edit controls on this page.
 */

import { dishRoleLabel, mealSlotLabel, slotIndex } from '../domain/catalog';
import { formatDate } from '../domain/dates';
import { presentMeal } from '../domain/archive';
import { backwardsTimeline, laterToday } from '../domain/phase1';
import { portionForDish } from '../domain/diet';
import { mealHeadcount } from '../domain/scaling';
import { href } from './router';
import { useKitchen } from './kitchen';

export function openMealBoard(retreatId: string, mealId: string) {
  const url = `${window.location.pathname}${window.location.search}#/retreats/${retreatId}/board/${mealId}`;
  window.open(url, 'gvc-meal-board', 'popup,width=900,height=1400');
}

export function MealBoard({ retreatId, mealId }: { retreatId: string; mealId: string }) {
  const { data } = useKitchen();
  const retreat = data.retreats.find((item) => item.id === retreatId);
  const meals = data.retreatMeals
    .filter((meal) => meal.retreatId === retreatId)
    .sort((a, b) => a.date.localeCompare(b.date) || slotIndex(a.mealSlot) - slotIndex(b.mealSlot));
  const index = meals.findIndex((meal) => meal.id === mealId);
  const meal = meals[index];
  if (!retreat || !meal) {
    return (
      <main className="popout">
        <h1>Meal not found</h1>
      </main>
    );
  }
  const presented = presentMeal(data, retreat, meal);
  const template = data.mealTemplates.find((item) => item.id === meal.templateId);
  const timeline = backwardsTimeline(
    meal.serveTime,
    presented.dishes.map((dish) => ({
      name: dish.view.name,
      cookMinutes: dish.view.cookMinutes,
      warmHold: dish.view.ovenFan === 'low',
    })),
  );
  const later = laterToday({
    meal,
    dayMeals: meals,
    items: data.retreatMealItems,
    lines: data.recipeIngredients,
    ingredients: data.ingredients,
    peopleFor: (dayMeal, recipeId) => {
      const item = data.retreatMealItems.find((row) => row.retreatMealId === dayMeal.id && row.recipeId === recipeId);
      const head = mealHeadcount(retreat, dayMeal);
      return portionForDish({
        headcount: head.total,
        dietaryTag: item?.dietaryTag ?? '',
        recipeId,
        retreat,
        swaps: data.recipeSwaps,
      }).people;
    },
  });
  const tasks = data.mealTasks.filter((task) => task.retreatMealId === meal.id).sort((a, b) => a.sortOrder - b.sortOrder);
  const previous = index > 0 ? meals[index - 1] : undefined;
  const next = meals[index + 1];

  return (
    <main className="popout">
      <header className="popout-head">
        <p className="brand-kicker">Grand View Camp</p>
        <h1>{meal.name || mealSlotLabel(meal.mealSlot)}</h1>
        <p>
          {retreat.name} · {formatDate(meal.date)} · {mealSlotLabel(meal.mealSlot)}
          {meal.serveTime ? ` · Serve ${meal.serveTime}` : ''}
        </p>
        <p className="stat">
          {presented.people} to feed
          <span>
            {presented.guests} guests + {presented.staff} staff
          </span>
        </p>
      </header>
      <div className="row-actions">
        {previous ? <a className="btn" href={href(`/retreats/${retreat.id}/board/${previous.id}`)}>Previous meal</a> : null}
        {next ? <a className="btn" href={href(`/retreats/${retreat.id}/board/${next.id}`)}>Next meal</a> : null}
      </div>
      {presented.dishes.map((dish) => (
        <section key={`${dish.view.id}:${dish.role}`} className="popout-dish">
          <h2>
            {dish.customLabel || dish.view.name} <span className="hint">{dishRoleLabel(dish.role)}{dish.portionLabel ? ` · ${dish.portionLabel}` : ''}</span>
          </h2>
          {data.recipes.find((recipe) => recipe.id === dish.view.id)?.isPlanB ? <p>Plan B</p> : null}
          {dish.rows.map((row) => (
            <p key={row.ingredientName} className="popout-line">
              {row.totalLabel} {row.ingredientName}
              {row.rawLabel ? ` · ${row.rawLabel}` : ''}
              {row.prepNote ? ` · ${row.prepNote}` : ''}
              {row.flag ? ` · ${row.flag.text}` : ''}
            </p>
          ))}
          {dish.swaps.map((swap) => (
            <p key={swap.view.id} className="popout-line">
              Also cook {swap.label} for {swap.count}: {swap.view.name}
            </p>
          ))}
        </section>
      ))}
      {template?.pansAndUtensils || presented.service?.pansAndUtensils ? <p>Pans and utensils: {presented.service?.pansAndUtensils || template?.pansAndUtensils}</p> : null}
      {(presented.service?.chaferCount ?? template?.chaferCount ?? 0) > 0 ? <p>Chafers: {presented.service?.chaferCount || template?.chaferCount}</p> : null}
      {presented.service?.drinks ? <p>Drinks: {presented.service.drinks}</p> : null}
      {presented.service?.dressings ? <p>Dressings: {presented.service.dressings}</p> : null}
      {presented.service?.prepTimeline ? <p>Prep: {presented.service.prepTimeline}</p> : null}
      {timeline.length > 0 ? (
        <section>
          <h2>Cook timeline</h2>
          {timeline.map((step) => (
            <p key={`${step.at}:${step.text}`}>
              {step.at} · {step.text}
            </p>
          ))}
        </section>
      ) : null}
      {later.length > 0 ? (
        <section>
          <h2>If there is time</h2>
          {later.map((item) => (
            <p key={item.name}>
              Prep {item.laterLabel} more {item.name} for later today.
            </p>
          ))}
        </section>
      ) : null}
      {tasks.length > 0 ? (
        <section>
          <h2>Helper tasks</h2>
          {tasks.map((task) => (
            <p key={task.id}>{task.task}</p>
          ))}
        </section>
      ) : null}
    </main>
  );
}
