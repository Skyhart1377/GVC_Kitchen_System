/**
 * One retreat, only the days that have meals. Each cell shows the food and
 * the meal total. Adult, youth, staff, and dietary numbers live on the side card.
 */

import { mealSlotLabel } from '../domain/catalog';
import { countStack, dailyMealTotals, daysWithMeals, drinksForMeal, mealCellTotal, retreatDays, serveTime } from '../domain/calendar';
import { monthDay, spanTooLong, todayISO, weekdayShort } from '../domain/dates';
import { mealsOnDate } from '../domain/menu';
import type { Retreat, RetreatMeal } from '../domain/models';
import { dietaryChips } from '../domain/scaling';
import { href } from './router';
import { useKitchen } from './kitchen';
import { dietTone } from './tiles';

export function RetreatCalendar({ retreat, query }: { retreat: Retreat; query: string }) {
  const { data } = useKitchen();
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const dates = daysWithMeals(retreatDays(retreat), meals);
  const today = todayISO();
  const needle = query.trim().toLowerCase();
  const totals = dailyMealTotals(retreat, meals, dates);
  const chips = dietaryChips(retreat);
  const head = countStack(retreat);
  const staffRows = [
    ['Volunteers', retreat.volunteerCount],
    ['Bridge students', retreat.bridgeStudentCount],
    ['Summer staff', retreat.summerStaffCount],
    ['Full-time staff', retreat.fullTimeStaffCount],
    ['Full-timer kids', retreat.fullTimerKidsCount],
  ] as const;

  return (
    <div className="calendar-layout">
      <div className="cal-scroll">
        {retreatDays(retreat).length === 0 ? <p className="hint">Add a start and end date to see the days.</p> : null}
        {retreatDays(retreat).length > 0 && dates.length === 0 ? <p className="hint">No meals are planned yet. Days with no meals stay hidden.</p> : null}
        {dates.length > 0 ? (
          <div className="cal-grid" style={{ gridTemplateColumns: `7.4rem repeat(${dates.length}, minmax(9.2rem, 1fr))` }}>
            <AllDayDrinksCorner retreat={retreat} />
            {dates.map((date) => (
              <div key={date} className={date === today ? 'cal-head is-today' : 'cal-head'}>
                <strong>{weekdayShort(date)}</strong>
                <span>{monthDay(date)}</span>
              </div>
            ))}
            {(['breakfast', 'lunch', 'dinner', 'snack'] as const).map((slot) => (
              <SlotRow key={slot} slot={slot} dates={dates} meals={meals} retreat={retreat} today={today} needle={needle} />
            ))}
          </div>
        ) : null}
        {spanTooLong(retreat.startDate, retreat.endDate, 21) ? <p className="hint">Showing the first 21 days. Shorten the dates if this retreat is longer than that.</p> : null}
      </div>
      <aside className="side-panel">
        <section>
          <h2>Headcount</h2>
          <ul className="metric-list">
            <li><span>Adult</span><strong>{head.adult}</strong></li>
            <li><span>Youth</span><strong>{head.youth}</strong></li>
            <li><span>Staff</span><strong>{head.staff}</strong></li>
            <li><span>Total to feed</span><strong>{head.total}</strong></li>
          </ul>
        </section>
        <section>
          <h2>Staff breakdown</h2>
          <ul className="metric-list">
            {staffRows.map(([label, count]) => (
              <li key={label}>
                <span>{label}</span>
                <strong>{count || 0}</strong>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h2>Daily totals</h2>
          {totals.length === 0 ? (
            <p className="hint">No days yet.</p>
          ) : (
            <div className="cal-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Meal</th>
                    {totals.map((day) => (
                      <th key={day.date}>{day.weekday}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <TotalRow label="Breakfast" values={totals.map((day) => day.breakfast)} />
                  <TotalRow label="Lunch" values={totals.map((day) => day.lunch)} />
                  <TotalRow label="Dinner" values={totals.map((day) => day.dinner)} />
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section>
          <h2>Dietary counts</h2>
          {chips.length === 0 ? (
            <p className="hint">No dietary needs</p>
          ) : (
            <ul className="metric-list">
              {chips.map((chip) => (
                <li key={chip.label}>
                  <span className={`tag ${dietTone(chip.label)}`}>{chip.label}</span>
                  <strong>{chip.count}</strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </aside>
    </div>
  );
}

/** Top-left cell of the retreat grid, including the pop-out calendar. */
export function AllDayDrinksCorner({ retreat }: { retreat: Retreat }) {
  const yes = retreat.allDayDrinks === 'yes';
  return (
    <div className="cal-corner">
      <span className="cal-drinks-label">All-day drinks</span>
      {yes ? <span className="drinks-chip is-yes">Yes</span> : <span className="drinks-chip is-no">No</span>}
    </div>
  );
}

function SlotRow({
  slot,
  dates,
  meals,
  retreat,
  today,
  needle,
}: {
  slot: string;
  dates: string[];
  meals: RetreatMeal[];
  retreat: Retreat;
  today: string;
  needle: string;
}) {
  const { data } = useKitchen();
  return (
    <>
      <div className="cal-slot">
        {/* Evening snack has no clock time. Other meals still show theirs. */}
        <strong>{slot === 'snack' ? 'Evening snack' : mealSlotLabel(slot)}</strong>
        {slot === 'snack' ? null : <small>{serveTime(retreat, slot)}</small>}
      </div>
      {dates.map((date) => {
        const inSlot = mealsOnDate(meals, date).filter((meal) => meal.mealSlot === slot);
        const meal = inSlot[0];
        const names = inSlot.flatMap((item) => dishNames(data, item));
        const total = meal ? mealCellTotal(retreat, meal) : null;
        const template = meal?.templateId ? data.mealTemplates.find((entry) => entry.id === meal.templateId)?.drinks ?? '' : '';
        const drinks = meal ? drinksForMeal(meal, template, retreat.allDayDrinks === 'yes') : retreat.allDayDrinks === 'yes' ? 'All-day drinks' : '';
        const haystack = [...names, meal?.name ?? '', drinks].join(' ').toLowerCase();
        const dim = Boolean(needle) && !haystack.includes(needle);
        const lastSlot = slot === 'snack';
        const todayClass = date === today ? (lastSlot ? 'cal-cell is-today is-today-end' : 'cal-cell is-today') : 'cal-cell';
        const chips = dietaryChips(retreat);
        return (
          <div key={`${slot}-${date}`} className={todayClass}>
            <div className={dim ? 'cal-main is-dim' : 'cal-main'}>
              {meal?.name ? (
                <p className="cal-meal-name">
                  <a href={href(`/retreats/${retreat.id}/meals/${meal.id}`)}>{meal.name}</a>
                </p>
              ) : null}
              {total !== null ? <p className="cal-headcount">{total} to feed</p> : null}
              {names.length === 0 ? <p className="hint">—</p> : <ul className="cal-dishes">{names.map((name, index) => <li key={`${name}-${index}`}>{name}</li>)}</ul>}
              {drinks ? <p className="cal-drinks">Drinks: {drinks}</p> : <p className="cal-drinks">Drinks: —</p>}
              {/* Dietary counts are retreat-wide. Every meal shows the same chips. */}
              {meal && chips.length > 0 ? (
                <p className="cal-chips">
                  {chips.map((chip) => (
                    <span key={chip.label} className={`chip ${dietTone(chip.label)}`}>
                      {chip.count} {chip.label}
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
          </div>
        );
      })}
    </>
  );
}

function dishNames(
  data: { retreatMealItems: { retreatMealId: string; recipeId: string; sortOrder: number; isCustom?: string; customLabel?: string }[]; recipes: { id: string; name: string }[] },
  meal: RetreatMeal,
): string[] {
  return data.retreatMealItems
    .filter((item) => item.retreatMealId === meal.id)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((item) => (item.isCustom === 'yes' ? item.customLabel || 'Note' : data.recipes.find((recipe) => recipe.id === item.recipeId)?.name))
    .filter((name): name is string => Boolean(name));
}

function TotalRow({ label, values }: { label: string; values: (number | null)[] }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      {values.map((value, index) => (
        <td key={`${label}-${index}`}>{value === null ? '—' : value}</td>
      ))}
    </tr>
  );
}

