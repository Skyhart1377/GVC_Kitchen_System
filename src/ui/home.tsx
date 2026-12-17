/** The front page: what is happening now, and the next retreats after that. */

import { href } from './router';
import { useKitchen } from './kitchen';
import { formatDateRange } from '../domain/dates';
import { isArchived } from '../domain/archive';
import { homeBoard, menuLabel, retreatTiming } from '../domain/home';
import { dietaryChips, retreatHeadcount } from '../domain/scaling';
import { todayISO } from '../domain/dates';
import { prepReminders } from '../domain/phase1';
import { Empty, Notice, Page, PageHead } from './widgets';

export function HomeScreen() {
  const { data, canEdit, loading } = useKitchen();
  const today = todayISO();
  const board = homeBoard(data.retreats, today);
  const reminders = prepReminders({
    today,
    retreats: data.retreats,
    meals: data.retreatMeals,
    items: data.retreatMealItems,
    recipes: data.recipes,
  });

  return (
    <Page>
      <PageHead
        title="Now and next"
        lede="Retreats that are underway or coming up. Open one to see only the meals that are actually planned."
      >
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

      {!loading && board.featured.length === 0 && board.later.length === 0 ? (
        <Empty>
          <p>No upcoming retreats yet.</p>
          {canEdit ? <a className="btn primary" href={href('/retreats/new')}>Plan a retreat</a> : null}
        </Empty>
      ) : null}

      <div className="home-grid">
        {board.featured.map((retreat) => {
          const timing = retreatTiming(retreat, today);
          const chips = dietaryChips(retreat);
          return (
            <a key={retreat.id} className="card feature-card" href={href(`/retreats/${retreat.id}`)}>
              <p className="eyebrow">{timing === 'current' ? 'In progress' : `${retreat.season} ${retreat.year}`}</p>
              <h2>
                {retreat.name}
                {isArchived(retreat) ? ' · Archived' : ''}
              </h2>
              <p>{formatDateRange(retreat.startDate, retreat.endDate)}</p>
              <p className="stat">
                {retreatHeadcount(retreat)} to feed
                <span>
                  {retreat.guestCount} guests + {retreat.staffCount} staff
                </span>
              </p>
              <p>{menuLabel(retreat.id, data.retreatMeals)}</p>
              {chips.length > 0 ? (
                <p className="chips">
                  {chips.map((chip) => (
                    <span key={chip.label} className="chip">
                      {chip.count} {chip.label}
                    </span>
                  ))}
                </p>
              ) : (
                <p className="hint">No dietary counts entered yet.</p>
              )}
            </a>
          );
        })}
      </div>

      {board.later.length > 0 ? (
        <section className="stack">
          <h2>Also coming up</h2>
          <ul className="plain-list">
            {board.later.map((retreat) => (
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
        <section className="stack">
          <h2>Earlier retreats</h2>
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
        </section>
      ) : null}
    </Page>
  );
}
