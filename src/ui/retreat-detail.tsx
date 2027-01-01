/**
 * View mode shows only days and meals that have food on them.
 * Edit mode opens the full day/slot grid and a side panel for headcount.
 * Scaled amounts always use guests + staff. Dietary counts are not removed.
 * A side swap writes a new recipe id on this retreat's meal item only.
 */

import { useEffect, useRef, useState } from 'react';
import { DISH_ROLES, dishRoleLabel, MEAL_SLOTS, mealSlotLabel } from '../domain/catalog';
import { dateOrderProblem, formatDate, formatDateRange, suggestSeasonYear } from '../domain/dates';
import { editDates, editRangeTooLong, extraDish, itemsForMeal, mealFromRecipe, mealFromTemplate, mealsOnDate, swapMealItem } from '../domain/menu';
import type { Recipe, Retreat, RetreatMeal, RetreatMealItem } from '../domain/models';
import { isArchived, planClone, presentMeal } from '../domain/archive';
import { DIETARY_ONLY_TAGS, portionForDish } from '../domain/diet';
import { backwardsTimeline, laterToday, lineCost, varietyWarnings } from '../domain/phase1';
import { dietaryChips, mealHeadcount, retreatHeadcount } from '../domain/scaling';
import { validateRetreat } from '../domain/validate';
import { createId } from '../data/ids';
import { allDayDrinksLabel } from '../domain/calendar';
import { href, type RetreatView } from './router';
import { usePageQuery } from './search';
import { RetreatCalendar } from './retreat-calendar';
import { BoardPlan, GuestPreview, OrderingPlan, OvenPlan, PrepPlan } from './retreat-plans';
import { dietTone } from './tiles';
import { useKitchen } from './kitchen';
import { RetreatFields } from './retreats';
import { MealSheet } from './meal-sheet';
import { usePhoneOrTablet } from './kitchen-mode';
import { openMealBoard } from './popout';
import { byName, ConfirmButton, Empty, errorText, Field, Notice, onSubmit, Page, PageHead } from './widgets';

export function RetreatDetail({ id, editing, view }: { id: string; editing: boolean; view: RetreatView }) {
  const kitchen = useKitchen();
  const retreat = kitchen.data.retreats.find((item) => item.id === id);
  if (!retreat) {
    return (
      <Page narrow>
        <PageHead title="Retreat not found" />
        <a href={href('/retreats')}>Back to retreats</a>
      </Page>
    );
  }
  if (!editing || !kitchen.canEdit || isArchived(retreat)) return <RetreatView retreat={retreat} view={view} />;
  return <RetreatEdit key={retreat.id} retreat={retreat} />;
}

function detailsKey(retreat: Retreat): string {
  return JSON.stringify({ ...retreat, createdAt: '', updatedAt: '' });
}

function HeadcountLine({ retreat, meal }: { retreat: Retreat; meal?: RetreatMeal }) {
  const count = meal ? mealHeadcount(retreat, meal) : { guests: retreat.guestCount, staff: retreat.staffCount, total: retreatHeadcount(retreat), overridden: false };
  return (
    <p className="stat">
      {count.total} to feed
      <span>
        {count.guests} guests + {count.staff} staff{count.overridden ? ' for this meal' : ''}
      </span>
    </p>
  );
}

function ScaledDishes({ retreat, meal }: { retreat: Retreat; meal: RetreatMeal }) {
  const { data } = useKitchen();
  const presented = presentMeal(data, retreat, meal);
  if (presented.dishes.length === 0) return <p className="hint">No dishes on this meal yet.</p>;
  return <MealSheet presented={presented} />;
}

