/**
 * Menu as a calendar: days across, meals down.
 * A click opens the right-hand drawer. Guest printing uses the same shape.
 */

import { useMemo, useState } from 'react';
import { MEAL_SLOTS, mealSlotLabel, type MealSlot } from '../domain/catalog';
import { countStack, daysWithMeals } from '../domain/calendar';
import { eachDate, formatDate } from '../domain/dates';
import { viewRecipe } from '../domain/archive';
import { itemsForMeal } from '../domain/menu';
import type { KitchenData, Retreat, RetreatMeal } from '../domain/models';
import { weekContaining } from '../domain/phase1';
import { dietaryChips } from '../domain/scaling';
import { href } from './router';
import { useKitchen } from './kitchen';
import { Drawer } from './drawer';
import { Empty, Page, PageHead } from './widgets';

function shift(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(year || 2027, (month || 1) - 1, day || 1);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function weeksBetween(start: string, end: string): { start: string; end: string }[] {
  if (!start || !end || start > end) return [];
  const weeks: { start: string; end: string }[] = [];
  let cursor = weekContaining(start).start;
  const last = weekContaining(end).start;
  while (cursor <= last) {
    const week = weekContaining(cursor);
    weeks.push(week);
    cursor = shift(week.end, 1);
  }
  return weeks;
}

export function dishLabels(data: KitchenData, retreat: Retreat, mealId: string): string[] {
  return itemsForMeal(data.retreatMealItems, mealId)
    .map((item) => (item.isCustom === 'yes' ? item.customLabel : viewRecipe(data, retreat, item.recipeId)?.name || ''))
    .filter(Boolean);
}

export function CalendarScreen({ id }: { id: string }) {
  const { data } = useKitchen();
  const retreat = data.retreats.find((item) => item.id === id);
  const weeks = useMemo(() => (retreat ? weeksBetween(retreat.startDate, retreat.endDate) : []), [retreat]);
  const [mode, setMode] = useState<'week' | 'month'>('week');
  const [index, setIndex] = useState(0);
  const [openMeal, setOpenMeal] = useState<string | null>(null);
  if (!retreat) {
    return (
      <Page narrow>
        <PageHead title="Retreat not found" />
      </Page>
    );
  }
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const shown = mode === 'month' ? weeks : weeks.slice(Math.min(index, Math.max(weeks.length - 1, 0)), Math.min(index, Math.max(weeks.length - 1, 0)) + 1);
  const slots: MealSlot[] = meals.some((meal) => meal.mealSlot === 'snack') ? [...MEAL_SLOTS] : ['breakfast', 'lunch', 'dinner'];
  const selected = meals.find((meal) => meal.id === openMeal);
  const chips = dietaryChips(retreat);

  return (
    <Page>
      <PageHead title={`${retreat.name} calendar`} lede="Only days with meals are shown. Breakfast, lunch, and dinner run down. Click a meal for the details.">
        <a className="btn quiet" href={href(`/retreats/${retreat.id}`)}>
          Retreat
        </a>
        <a className="btn quiet" href={href(`/retreats/${retreat.id}/guest`)}>
          Guest PDF
        </a>
      </PageHead>
      <div className="toolbar">
        <button type="button" className={mode === 'week' ? 'btn primary small' : 'btn small'} onClick={() => setMode('week')}>
          Week
        </button>
        <button type="button" className={mode === 'month' ? 'btn primary small' : 'btn small'} onClick={() => setMode('month')}>
          Month
        </button>
        {mode === 'week' && weeks.length > 1 ? (
          <>
            <button type="button" className="btn small" disabled={index <= 0} onClick={() => setIndex((value) => Math.max(0, value - 1))}>
              Previous week
            </button>
            <button type="button" className="btn small" disabled={index >= weeks.length - 1} onClick={() => setIndex((value) => Math.min(weeks.length - 1, value + 1))}>
              Next week
            </button>
          </>
        ) : null}
      </div>
      {weeks.length === 0 ? (
        <Empty>
          <p>Set the retreat dates to see the calendar.</p>
        </Empty>
      ) : (
        shown.map((week) => {
          const days = daysWithMeals(eachDate(week.start, week.end), meals);
          if (days.length === 0) return null;
          return (
            <WeekGrid
              key={week.start}
              days={days}
              slots={slots}
              meals={meals}
              retreat={retreat}
              labels={(mealId) => dishLabels(data, retreat, mealId)}
              onOpen={setOpenMeal}
            />
          );
        })
      )}
      {chips.length > 0 ? (
        <p className="chips">
          {chips.map((chip) => (
            <span key={chip.label} className="chip">
              {chip.count} {chip.label}
            </span>
          ))}
        </p>
      ) : (
        <p className="hint">No dietary needs</p>
      )}
      {selected ? (
        <Drawer title={selected.name || mealSlotLabel(selected.mealSlot)} onClose={() => setOpenMeal(null)}>
          <p>
            {formatDate(selected.date)} · {mealSlotLabel(selected.mealSlot)}
            {selected.serveTime ? ` · serve ${selected.serveTime}` : ''}
          </p>
          <ul>
            {dishLabels(data, retreat, selected.id).map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
          <div className="row-actions">
            <a className="btn primary" href={href(`/retreats/${retreat.id}/edit`)}>
              Edit menu
            </a>
            <button
              type="button"
              className="btn"
              onClick={() => {
                const url = `${window.location.pathname}${window.location.search}#/retreats/${retreat.id}/board/${selected.id}`;
                window.open(url, 'gvc-meal-board', 'popup,width=900,height=1400');
              }}
            >
              Pop out meal plan
            </button>
          </div>
        </Drawer>
      ) : null}
    </Page>
  );
}

export function WeekGrid({
  days,
  slots,
  meals,
  labels,
  onOpen,
  retreat,
}: {
  days: string[];
  slots: readonly string[];
  meals: { id: string; date: string; mealSlot: string; name: string; guestOverride?: string; staffOverride?: string }[];
  labels: (mealId: string) => string[];
  onOpen?: (mealId: string) => void;
  retreat?: Retreat;
}) {
  const columns = { gridTemplateColumns: `6.2rem repeat(${Math.max(days.length, 1)}, minmax(0, 1fr))` };
  return (
    <div className="week-cal">
      <div className="week-cal-head" style={columns}>
        <span />
        {days.map((day) => (
          <strong key={day}>{formatDate(day).replace(/,?\s*\d{4}$/, '')}</strong>
        ))}
      </div>
      {slots.map((slot) => (
        <div key={slot} className="week-cal-row" style={columns}>
          <strong>{mealSlotLabel(slot)}</strong>
          {days.map((day) => {
            const meal = meals.find((item) => item.date === day && item.mealSlot === slot);
            const names = meal ? labels(meal.id) : [];
            const stack = retreat && meal ? countStack(retreat, meal as RetreatMeal) : null;
            return (
              <div key={day} className="week-cal-cell">
                {meal && onOpen ? (
                  <button type="button" onClick={() => onOpen(meal.id)}>
                    <span>{names.join(', ') || meal.name || 'Meal'}</span>
                  </button>
                ) : (
                  <span>{names.join(', ')}</span>
                )}
                {stack ? (
                  <dl className="count-stack">
                    <div><dt>Adult</dt><dd>{stack.adult}</dd></div>
                    <div><dt>Youth</dt><dd>{stack.youth}</dd></div>
                    <div><dt>Staff</dt><dd>{stack.staff}</dd></div>
                    <div className="total"><dt>Total</dt><dd>{stack.total}</dd></div>
                  </dl>
                ) : null}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
