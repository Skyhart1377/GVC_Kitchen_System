/**
 * A meal template is a named bundle of recipe links, such as Burger Bar.
 * It does not copy ingredient lists. Retreats that use it keep their own
 * side swaps, which never write back to this template.
 */

import { useState } from 'react';
import { DISH_ROLES, dishRoleLabel } from '../domain/catalog';
import { DIETARY_ONLY_TAGS } from '../domain/diet';
import { blankTemplate } from '../domain/drafts';
import { createId } from '../data/ids';
import { templateUsage } from '../domain/links';
import { isInactiveTemplate } from '../domain/steps';
import type { MealTemplate, MealTemplateItem } from '../domain/models';
import { validateTemplate } from '../domain/validate';
import { href, useRoute } from './router';
import { useKitchen } from './kitchen';
import { usePageQuery } from './search';
import { SmallTile, TileGrid } from './tiles';
import { byName, ConfirmButton, Empty, errorText, Field, Notice, onSubmit, Page, PageHead } from './widgets';

export function TemplatesScreen() {
  const route = useRoute();
  if (route.name === 'template') return <TemplateEditor id={route.id} />;
  return <TemplateList />;
}

function TemplateList() {
  const { data, canEdit } = useKitchen();
  const query = usePageQuery();
  const needle = query.trim().toLowerCase();
  const [showInactive, setShowInactive] = useState(false);
  const items = byName(data.mealTemplates)
    .filter((item) => showInactive || !isInactiveTemplate(item))
    .filter((item) => !needle || item.name.toLowerCase().includes(needle));

  return (
    <Page>
      <PageHead title="Meal blocks" lede="Reusable meals made of live recipes. A meal block points at those recipes. It does not copy them.">
        {canEdit ? (
          <a className="btn primary" href={href('/meal-blocks/new')}>
            Add meal block
          </a>
        ) : null}
      </PageHead>
      <div className="toolbar">
        <label className="check">
          <input type="checkbox" checked={showInactive} onChange={(event) => setShowInactive(event.target.checked)} />
          <span>Show inactive blocks</span>
        </label>
      </div>
      {items.length === 0 ? (
        <Empty>
          <p>{data.mealTemplates.length === 0 ? 'No meal blocks yet.' : 'Nothing matches that search.'}</p>
        </Empty>
      ) : (
        <TileGrid>
          {items.map((template) => {
            const count = data.mealTemplateItems.filter((item) => item.templateId === template.id).length;
            const blurb = template.description.trim();
            return (
              <SmallTile
                key={template.id}
                href={href(`/meal-blocks/${template.id}`)}
                name={template.name}
                tags={[
                  { text: count === 1 ? '1 recipe' : `${count} recipes` },
                  { text: isInactiveTemplate(template) ? 'inactive' : blurb ? blurb.slice(0, 28) : 'Meal block' },
                ]}
              />
            );
          })}
        </TileGrid>
      )}
    </Page>
  );
}

function TemplateEditor({ id }: { id: string }) {
  const kitchen = useKitchen();
  const existing = kitchen.data.mealTemplates.find((item) => item.id === id);
  if (id !== 'new' && !existing) {
    return (
      <Page narrow>
        <PageHead title="Meal block not found" />
        <a href={href('/meal-blocks')}>Back to meal blocks</a>
      </Page>
    );
  }
  const items = existing
    ? kitchen.data.mealTemplateItems.filter((item) => item.templateId === existing.id).sort((a, b) => a.sortOrder - b.sortOrder)
    : [];
  return <TemplateForm key={id} initial={existing ?? blankTemplate()} initialItems={items} isNew={id === 'new'} />;
}