function RetreatView({ retreat, view }: { retreat: Retreat; view: RetreatView }) {
  const kitchen = useKitchen();
  const { canEdit } = kitchen;
  const chips = dietaryChips(retreat);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmArchive, setConfirmArchive] = useState(false);
  const narrow = usePhoneOrTablet();
  const archived = isArchived(retreat);
  const query = usePageQuery();
  if (view === 'board') return <BoardPlan retreat={retreat} />;

  async function archive() {
    setBusy(true);
    setError(null);
    try {
      await kitchen.archiveRetreat(retreat);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <PageHead
        title={retreat.name}
        lede={`${retreat.eventType ? `${retreat.eventType} · ` : ''}${retreat.season} ${retreat.year} · ${formatDateRange(retreat.startDate, retreat.endDate)} · All-day drinks: ${allDayDrinksLabel(retreat.allDayDrinks)}`}
      />
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {archived ? (
        <Notice>Archived {formatDate(retreat.archivedAt.slice(0, 10), false)}. This copy is frozen. Later recipe edits will not change it.</Notice>
      ) : (
        <p className="hint">
          Dietary counts stay inside the guest total. The kitchen plans the full meal, not a smaller one.
          {retreat.gfDfCount > 0 ? ' People who are both gluten-free and dairy-free are included on each of those lines.' : ''}
        </p>
      )}
      <HeadcountLine retreat={retreat} />
      <RetreatInsights retreat={retreat} />
      <RetreatViews
        id={retreat.id}
        view={view}
        canEdit={canEdit}
        archived={archived}
        narrow={narrow}
        onAskArchive={() => setConfirmArchive(true)}
      />
      {confirmArchive && canEdit && !archived ? (
        <span className="confirm">
          <span>Freeze this retreat? Later recipe edits will not change it.</span>
          <button type="button" className="btn small" disabled={busy} onClick={() => void archive()}>
            {busy ? 'Archiving…' : 'Yes, archive'}
          </button>
          <button type="button" className="btn quiet small" onClick={() => setConfirmArchive(false)}>
            Cancel
          </button>
        </span>
      ) : null}
      {view === 'calendar' ? <RetreatCalendar retreat={retreat} query={query} /> : null}
      {view === 'prep' || view === 'oven' ? (
        <>
          <PrepPlan retreat={retreat} />
          <section className="stack">
            <h2>Oven plan</h2>
            <OvenPlan retreat={retreat} />
          </section>
        </>
      ) : null}
      {view === 'ordering' ? <OrderingPlan retreat={retreat} /> : null}
      {view === 'guest' ? <GuestPreview retreat={retreat} /> : null}
      {view !== 'calendar' && chips.length > 0 ? (
        <p className="chips">
          {chips.map((chip) => (
            <span key={chip.label} className={`chip ${dietTone(chip.label)}`}>
              {chip.count} {chip.label}
            </span>
          ))}
        </p>
      ) : null}
      {view === 'prep' && retreat.notes ? <p>{retreat.notes}</p> : null}
    </Page>
  );
}

const RETREAT_VIEWS: { id: RetreatView; label: string }[] = [
  { id: 'calendar', label: 'Calendar' },
  { id: 'prep', label: 'Prep plan' },
  { id: 'ordering', label: 'Ordering' },
  { id: 'guest', label: 'Guest PDF' },
  { id: 'board', label: 'Pop-out' },
];

