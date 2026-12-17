/** Ingredient list and editor. Recipes point here by id, so a rename updates every recipe. */

import { useState } from 'react';
import { ALLERGENS, INGREDIENT_CATEGORIES } from '../domain/catalog';
import { isEstimated } from '../domain/diet';
import { blankIngredient } from '../domain/drafts';
import { ingredientUsage } from '../domain/links';
import type { Ingredient } from '../domain/models';
import { validateIngredient } from '../domain/validate';
import { href, useRoute } from './router';
import { useKitchen } from './kitchen';
import { byName, ConfirmButton, Empty, errorText, Field, Notice, onSubmit, Page, PageHead, SearchField, TagChecks } from './widgets';

export function IngredientsScreen() {
  const route = useRoute();
  if (route.name === 'ingredient') return <IngredientEditor id={route.id} />;
  return <IngredientList />;
}

function IngredientList() {
  const { data, canEdit } = useKitchen();
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const items = byName(data.ingredients).filter((item) => !needle || item.name.toLowerCase().includes(needle));

  return (
    <Page>
      <PageHead title="Ingredients" lede="Each food is stored once. Recipes link to it, so the name and allergens stay in one place.">
        {canEdit ? (
          <a className="btn primary" href={href('/ingredients/new')}>
            Add ingredient
          </a>
        ) : null}
      </PageHead>
      <SearchField value={query} onChange={setQuery} placeholder="Search ingredients" />
      {items.length === 0 ? (
        <Empty>
          <p>{data.ingredients.length === 0 ? 'No ingredients yet.' : 'Nothing matches that search.'}</p>
        </Empty>
      ) : (
        <ul className="card-list">
          {items.map((item) => (
            <li key={item.id}>
              <a className="card" href={href(`/ingredients/${item.id}`)}>
                <strong>
                  {item.name}
                  {isEstimated(item.notes) ? <span className="badge">Estimated</span> : null}
                </strong>
                <span>
                  {item.category || 'Uncategorized'}
                  {item.defaultUnit ? ` · ${item.defaultUnit}` : ''}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}

function IngredientEditor({ id }: { id: string }) {
  const kitchen = useKitchen();
  const existing = kitchen.data.ingredients.find((item) => item.id === id);
  if (id !== 'new' && !existing) {
    return (
      <Page narrow>
        <PageHead title="Ingredient not found" />
        <a href={href('/ingredients')}>Back to ingredients</a>
      </Page>
    );
  }
  return <IngredientForm key={id} initial={existing ?? blankIngredient()} isNew={id === 'new'} />;
}

function IngredientForm({ initial, isNew }: { initial: Ingredient; isNew: boolean }) {
  const kitchen = useKitchen();
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const usedBy = isNew ? [] : ingredientUsage(draft.id, kitchen.data);

  async function save() {
    const problem = validateIngredient(draft);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await kitchen.saveIngredient(draft);
      window.location.hash = '/ingredients';
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  async function remove() {
    if (usedBy.length > 0) {
      setError(`Still used by ${usedBy.join(', ')}. Take it out of those recipes first.`);
      return;
    }
    setBusy(true);
    try {
      await kitchen.deleteIngredient(draft.id);
      window.location.hash = '/ingredients';
    } catch (caught) {
      setError(errorText(caught));
      setBusy(false);
    }
  }

  return (
    <Page narrow>
      <PageHead title={isNew ? 'New ingredient' : draft.name || 'Ingredient'} lede="Renaming this updates every recipe that links to it." />
      <form className="stack" onSubmit={onSubmit(save)}>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <Field label="Name">
          <input value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })} required />
        </Field>
        <div className="form-grid">
          <Field label="Category">
            <select value={draft.category} onChange={(event) => setDraft({ ...draft, category: event.target.value })}>
              {INGREDIENT_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Usual unit" hint="Suggested when this ingredient is added to a recipe.">
            <input value={draft.defaultUnit} onChange={(event) => setDraft({ ...draft, defaultUnit: event.target.value })} list="unit-suggestions" />
          </Field>
        </div>
        <Field label="Altitude role" hint="Only for baked recipes. The scaled amount does not change. The screen flags a suggestion beside it.">
          <select value={draft.altitudeRole} onChange={(event) => setDraft({ ...draft, altitudeRole: event.target.value })}>
            <option value="">Not used for altitude</option>
            <option value="leavening">Leavening</option>
            <option value="sugar">Sugar</option>
            <option value="liquid">Liquid</option>
            <option value="yeast">Yeast</option>
            <option value="flour">Flour</option>
          </select>
        </Field>
        <TagChecks
          legend="Allergens"
          options={ALLERGENS}
          value={draft.allergens}
          onChange={(allergens) => setDraft({ ...draft, allergens })}
        />
        <div className="form-grid">
          <Field label="US Foods item number">
            <input value={draft.itemNumber} onChange={(event) => setDraft({ ...draft, itemNumber: event.target.value })} />
          </Field>
          <Field label="Vendor">
            <select value={draft.vendor} onChange={(event) => setDraft({ ...draft, vendor: event.target.value })}>
              <option value="">Not set</option>
              <option>US Foods</option>
              <option>Local Vendor</option>
            </select>
          </Field>
          <Field label="Pack size">
            <input value={draft.packSize} onChange={(event) => setDraft({ ...draft, packSize: event.target.value })} />
          </Field>
          <Field label="Pack unit">
            <input value={draft.packUnit} onChange={(event) => setDraft({ ...draft, packUnit: event.target.value })} list="unit-suggestions" />
          </Field>
          <Field label="Case price">
            <input value={draft.casePrice} onChange={(event) => setDraft({ ...draft, casePrice: event.target.value })} />
          </Field>
          <Field label="Storage location" hint="Walk-in, freezer, dry storage, and so on.">
            <input value={draft.storageLocation} onChange={(event) => setDraft({ ...draft, storageLocation: event.target.value })} />
          </Field>
        </div>
        <Field label="Notes">
          <textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} rows={3} />
        </Field>
        <div className="row-actions">
          {kitchen.canEdit ? (
            <button className="btn primary" type="submit" disabled={busy}>
              {busy ? 'Saving…' : 'Save ingredient'}
            </button>
          ) : null}
          <a className="btn quiet" href={href('/ingredients')}>
            Back
          </a>
          {kitchen.canEdit && !isNew ? <ConfirmButton label="Delete" question="Delete this ingredient?" onConfirm={remove} disabled={busy} /> : null}
        </div>
        {usedBy.length > 0 ? <p className="hint">Used in {usedBy.join(', ')}.</p> : null}
      </form>
    </Page>
  );
}