function TemplateForm({ initial, initialItems, isNew }: { initial: MealTemplate; initialItems: MealTemplateItem[]; isNew: boolean }) {
  const kitchen = useKitchen();
  const [template, setTemplate] = useState(initial);
  const [items, setItems] = useState(initialItems);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const recipes = byName(kitchen.data.recipes);
  const usedBy = isNew ? [] : templateUsage(template.id, kitchen.data);

  function move(index: number, direction: -1 | 1) {
    const next = index + direction;
    if (next < 0 || next >= items.length) return;
    const copy = [...items];
    const current = copy[index];
    const neighbor = copy[next];
    if (!current || !neighbor) return;
    copy[index] = neighbor;
    copy[next] = current;
    setItems(copy);
  }

  async function save() {
    const problem = validateTemplate(template, items);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await kitchen.saveTemplate(template, items);
      window.location.hash = href('/meal-blocks').slice(1);
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  async function remove() {
    if (usedBy.length > 0) {
      setError(`Still used by ${usedBy.join(', ')}. Those retreats keep their own copy of the links until you remove the meal there.`);
      return;
    }
    setBusy(true);
    try {
      await kitchen.deleteTemplate(template.id);
      window.location.hash = href('/meal-blocks').slice(1);
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  return (
    <Page>
      <PageHead title={isNew ? 'New meal block' : template.name || 'Meal block'} lede="Dishes here are links. Editing the recipe updates every future use. A side swap on one retreat does not change this meal block." />
      <form className="stack" onSubmit={onSubmit(save)}>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <Field label="Name">
          <input value={template.name} onChange={(event) => setTemplate({ ...template, name: event.target.value })} required />
        </Field>
        <Field label="Short description">
          <input value={template.description} onChange={(event) => setTemplate({ ...template, description: event.target.value })} />
        </Field>
        <section className="stack">
          <div className="section-head">
            <h2>Recipes in this meal</h2>
            {kitchen.canEdit ? (
              <button
                type="button"
                className="btn small"
                onClick={() =>
                  setItems((current) => [
                    ...current,
                    { id: createId('tli'), templateId: template.id, recipeId: '', role: 'side', sortOrder: (current.length + 1) * 10, notes: '', dietaryTag: '', servedIn: '', temp: '', utensil: '', utensilQty: '', panSize: '', chafer: '' },
                  ])
                }
              >
                Add recipe
              </button>
            ) : null}
          </div>
          {recipes.length === 0 ? <p className="hint">Add a recipe first, then attach it here.</p> : null}
          <ul className="line-list">
            {items.map((item, index) => (
              <li key={item.id} className="line">
                <select aria-label="Recipe" value={item.recipeId} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, recipeId: event.target.value } : row)))}>
                  <option value="">Choose recipe…</option>
                  {recipes.map((recipe) => (
                    <option key={recipe.id} value={recipe.id}>
                      {recipe.name}
                      {/placeholder/i.test(recipe.notes) ? ' (placeholder)' : ''}
                    </option>
                  ))}
                </select>
                <select aria-label="Role" value={item.role} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, role: event.target.value } : row)))}>
                  {DISH_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {dishRoleLabel(role)}
                    </option>
                  ))}
                </select>
                <select aria-label="Who this dish feeds" value={item.dietaryTag} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, dietaryTag: event.target.value } : row)))}>
                  <option value="">Everyone</option>
                  {DIETARY_ONLY_TAGS.map(([tag, label]) => (
                    <option key={tag} value={tag}>
                      {label} only
                    </option>
                  ))}
                </select>
                <input aria-label="Served in" placeholder="Served in" value={item.servedIn ?? ''} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, servedIn: event.target.value } : row)))} />
                <input aria-label="Temp" placeholder="Sterno, Iced, Room" value={item.temp ?? ''} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, temp: event.target.value } : row)))} />
                <input aria-label="Utensil" placeholder="Utensil" value={item.utensil ?? ''} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, utensil: event.target.value } : row)))} />
                <input aria-label="Utensil qty" placeholder="Qty" value={item.utensilQty ?? ''} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, utensilQty: event.target.value } : row)))} />
                <select aria-label="Pan size" value={item.panSize ?? ''} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, panSize: event.target.value } : row)))}>
                  <option value="">Pan</option>
                  <option value="Full">Full</option>
                  <option value="Half">Half</option>
                </select>
                <select aria-label="Chafer" value={item.chafer ?? ''} onChange={(event) => setItems((current) => current.map((row) => (row.id === item.id ? { ...row, chafer: event.target.value } : row)))}>
                  <option value="">Default from temp</option>
                  <option value="Hot">Hot</option>
                  <option value="Cold">Cold</option>
                  <option value="None">None</option>
                </select>
                <span className="row-actions">
                  <button type="button" className="btn quiet small" onClick={() => move(index, -1)} disabled={index === 0}>
                    Up
                  </button>
                  <button type="button" className="btn quiet small" onClick={() => move(index, 1)} disabled={index === items.length - 1}>
                    Down
                  </button>
                  {kitchen.canEdit ? (
                    <button type="button" className="btn quiet small" onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}>
                      Remove
                    </button>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        </section>
        <Field label="Drinks">
          <textarea rows={2} value={template.drinks} onChange={(event) => setTemplate({ ...template, drinks: event.target.value })} />
        </Field>
        <Field label="Dressings and condiments">
          <textarea rows={2} value={template.dressings} onChange={(event) => setTemplate({ ...template, dressings: event.target.value })} />
        </Field>
        <Field label="Pans and utensils">
          <textarea rows={2} value={template.pansAndUtensils} onChange={(event) => setTemplate({ ...template, pansAndUtensils: event.target.value })} />
        </Field>
        <Field label="Prep timeline">
          <textarea rows={3} value={template.prepTimeline} onChange={(event) => setTemplate({ ...template, prepTimeline: event.target.value })} />
        </Field>
        <Field label="Notes">
          <textarea rows={3} value={template.notes} onChange={(event) => setTemplate({ ...template, notes: event.target.value })} />
        </Field>
        <div className="row-actions">
          {kitchen.canEdit ? (
            <button className="btn primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save meal block'}
            </button>
          ) : null}
          <a className="btn quiet" href={href('/meal-blocks')}>
            Back
          </a>
          {kitchen.canEdit && !isNew ? <ConfirmButton label="Delete" question="Delete this meal block?" onConfirm={remove} disabled={busy} /> : null}
        </div>
        {usedBy.length > 0 ? <p className="hint">Placed on: {usedBy.join(', ')}. Removing a side there does not change this template.</p> : null}
      </form>
    </Page>
  );
}