function RetreatViews({
  id,
  view,
  canEdit,
  archived,
  narrow,
  onAskArchive,
}: {
  id: string;
  view: RetreatView;
  canEdit: boolean;
  archived: boolean;
  narrow: boolean;
  onAskArchive: () => void;
}) {
  const kitchen = useKitchen();
  const retreat = kitchen.data.retreats.find((item) => item.id === id);
  const [moreOpen, setMoreOpen] = useState(false);
  const [cloneOpen, setCloneOpen] = useState(false);
  useEffect(() => {
    if (!moreOpen) return undefined;
    function onDoc(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('.more-menu')) setMoreOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [moreOpen]);
  const active = view === 'oven' ? 'prep' : view;
  return (
    <div className="retreat-toolbar">
      <nav className="view-nav" aria-label="Retreat views">
        {RETREAT_VIEWS.map((item) =>
          item.id === 'board' ? (
            <a key={item.id} className="btn small" href={href(`/retreats/${id}/board`)} target="_blank" rel="noopener">
              Pop-out
            </a>
          ) : (
            <a key={item.id} className={item.id === active ? 'btn small primary' : 'btn small'} href={href(item.id === 'calendar' ? `/retreats/${id}` : `/retreats/${id}/${item.id}`)}>
              {item.label}
            </a>
          ),
        )}
      </nav>
      <div className="retreat-toolbar-end">
        {canEdit && !archived ? (
          <a className="btn small primary" href={href(`/retreats/${id}/edit`)}>
            Edit menu
          </a>
        ) : null}
        <div className="more-menu">
          <button type="button" className="btn small" aria-expanded={moreOpen} aria-haspopup="menu" onClick={() => setMoreOpen((open) => !open)}>
            ⋯ More
          </button>
          {moreOpen ? (
            <div className="more-panel" role="menu">
              <p className="more-label">Print</p>
              <a role="menuitem" href={href(`/retreats/${id}/print/guest`)} onClick={() => setMoreOpen(false)}>
                Guest menu
              </a>
              <a role="menuitem" href={href(`/retreats/${id}/print/wall`)} onClick={() => setMoreOpen(false)}>
                Wall menu
              </a>
              <a role="menuitem" href={href(`/retreats/${id}/print/prep`)} onClick={() => setMoreOpen(false)}>
                Prep sheet
              </a>
              {narrow ? (
                <a role="menuitem" href={href(`/retreats/${id}/kitchen`)} onClick={() => setMoreOpen(false)}>
                  Kitchen mode
                </a>
              ) : null}
              {canEdit && retreat ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setCloneOpen(true);
                  }}
                >
                  Copy to new dates
                </button>
              ) : null}
              {canEdit && !archived ? (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onAskArchive();
                  }}
                >
                  Archive retreat
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      {cloneOpen && retreat ? <CloneRetreat source={retreat} startOpen onClose={() => setCloneOpen(false)} /> : null}
    </div>
  );
}

