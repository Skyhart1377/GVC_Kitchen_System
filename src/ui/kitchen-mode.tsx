/**
 * Big-type service view for a phone or tablet.
 * Checks live in this browser only. The desktop keeps the normal retreat view.
 */

import { useEffect, useState } from 'react';
import { dishRoleLabel, mealSlotLabel } from '../domain/catalog';
import { formatDate } from '../domain/dates';
import { presentMeal } from '../domain/archive';
import { displaySteps, isPlaceholderRecipe } from '../domain/steps';
import { mealsOnDate, scheduledDates } from '../domain/menu';
import { href } from './router';
import { useKitchen } from './kitchen';
import { Page, PageHead } from './widgets';

function storageKey(retreatId: string): string {
  return `gvc.kitchen-checks.${retreatId}`;
}

export function usePhoneOrTablet(): boolean {
  const query = '(max-width: 1024px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setNarrow(media.matches);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);
  return narrow;
}

export function KitchenMode({ id }: { id: string }) {
  const kitchen = useKitchen();
  const retreat = kitchen.data.retreats.find((item) => item.id === id);
  const [checks, setChecks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(id));
      setChecks(raw ? (JSON.parse(raw) as Record<string, boolean>) : {});
    } catch {
      setChecks({});
    }
  }, [id]);

  function toggle(key: string) {
    setChecks((current) => {
      const next = { ...current, [key]: !current[key] };
      localStorage.setItem(storageKey(id), JSON.stringify(next));
      return next;
    });
  }

  if (!retreat) {
    return (
      <Page narrow>
        <PageHead title="Retreat not found" />
      </Page>
    );
  }

  const meals = kitchen.data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const dates = scheduledDates(meals);

  return (
    <Page>
      <div className="kitchen-mode">
        <PageHead title={retreat.name} lede="Kitchen mode. Tap a line when it is done. These checks stay on this phone.">
          <a className="btn quiet" href={href(`/retreats/${retreat.id}`)}>
            Normal view
          </a>
        </PageHead>
        {dates.map((date) => (
          <section key={date} className="day-block">
            <h2>{formatDate(date)}</h2>
            {mealsOnDate(meals, date).map((meal) => {
              const presented = presentMeal(kitchen.data, retreat, meal);
              return (
                <article key={meal.id} className={`meal slot-${meal.mealSlot}`}>
                  <h3>
                    {mealSlotLabel(meal.mealSlot)} · {meal.name || 'Meal'}
                  </h3>
                  {kitchen.data.mealTasks
                    .filter((task) => task.retreatMealId === meal.id)
                    .sort((a, b) => a.sortOrder - b.sortOrder)
                    .map((task) => {
                      const key = `${meal.id}:task:${task.id}`;
                      return (
                        <label key={task.id} className="check kitchen-check">
                          <input type="checkbox" checked={Boolean(checks[key])} onChange={() => toggle(key)} />
                          <span>{task.task}</span>
                        </label>
                      );
                    })}
                  <p className="stat">
                    {presented.people} to feed
                    <span>
                      {presented.guests} guests + {presented.staff} staff
                    </span>
                  </p>
                  {presented.dishes.map((dish) => (
                    <section key={`${meal.id}:${dish.view.id}:${dish.role}`}>
                      <h3>
                        {dish.view.name} {dish.view.estimated ? <span className="badge">Estimated</span> : null}{' '}
                        {isPlaceholderRecipe(kitchen.data.recipes.find((recipe) => recipe.id === dish.view.id)) ? (
                          <span className="tag tag-attention">placeholder</span>
                        ) : null}{' '}
                        <span className="hint">{dishRoleLabel(dish.role)}{dish.portionLabel ? ` · ${dish.portionLabel}` : ''}</span>
                      </h3>
                      {dish.ovenNote ? <p className="altitude">{dish.ovenNote}</p> : null}
                      {dish.rows.map((row, index) => {
                        const key = `${meal.id}:${dish.view.id}:ing:${index}`;
                        return (
                          <label key={key} className="check kitchen-check">
                            <input type="checkbox" checked={Boolean(checks[key])} onChange={() => toggle(key)} />
                            <span>
                              {row.ingredientName} · {row.totalLabel}
                              {row.flag ? <small className="altitude">{row.flag.text}</small> : null}
                            </span>
                          </label>
                        );
                      })}
                      {dish.swaps.map((swap) => (
                        <div key={swap.tag}>
                          <h4>
                            {swap.view.name} <span className="hint">{swap.count} {swap.label}, on top of the full meal</span>
                          </h4>
                          {swap.rows.map((row, index) => {
                            const key = `${meal.id}:${swap.view.id}:${swap.tag}:${index}`;
                            return (
                              <label key={key} className="check kitchen-check">
                                <input type="checkbox" checked={Boolean(checks[key])} onChange={() => toggle(key)} />
                                <span>
                                  {row.ingredientName} · {row.totalLabel}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      ))}
                      {(displaySteps(kitchen.data, dish.view.id, dish.view.instructions).length > 0
                        ? displaySteps(kitchen.data, dish.view.id, dish.view.instructions)
                        : ['No steps yet']
                      ).map((step, index) => {
                          const key = `${meal.id}:${dish.view.id}:step:${index}`;
                          return (
                            <label key={key} className="check kitchen-check">
                              <input type="checkbox" checked={Boolean(checks[key])} onChange={() => toggle(key)} />
                              <span>{step}</span>
                            </label>
                          );
                        })}
                    </section>
                  ))}
                </article>
              );
            })}
          </section>
        ))}
      </div>
    </Page>
  );
}
