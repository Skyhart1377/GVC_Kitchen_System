/**
 * One meal's prep page: the meal block card, then the whole-meal recipe card.
 * Ready checkboxes stay on this device in localStorage, so they need no sheet column.
 * The chef count is also stored on this device.
 * Oven steps and the print button used to live on the whole-retreat prep plan.
 */

import { useState } from 'react';
import { slotIndex } from '../domain/catalog';
import { monthDay, weekdayShort } from '../domain/dates';
import {
  countChafers,
  dietaryServingLines,
  mealHeadsUp,
  mealPrepClock,
  mealPrepTitle,
  recipeCardDishes,
  recipeCardMeta,
  servingLines,
  splitByChef,
  type ChefCount,
} from '../domain/mealPrep';
import type { Retreat, RetreatMeal } from '../domain/models';
import { presentMeal } from '../domain/archive';
import { href } from './router';
import { useKitchen } from './kitchen';
import { OvenPlanView } from './meal-sheet';
import { Page } from './widgets';

const CHEF_KEY = 'gvc.chef-count';

function readyKey(mealId: string): string {
  return `gvc.meal-ready.${mealId}`;
}

function readReady(mealId: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(readyKey(mealId));
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function readChefs(): ChefCount {
  const value = Number(localStorage.getItem(CHEF_KEY));
  if (value === 2 || value === 3) return value;
  return 1;
}

export function MealPrepPage({
  retreatId,
  mealId,
  popout = false,
}: {
  retreatId: string;
  mealId: string;
  popout?: boolean;
}) {
  const { data } = useKitchen();
  const retreat = data.retreats.find((item) => item.id === retreatId);
  const meals = data.retreatMeals
    .filter((meal) => meal.retreatId === retreatId)
    .sort((a, b) => a.date.localeCompare(b.date) || slotIndex(a.mealSlot) - slotIndex(b.mealSlot) || a.sortOrder - b.sortOrder);
  const index = meals.findIndex((meal) => meal.id === mealId);
  const meal = meals[index];
  if (!retreat || !meal) {
    return (
      <Page>
        <p>Meal not found.</p>
        <a href={href(`/retreats/${retreatId}`)}>Back to calendar</a>
      </Page>
    );
  }
  return <MealPrepBody retreat={retreat} meal={meal} previous={meals[index - 1]} next={meals[index + 1]} popout={popout} />;
}

function MealPrepBody({
  retreat,
  meal,
  previous,
  next,
  popout,
}: {
  retreat: Retreat;
  meal: RetreatMeal;
  previous?: RetreatMeal;
  next?: RetreatMeal;
  popout: boolean;
}) {
  const { data } = useKitchen();
  const [ready, setReady] = useState(() => readReady(meal.id));
  const [chefs, setChefs] = useState<ChefCount>(readChefs);
  const [focus, setFocus] = useState<'block' | 'recipe'>('block');
  const lines = servingLines(data, retreat, meal);
  const mainLines = lines.filter((line) => !line.dietary);
  const dietary = dietaryServingLines(data, retreat, meal);
  const chafers = countChafers(mainLines);
  const dietaryChafers = countChafers(lines.filter((line) => line.dietary));
  const clock = mealPrepClock(data, retreat, meal);
  const dishes = recipeCardDishes(data, retreat, meal);
  const columns = splitByChef(dishes, chefs);
  const presented = presentMeal(data, retreat, meal);
  const headsUp = mealHeadsUp(data, retreat, meal);
  const holding = dishes.map((dish) => dish.holding).filter(Boolean);
  const dayLabel = `${weekdayShort(meal.date)} ${monthDay(meal.date)}`;
  const mealPath = popout ? `/retreats/${retreat.id}/board` : `/retreats/${retreat.id}/meals`;

  function toggleReady(id: string) {
    // Ready state is per retreat meal on this device. It is not a sheet column.
    setReady((current) => {
      const nextReady = { ...current, [id]: !current[id] };
      localStorage.setItem(readyKey(meal.id), JSON.stringify(nextReady));
      return nextReady;
    });
  }

  function chooseChefs(nextCount: ChefCount) {
    localStorage.setItem(CHEF_KEY, String(nextCount));
    setChefs(nextCount);
  }

  const block = (
    <section id="meal-block" className="meal-card meal-block-card">
      <h2>Meal block</h2>
      <div className="meal-block-layout">
        <div className="meal-block-main">
          <table className="serving-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Ready</th>
                <th>Served In</th>
                <th>Temp</th>
                <th>Utensil</th>
                <th>Qty</th>
                <th>Pan</th>
                <th>Chafer</th>
              </tr>
            </thead>
            <tbody>
              {mainLines.map((line) => (
                <tr key={line.id} className={ready[line.id] ? 'is-ready' : undefined}>
                  <td>
                    {line.recipeId ? <a href={href(`/recipes/${line.recipeId}`)}>{line.name}</a> : line.name}
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      checked={Boolean(ready[line.id])}
                      onChange={() => toggleReady(line.id)}
                      aria-label={`Ready ${line.name}`}
                    />
                  </td>
                  <td>{line.servedIn || '—'}</td>
                  <td>{line.temp || '—'}</td>
                  <td>{line.utensil || '—'}</td>
                  <td>{line.utensilQty || '—'}</td>
                  <td>{line.panSize || '—'}</td>
                  <td>{line.chafer}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {dietary.length > 0 ? (
            <div className="dietary-line">
              <strong>Dietary</strong>
              <ul>
                {dietary.map((row) => (
                  <li key={row.label}>
                    {row.label}
                    {row.count > 0 ? ` · ${row.count}` : ''}
                  </li>
                ))}
              </ul>
              {dietaryChafers.hot + dietaryChafers.cold > 0 ? <p>{dietaryChafers.label}</p> : null}
            </div>
          ) : null}
          <p className="chafer-box">{chafers.label}</p>
          {presented.service?.pansAndUtensils ? <p className="hint">Pans and utensils: {presented.service.pansAndUtensils}</p> : null}
        </div>
        <aside className="prep-clock">
          <h3>Prep timeline</h3>
          <table className="serving-table">
            <thead>
              <tr>
                <th>Time Left</th>
                <th>Time</th>
                <th>Task</th>
                <th>Assigned To</th>
              </tr>
            </thead>
            <tbody>
              {clock.map((step) => (
                <tr key={`${step.time}:${step.task}`}>
                  <td>{step.timeLeft}</td>
                  <td>{step.time}</td>
                  <td>{step.task}</td>
                  <td>{step.assignedTo || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </aside>
      </div>
      <OvenPlanView plan={presented.oven} />
    </section>
  );

  const recipe = (
    <section id="whole-meal-recipe" className="meal-card recipe-card">
      <div className="chef-switch no-print" role="group" aria-label="Chef count">
        {([1, 2, 3] as const).map((count) => (
          <button key={count} type="button" className={chefs === count ? 'btn small primary' : 'btn small'} onClick={() => chooseChefs(count)}>
            {count === 3 ? '3+ chefs' : count === 1 ? '1 chef' : '2 chefs'}
          </button>
        ))}
      </div>
      <h2>{meal.name || 'Whole-meal recipe'}</h2>
      <p className="recipe-meta">{recipeCardMeta(data, retreat, meal)}</p>
      {headsUp ? (
        <p>
          <strong>Heads up first:</strong> {headsUp}
        </p>
      ) : null}
      <p className="hint">{chefs === 1 ? '1 cook' : `${chefs === 3 ? '3+' : chefs} cooks`}</p>
      {chefs > 1 ? <p className="hint">Split by dish for now. Step-by-step splitting comes later.</p> : null}
      <div className={chefs === 1 ? 'cook-columns' : 'cook-columns is-split'}>
        {columns.map((column) => (
          <div key={column.label} className="cook-column">
            {chefs > 1 ? <h3>{column.label}</h3> : null}
            <h3>Ingredients</h3>
            <div className="dish-cards">
              {column.dishes.map((dish) => (
                <article key={`${column.label}-${dish.id}-ing`} className="dish-card">
                  <h4>
                    {dish.name}
                    {dish.placeholder ? <span className="tag tag-attention"> placeholder</span> : null}
                    {dish.dietary ? <span className="hint"> · Dietary</span> : null}
                  </h4>
                  {dish.ingredients.length === 0 ? (
                    <p className="hint">No ingredient lines yet.</p>
                  ) : (
                    <ul>
                      {dish.ingredients.map((line) => (
                        <li key={line}>{line}</li>
                      ))}
                    </ul>
                  )}
                </article>
              ))}
            </div>
            <h3>Steps</h3>
            <ol>
              {column.dishes.flatMap((dish) => {
                const steps = dish.steps.length > 0 ? dish.steps : ['No steps yet'];
                return steps.map((step, index) => (
                  <li key={`${dish.id}:${index}:${step}`}>
                    <strong>
                      {dish.name}
                      {dish.placeholder ? ' ' : ''}
                    </strong>
                    {dish.placeholder ? <span className="tag tag-attention">placeholder</span> : null}{' '}
                    {dish.steps.length > 0 ? `${index + 1}. ${step}` : step}
                  </li>
                ));
              })}
            </ol>
          </div>
        ))}
      </div>
      {holding.length > 0 ? (
        <p>
          <strong>Holding:</strong> {holding.join(' ')}
        </p>
      ) : null}
    </section>
  );

  const body = (
    <div className={popout ? 'meal-prep is-popout print-kind-meal' : 'meal-prep print-kind-meal'}>
      <header className="meal-prep-head">
        {popout ? null : (
          <a href={href(`/retreats/${retreat.id}`)}>Back to calendar</a>
        )}
        <h1>{mealPrepTitle(retreat, meal, dayLabel)}</h1>
        <div className="row-actions no-print">
          {previous ? <a className="btn" href={href(`${mealPath}/${previous.id}`)}>Previous meal</a> : null}
          {next ? <a className="btn" href={href(`${mealPath}/${next.id}`)}>Next meal</a> : null}
          <button type="button" className="btn primary" onClick={() => window.print()}>
            Print
          </button>
        </div>
        <div className="card-switch no-print" role="group" aria-label="Jump to card">
          <button type="button" className={focus === 'block' ? 'btn small primary' : 'btn small'} onClick={() => { setFocus('block'); document.getElementById('meal-block')?.scrollIntoView(); }}>
            Meal block
          </button>
          <button type="button" className={focus === 'recipe' ? 'btn small primary' : 'btn small'} onClick={() => { setFocus('recipe'); document.getElementById('whole-meal-recipe')?.scrollIntoView(); }}>
            Whole-meal recipe
          </button>
        </div>
      </header>
      <div className="meal-prep-cards">
        {block}
        {recipe}
      </div>
    </div>
  );

  if (popout) return <main className="popout">{body}</main>;
  return <Page>{body}</Page>;
}