function RetreatEdit({ retreat }: { retreat: Retreat }) {
  const kitchen = useKitchen();
  const [draft, setDraft] = useState(retreat);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Ignore timestamps so a save, which refreshes updatedAt, does not look unsaved.
  const dirty = detailsKey(draft) !== detailsKey(retreat);
  const meals = kitchen.data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const dates = editDates(retreat);
  const tooLong = editRangeTooLong(retreat);

  async function saveDetails() {
    const problem = validateRetreat(draft);
    if (problem) {
      setError(problem);
      return;
    }
    const cleaned: Retreat = {
      ...draft,
      name: draft.name.trim(),
      notes: draft.notes.trim(),
      year: draft.year.trim(),
      otherDietaryLabel: draft.otherDietaryLabel.trim(),
    };
    setDraft(cleaned);
    setBusy(true);
    setError(null);
    try {
      await kitchen.saveRetreat(cleaned);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  const saving = useRef(false);

  async function run(work: () => Promise<void>) {
    if (saving.current) return;
    saving.current = true;
    setError(null);
    try {
      await work();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      saving.current = false;
    }
  }

  return (
    <Page>
      <PageHead title={retreat.name} lede="Edit menu. Empty days and meal slots stay visible so you can fill them.">
        <a className="btn quiet" href={href(`/retreats/${retreat.id}`)}>
          View menu
        </a>
      </PageHead>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {dateOrderProblem(retreat.startDate, retreat.endDate) ? <Notice tone="warn">The end date is before the start date.</Notice> : null}
      {tooLong ? <Notice tone="warn">This date range is longer than 45 days, so the grid shows the first 45. Shorten it in the side panel if that was a typo.</Notice> : null}
      <div className="editor-layout">
        <div className="day-column">
          {dates.length === 0 ? <Empty><p>Add a start and end date in the side panel.</p></Empty> : null}
          {dates.map((date) => (
            <section key={date} className="day-block">
              <h2>{formatDate(date)}</h2>
              {MEAL_SLOTS.map((slot) => {
                const inSlot = mealsOnDate(meals, date).filter((meal) => meal.mealSlot === slot);
                return (
                  <div key={slot} className={`meal slot-${slot}`}>
                    <h3>{mealSlotLabel(slot)}</h3>
                    {inSlot.length === 0 && kitchen.canEdit ? (
                      <SlotAdder
                        onTemplate={(templateId) => run(() => placeTemplate(kitchen, retreat.id, date, slot, templateId))}
                        onRecipe={(recipeId) => run(() => placeRecipe(kitchen, retreat.id, date, slot, recipeId))}
                      />
                    ) : null}
                    {inSlot.map((meal) => (
                      <MealEditor key={meal.id} meal={meal} retreatForCounts={dirty ? draft : retreat} onError={setError} />
                    ))}
                  </div>
                );
              })}
            </section>
          ))}
        </div>
        <details className="counts-panel" open>
          <summary>
            Retreat details
            <span className="hint">{retreatHeadcount(draft)} to feed</span>
          </summary>
          <form className="stack" onSubmit={onSubmit(saveDetails)}>
            <p className="stat">
              {retreatHeadcount(draft)} to feed
              <span>
                {draft.guestCount} guests + {draft.staffCount} staff
              </span>
            </p>
            <RetreatFields value={draft} onChange={setDraft} />
            {kitchen.canEdit ? (
              <button className="btn primary" type="submit" disabled={busy || !dirty}>
                {busy ? 'Saving…' : dirty ? 'Save details' : 'Details saved'}
              </button>
            ) : null}
            {dirty ? <p className="hint">Headcount on the grid uses these numbers now. Save to keep them.</p> : null}
            {kitchen.canEdit ? (
              <ConfirmButton
                label="Delete retreat"
                question="Delete this retreat and its meals? Recipes and templates stay."
                onConfirm={() =>
                  run(async () => {
                    await kitchen.deleteRetreat(retreat.id);
                    window.location.hash = '/retreats';
                  })
                }
              />
            ) : null}
          </form>
        </details>
      </div>
    </Page>
  );
}

function SlotAdder({ onTemplate, onRecipe }: { onTemplate: (id: string) => void; onRecipe: (id: string) => void }) {
  const { data } = useKitchen();
  const [kind, setKind] = useState<'template' | 'recipe' | null>(null);
  const [choice, setChoice] = useState('');
  const templates = byName(data.mealTemplates);
  const recipes = byName(data.recipes);

  if (!kind) {
    return (
      <div className="row-actions">
        <button type="button" className="btn small" onClick={() => setKind('template')}>
          From a template
        </button>
        <button type="button" className="btn quiet small" onClick={() => setKind('recipe')}>
          Single recipe
        </button>
      </div>
    );
  }

  const options = kind === 'template' ? templates : recipes;
  return (
    <form
      className="inline-add"
      onSubmit={(event) => {
        event.preventDefault();
        if (!choice) return;
        if (kind === 'template') onTemplate(choice);
        else onRecipe(choice);
        setKind(null);
        setChoice('');
      }}
    >
      <select aria-label={kind === 'template' ? 'Meal template' : 'Recipe'} value={choice} onChange={(event) => setChoice(event.target.value)} required>
        <option value="">Choose…</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.name}
          </option>
        ))}
      </select>
      <button className="btn small primary" type="submit" disabled={options.length === 0}>
        Add
      </button>
      <button className="btn quiet small" type="button" onClick={() => setKind(null)}>
        Cancel
      </button>
      {options.length === 0 ? <p className="hint">{kind === 'template' ? 'Add a meal template first.' : 'Add a recipe first.'}</p> : null}
    </form>
  );
}

