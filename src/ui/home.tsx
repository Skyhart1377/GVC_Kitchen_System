/** The front page: what is happening now, and the next retreats after that. */

import { href } from './router';
import { useKitchen } from './kitchen';
import { formatDateRange } from '../domain/dates';
import { homeBoard, menuLabel, retreatTiming } from '../domain/home';
import { retreatHeadcount } from '../domain/scaling';
import { todayISO } from '../domain/dates';
import { prepReminders } from '../domain/phase1';
import { usePageQuery } from './search';
import { SmallTile, TileGrid } from './tiles';
import { Empty, Notice, Page, PageHead } from './widgets';

export function HomeScreen() {
  const { data, canEdit, loading } = useKitchen();
  const today = todayISO();
  const query = usePageQuery().trim().toLowerCase();
  const visible = query ? data.retreats.filter((retreat) => retreat.name.toLowerCase().includes(query)) : data.retreats;
  const board = homeBoard(visible, today);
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

      {board.featured.length > 0 ? <TileGrid>
        {board.featured.map((retreat) => {
          const timing = retreatTiming(retreat, today);
          return (
            <SmallTile
              key={retreat.id}
              href={href(`/retreats/${retreat.id}`)}
              name={retreat.name}
              attention={timing === 'current'}
              tags={[
                { text: timing === 'current' ? 'Today' : `${retreat.season} ${retreat.year}`.trim() || 'Retreat', tone: timing === 'current' ? 'tag-attention' : '' },
                { text: `${retreatHeadcount(retreat)} to feed` },
              ]}
            />
          );
        })}
      </TileGrid> : null}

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
