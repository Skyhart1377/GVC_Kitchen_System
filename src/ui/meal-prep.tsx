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
  recipeCardMeta,
  servingLines,
  splitByChef,
  buildPrepBoard,
  injectStepAmounts,
  stepAmountHint,
  type ChefCount,
  type RecipeCardDish,
} from '../domain/mealPrep';
import type { PrepStepView } from '../domain/steps';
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
  const board = buildPrepBoard(data, retreat, meal);
  const dishes = board.cards;
  const columns = splitByChef(dishes, chefs);
  const presented = presentMeal(data, retreat, meal);
  const headsUp = mealHeadsUp(data, retreat, meal);
  const holding = dishes.map((dish) => dish.holding).filter(Boolean);
  const setOut = board.setOut;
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
            <h3>Recipes</h3>
            <p className="hint">{stepAmountHint(column.dishes, presented.people)}</p>
            <div className="prep-recipe-grid">
              {column.dishes.map((dish) => (
                <PrepRecipePair key={`${column.label}-${dish.id}`} dish={dish} />
              ))}
            </div>
          </div>
        ))}
      </div>
      {setOut.length > 0 ? (
        <section className="set-out">
          <h3>Set out / assemble</h3>
          <ul>
            {setOut.map((item) => (
              <li key={item.id}>
                <label className="check">
                  <input type="checkbox" checked={Boolean(ready[item.id])} onChange={() => toggleReady(item.id)} />
                  <span>
                    {item.name}
                    {item.placeholder ? <span className="tag tag-attention"> placeholder</span> : null}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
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

const STEP_PREVIEW = 8;

function PrepCardHead({ dish, kind }: { dish: RecipeCardDish; kind: string }) {
  return (
    <>
      <h4>
        {dish.name}
        {dish.placeholder ? <span className="tag tag-attention"> placeholder</span> : null}
        {dish.dietary ? <span className="hint"> · Dietary</span> : null}
        <span className="hint"> · {kind}</span>
      </h4>
      <p className="prep-card-meta">
        {dish.people > 0 ? `Makes ${dish.people}` : 'Makes —'}
        {dish.pansLabel ? ` · ${dish.pansLabel}` : ''}
        {dish.timeLabel ? ` · ${dish.timeLabel}` : ''}
      </p>
    </>
  );
}

/** Ingredients card and steps card for one recipe, paired on the prep page. */
function PrepRecipePair({ dish }: { dish: RecipeCardDish }) {
  const [open, setOpen] = useState(false);
  const steps = dish.stepViews;
  const long = steps.length > STEP_PREVIEW;
  const visible = long && !open ? steps.slice(0, STEP_PREVIEW) : steps;

  return (
    <div className="prep-pair">
      <article className="prep-recipe-card">
        <PrepCardHead dish={dish} kind="Ingredients" />
        <p className="prep-section-label">Ingredients</p>
        {dish.ingredientLines.length === 0 ? (
          <p className="hint prep-list-start">No ingredient lines yet.</p>
        ) : (
          <ul className="prep-ings prep-list-start">
            {dish.ingredientLines.map((line) => (
              <li key={`${line.name}:${line.note}`}>
                <span className="prep-ing-amount">{line.amountLabel}</span>
                <span>
                  {line.name}
                  {line.note ? `, ${line.note}` : ''}
                  {line.checkUnit ? <span className="tag tag-attention"> check unit</span> : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </article>
      <article className={long && !open ? 'prep-recipe-card is-collapsed' : 'prep-recipe-card'}>
        <PrepCardHead dish={dish} kind="Steps" />
        <p className="prep-section-label">Steps</p>
        {steps.length === 0 ? <p className="hint prep-list-start">No steps yet</p> : null}
        <ol className="prep-steps prep-list-start">
          {visible.map((step) => (
            <li key={`${dish.id}:${step.number}`}>
              <PrepStepLine step={step} lines={dish.ingredientLines} />
            </li>
          ))}
          {long && !open
            ? steps.slice(STEP_PREVIEW).map((step) => (
                <li key={`${dish.id}:more:${step.number}`} className="prep-step-extra">
                  <PrepStepLine step={step} lines={dish.ingredientLines} />
                </li>
              ))
            : null}
        </ol>
        {long ? (
          <button type="button" className="btn quiet small no-print" onClick={() => setOpen((value) => !value)}>
            {open ? 'Show fewer steps' : `Show all ${steps.length} steps`}
          </button>
        ) : null}
        {dish.dietarySwaps.length > 0 ? (
          <div className="dietary-swaps">
            <strong>Dietary swaps</strong>
            <ul>
              {dish.dietarySwaps.map((swap) => (
                <li key={swap.recipeId}>
                  {swap.label} · use a separate pan and utensils
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {dish.holding ? (
          <p className="holding-line">
            <strong>Holding/Leftovers:</strong> {dish.holding}
          </p>
        ) : null}
      </article>
    </div>
  );
}

function PrepStepLine({ step, lines }: { step: PrepStepView; lines: RecipeCardDish['ingredientLines'] }) {
  const warning = /^(caution|warning|do not|don't)\b/i.test(step.text.trim());
  const temps = temperatureChecks(step);
  const body = step.lead && step.text.toLowerCase().startsWith(step.lead.toLowerCase())
    ? step.text.slice(step.lead.length).replace(/^[:.\s-]+/, '')
    : step.text;
  const content = (
    <span>
      {step.lead ? <strong>{step.lead}</strong> : null}
      {step.lead && body ? ' ' : null}
      <HighlightedCookText text={body || step.text} lines={lines} />
      {step.minutes > 0 ? <span className="cook-time"> · {step.minutes} min</span> : null}
      {step.donenessCue ? <span className="cook-cue"> · {step.donenessCue}</span> : null}
      {temps.map((temp) => (
        <strong key={temp} className="cook-temp-line">
          {temp}
        </strong>
      ))}
    </span>
  );
  if (warning || step.warning) {
    return <span className="cook-callout">{step.warning || content}</span>;
  }
  return content;
}

/** Temperatures and doneness checks that should sit on their own bold line. */
function temperatureChecks(step: PrepStepView): string[] {
  const found = new Set<string>();
  if (step.targetTempF > 0) found.add(`${step.targetTempF}°F`);
  for (const match of step.text.matchAll(/(\d+)\s*(?:°\s*F|\*|degrees?)/gi)) {
    found.add(`${match[1]}°`);
  }
  if (/at least\s+\d+/i.test(step.text) && /\d+\s*\*/.test(step.text)) {
    const hit = /(?:at least\s+)?(\d+)\s*\*/i.exec(step.text);
    if (hit) found.add(`${hit[1]}°`);
  }
  return [...found];
}

/** Pick out times so they stand out. Temperatures are listed on their own line. */
function HighlightedCookText({ text, lines }: { text: string; lines: RecipeCardDish['ingredientLines'] }) {
  const injected = injectStepAmounts(text, lines);
  return (
    <>
      {injected.map((part, index) => {
        if (part.chip) {
          return (
            <span key={index} className="amount-chip">
              {part.text}
              {part.checkUnit ? <span className="tag tag-attention"> check unit</span> : null}
            </span>
          );
        }
        const bits = part.text.split(/(\d+\s*(?:minutes?|mins?|hours?|hrs?))/gi);
        return bits.map((bit, bitIndex) =>
          /^\d+\s*(?:minutes?|mins?|hours?|hrs?)$/i.test(bit) ? (
            <span key={`${index}-${bitIndex}`} className="cook-time">
              {bit}
            </span>
          ) : (
            <span key={`${index}-${bitIndex}`}>{bit}</span>
          ),
        );
      })}
    </>
  );
}