function MealEditor({ meal, retreatForCounts, onError }: { meal: RetreatMeal; retreatForCounts: Retreat; onError: (message: string | null) => void }) {
  const kitchen = useKitchen();
  const items = itemsForMeal(kitchen.data.retreatMealItems, meal.id);
  const recipes = byName(kitchen.data.recipes);
  const count = mealHeadcount(retreatForCounts, meal);
  const [open, setOpen] = useState(false);
  const [guestOverride, setGuestOverride] = useState(meal.guestOverride);
  const [staffOverride, setStaffOverride] = useState(meal.staffOverride);
  const [drinks, setDrinks] = useState(meal.drinks);
  const template = kitchen.data.mealTemplates.find((item) => item.id === meal.templateId);
  const [serveTime, setServeTime] = useState(meal.serveTime);
  const [customLabel, setCustomLabel] = useState('');
  const [task, setTask] = useState('');
  const tasks = kitchen.data.mealTasks.filter((item) => item.retreatMealId === meal.id).sort((a, b) => a.sortOrder - b.sortOrder);

  useEffect(() => {
    setGuestOverride(meal.guestOverride);
    setStaffOverride(meal.staffOverride);
    setServeTime(meal.serveTime);
    setDrinks(meal.drinks);
  }, [meal.guestOverride, meal.staffOverride, meal.serveTime, meal.drinks]);

  async function saveItems(nextMeal: RetreatMeal, nextItems: RetreatMealItem[]) {
    try {
      await kitchen.saveMeal(nextMeal, nextItems);
      onError(null);
    } catch (caught) {
      onError(errorText(caught));
    }
  }

  function recipeName(id: string): string {
    return recipes.find((recipe) => recipe.id === id)?.name ?? 'Missing recipe';
  }

  return (
    <div className="meal-body">
      <p>
        <strong>{meal.name}</strong>
      </p>
      <p className="hint">
        {template ? `Follows the ${template.name} template. Changes here stay on this retreat.` : 'This meal is only on this retreat.'} {count.total} to feed ({count.guests} guests + {count.staff} staff).
      </p>
      <ul className="dish-edit">
        {items.map((item) => (
          <li key={item.id}>
            <span className="hint">{dishRoleLabel(item.role)}</span>
            {item.isCustom === 'yes' ? <strong>{item.customLabel || 'Note'}</strong> : null}
            {item.isCustom === 'yes' ? null : (
            <select
              aria-label={`Swap ${dishRoleLabel(item.role)}`}
              value={item.recipeId}
              disabled={!kitchen.canEdit}
              onChange={(event) => {
                const swapped = items.map((row) => (row.id === item.id ? swapMealItem(row, event.target.value) : row));
                const single = !meal.templateId && swapped.length === 1;
                const only = swapped[0];
                const name = single && only ? recipeName(only.recipeId) : meal.name;
                void saveItems({ ...meal, name, guestOverride, staffOverride }, swapped);
              }}
            >
              {recipes.map((recipe) => (
                <option key={recipe.id} value={recipe.id}>
                  {recipe.name}
                </option>
              ))}
              {!recipes.some((recipe) => recipe.id === item.recipeId) ? <option value={item.recipeId}>Missing recipe</option> : null}
            </select>
            )}
            <select
              aria-label="Who this dish feeds"
              value={item.dietaryTag}
              disabled={!kitchen.canEdit}
              onChange={(event) => {
                const next = items.map((row) => (row.id === item.id ? { ...row, dietaryTag: event.target.value } : row));
                void saveItems(meal, next);
              }}
            >
              <option value="">Everyone</option>
              {DIETARY_ONLY_TAGS.map(([tag, label]) => (
                <option key={tag} value={tag}>
                  {label} only
                </option>
              ))}
            </select>
            {item.swappedFromRecipeId ? <span className="hint">Swapped from {recipeName(item.swappedFromRecipeId)}</span> : null}
            {kitchen.canEdit ? (
              <button
                type="button"
                className="btn quiet small"
                onClick={() => {
                  const remaining = items.filter((row) => row.id !== item.id);
                  if (remaining.length === 0) void kitchen.deleteMeal(meal.id).catch((caught: unknown) => onError(errorText(caught)));
                  else void saveItems(meal, remaining);
                }}
              >
                Remove
              </button>
            ) : null}
          </li>
        ))}
      </ul>
      {kitchen.canEdit ? (
        <AddDish
          recipes={recipes}
          onAdd={(recipe, role) => {
            const dish = extraDish({ mealId: meal.id, recipe, role, sortOrder: (items.length + 1) * 10, newId: createId });
            void saveItems(meal, [...items, dish]);
          }}
        />
      ) : null}
      {kitchen.canEdit ? (
        <form
          className="inline-add"
          onSubmit={(event) => {
            event.preventDefault();
            const label = customLabel.trim();
            if (!label) return;
            void saveItems(meal, [
              ...items,
              {
                id: createId('rmi'),
                retreatMealId: meal.id,
                recipeId: '',
                role: 'other',
                sortOrder: (items.length + 1) * 10,
                sourceTemplateId: '',
                sourceTemplateItemId: '',
                swappedFromRecipeId: '',
                notes: '',
                dietaryTag: '',
                isCustom: 'yes',
                customLabel: label,
              },
            ]);
            setCustomLabel('');
          }}
        >
          <input aria-label="One-off item" value={customLabel} placeholder="One-off item, such as a birthday cake" onChange={(event) => setCustomLabel(event.target.value)} />
          <button className="btn small" type="submit">
            Add one-off
          </button>
        </form>
      ) : null}
      <MealClock meal={meal} retreat={retreatForCounts} serveTime={serveTime} onServeTime={setServeTime} onSave={() => void saveItems({ ...meal, serveTime, guestOverride, staffOverride }, items)} />
      <div className="row-actions">
        <button type="button" className="btn small" onClick={() => openMealBoard(meal.retreatId, meal.id)}>
          Pop out meal plan
        </button>
      </div>
      <ul className="plain-list">
        {tasks.map((item) => (
          <li key={item.id}>
            <span>{item.task}</span>
          </li>
        ))}
      </ul>
      {kitchen.canEdit ? (
        <form
          className="inline-add"
          onSubmit={(event) => {
            event.preventDefault();
            const text = task.trim();
            if (!text) return;
            void kitchen
              .saveMealTasks(meal.id, [...tasks, { id: createId('tsk'), retreatMealId: meal.id, task: text, sortOrder: (tasks.length + 1) * 10 }])
              .then(() => setTask(''))
              .catch((caught: unknown) => onError(errorText(caught)));
          }}
        >
          <input aria-label="Helper task" value={task} placeholder="Helper task" onChange={(event) => setTask(event.target.value)} />
          <button className="btn small" type="submit">
            Add task
          </button>
        </form>
      ) : null}
      <div className="form-grid">
        <label className="field">
          <span>Guests this meal</span>
          <input
            inputMode="numeric"
            value={guestOverride}
            placeholder={String(retreatForCounts.guestCount)}
            onChange={(event) => setGuestOverride(event.target.value.replace(/[^\d]/g, ''))}
            onBlur={() => {
              if (guestOverride !== meal.guestOverride) void saveItems({ ...meal, guestOverride, staffOverride }, items);
            }}
          />
          <small className="hint">Blank uses the retreat guest count.</small>
        </label>
        <label className="field">
          <span>Staff this meal</span>
          <input
            inputMode="numeric"
            value={staffOverride}
            placeholder={String(retreatForCounts.staffCount)}
            onChange={(event) => setStaffOverride(event.target.value.replace(/[^\d]/g, ''))}
            onBlur={() => {
              if (staffOverride !== meal.staffOverride) void saveItems({ ...meal, guestOverride, staffOverride }, items);
            }}
          />
          <small className="hint">Blank uses the retreat staff count.</small>
        </label>
        <label className="field">
          <span>Drinks</span>
          <input value={drinks} placeholder={template?.drinks || 'Coffee, lemonade'} onChange={(event) => setDrinks(event.target.value)} onBlur={() => {
            if (drinks !== meal.drinks) void saveItems({ ...meal, guestOverride, staffOverride, serveTime, drinks }, items);
          }} />
        </label>
      </div>
      <button type="button" className="btn quiet small" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        {open ? 'Hide scaled amounts' : 'Show scaled amounts'}
      </button>
      {open ? <ScaledDishes retreat={retreatForCounts} meal={{ ...meal, guestOverride, staffOverride }} /> : null}
      {kitchen.canEdit ? (
        <button type="button" className="btn danger small" onClick={() => void kitchen.deleteMeal(meal.id).catch((caught: unknown) => onError(errorText(caught)))}>
          Remove this meal
        </button>
      ) : null}
    </div>
  );
}

