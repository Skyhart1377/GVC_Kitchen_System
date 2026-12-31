/** The front page: today's date, the retreat underway, and what comes next. */

import { href } from './router';
import { useKitchen } from './kitchen';
import { formatDate, formatDateRange, todayISO } from '../domain/dates';
import { homeBoard, menuLabel, nextRetreatMeal, retreatDayProgress, retreatTiming } from '../domain/home';
import { mealSlotLabel } from '../domain/catalog';
import { serveTime } from '../domain/calendar';
import { dietaryChips, mealHeadcount, retreatHeadcount } from '../domain/scaling';
import { prepReminders } from '../domain/phase1';
import { usePageQuery } from './search';
import { openMealBoard } from './popout';
import { Empty, Notice, Page, PageHead } from './widgets';

export function HomeScreen() {
  const kitchen = useKitchen();
  const { data, canEdit, loading, practice } = kitchen;
  const today = todayISO();
  const query = usePageQuery().trim().toLowerCase();
  const visible = query ? data.retreats.filter((retreat) => retreat.name.toLowerCase().includes(query)) : data.retreats;
  const board = homeBoard(visible, today);
  const current = visible
    .filter((retreat) => retreatTiming(retreat, today) === 'current')
    .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
  const comingUp = [...board.featured, ...board.later].filter((retreat) => retreat.id !== current?.id);
  const reminders = prepReminders({
    today,
    retreats: data.retreats,
    meals: data.retreatMeals,
    items: data.retreatMealItems,
    recipes: data.recipes,
  });
  const progress = current ? retreatDayProgress(current, today) : null;
  const nextMeal = current ? nextRetreatMeal(current, data.retreatMeals, today) : null;
  const nextCount = current && nextMeal ? mealHeadcount(current, nextMeal) : null;
  const chips = current ? dietaryChips(current) : [];

  return (
    <Page>
      <PageHead title={formatDate(today)}>
        {practice ? (
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (data.retreats.length > 0 && !window.confirm('Replace the practice notebook with the sample retreat?')) return;
              void kitchen.loadSamplePractice();
            }}
          >
            Load sample retreat
          </button>
        ) : null}
        {canEdit ? (
          <>
            <a className="btn primary" href={href('/retreats/new')}>
              New retreat
            </a>
            <a className="btn quiet" href={href('/recipes/new')}>
              Add a recipe
            </a>
          </>
        ) : null}
      </PageHead>

      {loading && data.retreats.length === 0 ? <p className="lede">Opening the kitchen book…</p> : null}
      {reminders.map((reminder) => (
        <Notice key={reminder.text} tone="warn">
          {reminder.text}
        </Notice>
      ))}

      {current && progress ? (
        <section className="today-banner">
          <p className="today-kicker">Today</p>
          <h2>
            <a href={href(`/retreats/${current.id}`)}>{current.name}</a>
          </h2>
          <p className="today-day">
            Day {progress.day} of {progress.of}
          </p>
          <p className="today-feed">{retreatHeadcount(current)} to feed</p>
          {chips.length > 0 ? (
            <p className="today-diets">
              {chips.map((chip) => (
                <span key={chip.label}>
                  {chip.count} {chip.label}
                </span>
              ))}
            </p>
          ) : null}
          {nextMeal && nextCount ? (
            <div className="today-next">
              <div>
                <p className="today-kicker">Next meal</p>
                <p className="today-meal-name">{nextMeal.name || mealSlotLabel(nextMeal.mealSlot)}</p>
                <p>
                  {mealSlotLabel(nextMeal.mealSlot)} · {serveTime(current, nextMeal.mealSlot, nextMeal)} · {nextCount.total} to feed
                </p>
              </div>
              <button type="button" className="btn" onClick={() => openMealBoard(current.id, nextMeal.id)}>
                Open meal prep
              </button>
            </div>
          ) : (
            <p>No more meals left on this retreat.</p>
          )}
        </section>
      ) : null}

      {!loading && !current && comingUp.length === 0 ? (
        <Empty>
          <p>No upcoming retreats yet.</p>
          {practice ? (
            <button type="button" className="btn primary" onClick={() => void kitchen.loadSamplePractice()}>
              Load sample retreat
            </button>
          ) : null}
          {canEdit ? <a className="btn primary" href={href('/retreats/new')}>Plan a retreat</a> : null}
        </Empty>
      ) : null}

      {comingUp.length > 0 ? (
        <section className="stack">
          <h2>Also coming up</h2>
          <ul className="plain-list">
            {comingUp.map((retreat) => (
              <li key={retreat.id}>
                <a href={href(`/retreats/${retreat.id}`)}>
                  <strong>{retreat.name}</strong>
                  <span>
                    {formatDateRange(retreat.startDate, retreat.endDate)} · {retreat.season} {retreat.year}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {board.past.length > 0 ? (
        <details className="earlier-retreats">
          <summary>Earlier retreats</summary>
          <ul className="plain-list">
            {board.past.slice(0, 6).map((retreat) => (
              <li key={retreat.id}>
                <a href={href(`/retreats/${retreat.id}`)}>
                  <strong>{retreat.name}</strong>
                  <span>
                    {formatDateRange(retreat.startDate, retreat.endDate)} · {menuLabel(retreat.id, data.retreatMeals)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Page>
  );
}