function MealClock({
  meal,
  retreat,
  serveTime,
  onServeTime,
  onSave,
}: {
  meal: RetreatMeal;
  retreat: Retreat;
  serveTime: string;
  onServeTime: (value: string) => void;
  onSave: () => void;
}) {
  const { data } = useKitchen();
  const presented = presentMeal(data, retreat, { ...meal, serveTime });
  const timeline = backwardsTimeline(
    serveTime,
    presented.dishes.map((dish) => ({ name: dish.view.name, cookMinutes: dish.view.cookMinutes, warmHold: dish.view.ovenFan === 'low' })),
  );
  const dayMeals = data.retreatMeals.filter((item) => item.retreatId === meal.retreatId);
  const later = laterToday({
    meal,
    dayMeals,
    items: data.retreatMealItems,
    lines: data.recipeIngredients,
    ingredients: data.ingredients,
    peopleFor: (dayMeal, recipeId) => {
      const item = data.retreatMealItems.find((row) => row.retreatMealId === dayMeal.id && row.recipeId === recipeId);
      const head = mealHeadcount(retreat, dayMeal);
      return portionForDish({ headcount: head.total, dietaryTag: item?.dietaryTag ?? '', recipeId, retreat, swaps: data.recipeSwaps }).people;
    },
  });
  return (
    <div className="stack">
      <label className="field">
        <span>Serve time</span>
        <input type="time" value={serveTime} onChange={(event) => onServeTime(event.target.value)} onBlur={onSave} />
        <small className="hint">The cook timeline counts backward from this time. Warm hold is the low fan.</small>
      </label>
      {timeline.map((step) => (
        <p key={`${step.at}:${step.text}`} className="hint">
          {step.at} · {step.text}
        </p>
      ))}
      {later.map((item) => (
        <p key={item.name} className="hint">
          If there is time, prep {item.laterLabel} more {item.name} for later today.
        </p>
      ))}
    </div>
  );
}

function RetreatInsights({ retreat }: { retreat: Retreat }) {
  const { data } = useKitchen();
  const meals = data.retreatMeals.filter((meal) => meal.retreatId === retreat.id);
  const warnings = varietyWarnings({
    meals,
    items: data.retreatMealItems,
    lines: data.recipeIngredients,
    ingredients: data.ingredients,
  });
  let total = 0;
  let priced = 0;
  const profile = data.groupProfiles.find((item) => item.id === retreat.groupProfileId);
  const proteinFactor = profile && profile.proteinFactor > 0 ? profile.proteinFactor : 1;
  for (const meal of meals) {
    const head = mealHeadcount(retreat, meal);
    for (const item of data.retreatMealItems.filter((row) => row.retreatMealId === meal.id && row.isCustom !== 'yes' && row.recipeId)) {
      const people = portionForDish({
        headcount: head.total,
        dietaryTag: item.dietaryTag,
        recipeId: item.recipeId,
        retreat,
        swaps: data.recipeSwaps,
      }).people;
      for (const line of data.recipeIngredients.filter((row) => row.recipeId === item.recipeId)) {
        const ingredient = data.ingredients.find((food) => food.id === line.ingredientId);
        if (!ingredient) continue;
        const factor = ingredient.foodRole === 'protein' ? proteinFactor : 1;
        const cost = lineCost({
          amount: line.amountPerServing * people * factor,
          unit: line.unit,
          packUnit: ingredient.packUnit,
          casePrice: ingredient.casePrice,
          packSize: ingredient.packSize,
          yieldPercent: line.yieldPercent,
        });
        if (cost !== null) {
          total += cost;
          priced += 1;
        }
      }
    }
  }
  const perGuest = retreat.guestCount > 0 && priced > 0 ? total / retreat.guestCount : null;
  if (warnings.length === 0 && perGuest === null) return null;
  return (
    <div className="stack">
      {warnings.map((warning) => (
        <Notice key={warning} tone="warn">
          {warning}
        </Notice>
      ))}
      {perGuest !== null ? (
        <p className="hint">
          About ${perGuest.toFixed(2)} per guest from {priced} priced {priced === 1 ? 'line' : 'lines'}. A line counts only when its unit matches the pack unit.
        </p>
      ) : null}
    </div>
  );
}

function AddDish({ recipes, onAdd }: { recipes: Recipe[]; onAdd: (recipe: Recipe, role: string) => void }) {
  const [recipeId, setRecipeId] = useState('');
  const [role, setRole] = useState('side');
  return (
    <form
      className="inline-add"
      onSubmit={(event) => {
        event.preventDefault();
        const recipe = recipes.find((item) => item.id === recipeId);
        if (!recipe) return;
        onAdd(recipe, role);
        setRecipeId('');
      }}
    >
      <select aria-label="Extra recipe" value={recipeId} onChange={(event) => setRecipeId(event.target.value)} required>
        <option value="">Add another dish…</option>
        {recipes.map((recipe) => (
          <option key={recipe.id} value={recipe.id}>
            {recipe.name}
          </option>
        ))}
      </select>
      <select aria-label="Role for the extra dish" value={role} onChange={(event) => setRole(event.target.value)}>
        {DISH_ROLES.map((item) => (
          <option key={item} value={item}>
            {dishRoleLabel(item)}
          </option>
        ))}
      </select>
      <button className="btn small" type="submit">
        Add dish
      </button>
    </form>
  );
}

async function placeTemplate(
  kitchen: ReturnType<typeof useKitchen>,
  retreatId: string,
  date: string,
  slot: string,
  templateId: string,
) {
  const template = kitchen.data.mealTemplates.find((item) => item.id === templateId);
  if (!template) return;
  const templateItems = kitchen.data.mealTemplateItems.filter((item) => item.templateId === templateId);
  const placed = mealFromTemplate({ retreatId, date, mealSlot: slot, template, templateItems, newId: createId });
  await kitchen.saveMeal(placed.meal, placed.items);
}

async function placeRecipe(
  kitchen: ReturnType<typeof useKitchen>,
  retreatId: string,
  date: string,
  slot: string,
  recipeId: string,
) {
  const recipe = kitchen.data.recipes.find((item) => item.id === recipeId);
  if (!recipe) return;
  const placed = mealFromRecipe({ retreatId, date, mealSlot: slot, recipe, newId: createId });
  await kitchen.saveMeal(placed.meal, placed.items);
}

function CloneRetreat({ source, startOpen = false, onClose }: { source: Retreat; startOpen?: boolean; onClose?: () => void }) {
  const kitchen = useKitchen();
  const [open, setOpen] = useState(startOpen);
  const [name, setName] = useState(`${source.name} copy`);
  const [startDate, setStartDate] = useState(source.startDate);
  const [endDate, setEndDate] = useState(source.endDate);
  const [season, setSeason] = useState(source.season);
  const [year, setYear] = useState(source.year);
  const [guestCount, setGuestCount] = useState(source.guestCount);
  const [staffCount, setStaffCount] = useState(source.staffCount);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) {
    return (
      <button type="button" className="btn quiet" onClick={() => setOpen(true)}>
        Copy to new dates
      </button>
    );
  }

  function close() {
    setOpen(false);
    onClose?.();
  }

  async function save() {
    const problem = validateRetreat({ ...source, name, startDate, endDate, season, year, guestCount, staffCount, archivedAt: '' });
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const plan = planClone({
        source,
        meals: kitchen.data.retreatMeals,
        items: kitchen.data.retreatMealItems,
        name,
        startDate,
        endDate,
        season,
        year,
        guestCount,
        staffCount,
      });
      await kitchen.cloneRetreat(plan);
      window.location.hash = `/retreats/${plan.retreat.id}/edit`;
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  return (
    <form className="stack card pad" onSubmit={onSubmit(save)}>
      <h2>Copy to new dates</h2>
      <p className="hint">The copy follows recipes as they are today. An archived retreat stays frozen.</p>
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <Field label="Name">
        <input value={name} onChange={(event) => setName(event.target.value)} />
      </Field>
      <div className="form-grid">
        <Field label="Starts">
          <input
            type="date"
            value={startDate}
            onChange={(event) => {
              const next = event.target.value;
              setStartDate(next);
              const suggestion = suggestSeasonYear(next);
              if (suggestion) {
                setSeason(suggestion.season);
                setYear(suggestion.year);
              }
            }}
          />
        </Field>
        <Field label="Ends">
          <input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
        </Field>
        <Field label="Guests">
          <input type="number" min={0} value={guestCount} onChange={(event) => setGuestCount(Number(event.target.value) || 0)} />
        </Field>
        <Field label="Staff">
          <input type="number" min={0} value={staffCount} onChange={(event) => setStaffCount(Number(event.target.value) || 0)} />
        </Field>
      </div>
      <div className="row-actions">
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? 'Copying…' : 'Create the copy'}
        </button>
        <button className="btn quiet" type="button" onClick={close}>
          Cancel
        </button>
      </div>
    </form>
  );
}
