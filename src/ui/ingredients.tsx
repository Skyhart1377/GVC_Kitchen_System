/** Ingredient list and editor. Recipes point here by id, so a rename updates every recipe. */

import { useState } from 'react';
import { ALLERGENS, FOOD_ROLES, INGREDIENT_CATEGORIES, VENDORS } from '../domain/catalog';
import { joinStorage, splitStorage, storageLabel } from '../domain/storage';
import { blankIngredient } from '../domain/drafts';
import { ingredientUsage } from '../domain/links';
import type { Ingredient } from '../domain/models';
import { validateIngredient } from '../domain/validate';
import { href, useRoute } from './router';
import { useKitchen } from './kitchen';
import { usePageQuery } from './search';
import { QuickDrawer, SmallTile, StorageIcon, TileGrid } from './tiles';
import { byName, ConfirmButton, Empty, errorText, Field, Notice, onSubmit, Page, PageHead, TagChecks } from './widgets';

export function IngredientsScreen() {
  const route = useRoute();
  if (route.name === 'ingredient') return <IngredientEditor id={route.id} />;
  return <IngredientList />;
}

export function IngredientList({ embedded = false }: { embedded?: boolean }) {
  const { data, canEdit } = useKitchen();
  const query = usePageQuery();
  const [detailsId, setDetailsId] = useState<string | null>(null);
  const [category, setCategory] = useState('All');
  const [leftover, setLeftover] = useState('');
  const needle = query.trim().toLowerCase();
  const items = byName(data.ingredients).filter((item) => {
    if (category !== 'All' && item.category !== category) return false;
    return !needle || `${item.name} ${item.category} ${item.vendor}`.toLowerCase().includes(needle);
  });
  const details = items.find((item) => item.id === detailsId) ?? data.ingredients.find((item) => item.id === detailsId);
  const leftoverNeedle = leftover.trim().toLowerCase();
  const leftoverHits = leftoverNeedle
    ? data.ingredients.filter((item) => item.name.toLowerCase().includes(leftoverNeedle)).map((item) => ({
        item,
        recipes: ingredientUsage(item.id, data),
      }))
    : [];

  const body = (
    <>
      {embedded ? (
        <div className="section-head">
          <h2>Ingredients</h2>
          {canEdit ? (
            <a className="btn primary" href={href('/ingredients/new')}>
              Add ingredient
            </a>
          ) : null}
        </div>
      ) : (
        <PageHead title="Ingredients" lede="Each food is stored once. Recipes link to it, so the name and allergens stay in one place.">
          {canEdit ? (
            <a className="btn primary" href={href('/ingredients/new')}>
              Add ingredient
            </a>
          ) : null}
        </PageHead>
      )}
      <div className="toolbar">
        <select aria-label="Category" value={category} onChange={(event) => setCategory(event.target.value)}>
          <option>All</option>
          {INGREDIENT_CATEGORIES.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
        <input className="search" style={{ maxWidth: '16rem' }} value={leftover} onChange={(event) => setLeftover(event.target.value)} placeholder="What uses this leftover?" aria-label="What uses this leftover?" />
      </div>
      {leftoverHits.length > 0 ? (
        <ul className="plain-list">
          {leftoverHits.map(({ item, recipes }) => (
            <li key={item.id}>
              <a href={href(`/ingredients/${item.id}`)}>
                <strong>{item.name}</strong>
                <span>{recipes.length > 0 ? recipes.join(', ') : 'Not used in a recipe yet.'}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {items.length === 0 ? (
        <Empty>
          <p>{data.ingredients.length === 0 ? 'No ingredients yet.' : 'Nothing matches that search.'}</p>
        </Empty>
      ) : (
        <TileGrid>
          {items.map((item) => {
            const allergy = item.allergens.split(',')[0]?.trim();
            return (
              <SmallTile
                key={item.id}
                href={href(`/ingredients/${item.id}`)}
                name={item.name}
                icon={<StorageIcon location={item.storageLocation} title={storageLabel(item.storageLocation)} />}
                attention={Boolean(allergy)}
                tags={[
                  { text: item.category || 'Uncategorized' },
                  allergy ? { text: allergy, tone: 'tag-allergy' } : { text: storageLabel(item.storageLocation) },
                ]}
                onDetails={() => setDetailsId(item.id)}
              />
            );
          })}
        </TileGrid>
      )}
      {details ? (
        <QuickDrawer title={details.name} onClose={() => setDetailsId(null)}>
          <p className="storage-heading">
            <StorageIcon location={details.storageLocation} />
            {storageLabel(details.storageLocation)}
            {details.vendor ? ` · ${details.vendor}` : ''}
          </p>
          <p>{details.category || 'Uncategorized'}{details.defaultUnit ? ` · ${details.defaultUnit}` : ''}</p>
          {details.allergens ? <p className="tag tag-allergy">{details.allergens}</p> : <p className="hint">No allergens listed.</p>}
          {details.notes ? <p>{details.notes}</p> : null}
          <a className="btn primary" href={href(`/ingredients/${details.id}`)}>
            Open ingredient
          </a>
        </QuickDrawer>
      ) : null}
    </>
  );

  if (embedded) return body;
  return <Page>{body}</Page>;
}

function IngredientEditor({ id }: { id: string }) {
  const kitchen = useKitchen();
  const existing = kitchen.data.ingredients.find((item) => item.id === id);
  if (id !== 'new' && !existing) {
    return (
      <Page narrow>
        <PageHead title="Ingredient not found" />
        <a href={href('/inventory')}>Back to inventory</a>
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
      window.location.hash = href('/inventory').slice(1);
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
      window.location.hash = href('/inventory').slice(1);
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
        <Field label="Food role" hint="Protein and starch are checked when the same one lands in back-to-back meals.">
          <select value={draft.foodRole} onChange={(event) => setDraft({ ...draft, foodRole: event.target.value })}>
            <option value="">Not protein or starch</option>
            <option value="protein">Protein</option>
            <option value="starch">Starch</option>
          </select>
        </Field>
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
              {draft.vendor && !(VENDORS as readonly string[]).includes(draft.vendor) ? <option>{draft.vendor}</option> : null}
              {VENDORS.map((vendor) => (
                <option key={vendor}>{vendor}</option>
              ))}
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
          <StorageControl value={draft.storageLocation} onChange={(storageLocation) => setDraft({ ...draft, storageLocation })} />
          <Field label="Food role" hint="Group portion factors multiply this. Blank stays at 1.0.">
            <select value={draft.foodRole} onChange={(event) => setDraft({ ...draft, foodRole: event.target.value })}>
              <option value="">Not set</option>
              {FOOD_ROLES.map(([role, label]) => (
                <option key={role} value={role}>
                  {label}
                </option>
              ))}
            </select>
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
          <a className="btn quiet" href={href('/inventory')}>
            Back
          </a>
          {kitchen.canEdit && !isNew ? <ConfirmButton label="Delete" question="Delete this ingredient?" onConfirm={remove} disabled={busy} /> : null}
        </div>
        <p className="hint">{usedBy.length > 0 ? `Recipes that use this: ${usedBy.join(', ')}.` : 'No recipe uses this yet.'}</p>
      </form>
    </Page>
  );
}

function StorageControl({ value, onChange }: { value: string; onChange: (next: string) => void }) {
  const parsed = splitStorage(value);
  const [pickedOther, setPickedOther] = useState(parsed.preset === 'Other');
  const showingOther = parsed.preset === 'Other' || (pickedOther && parsed.preset === '');
  const preset = showingOther ? 'Other' : parsed.preset;

  return (
    <Field label="Storage">
      <select
        aria-label="Storage"
        value={preset}
        onChange={(event) => {
          const next = event.target.value;
          if (next === 'Other') {
            setPickedOther(true);
            if (parsed.preset !== 'Other') onChange(parsed.custom);
            return;
          }
          setPickedOther(false);
          onChange(joinStorage(next, ''));
        }}
      >
        <option value="">Not set</option>
        <option>Dry-Storage</option>
        <option>Fridge</option>
        <option>Freezer</option>
        <option>Waitress Cove</option>
        <option>Cleaning Closet</option>
        <option>Other</option>
      </select>
      {showingOther ? (
        <input
          aria-label="Other storage"
          value={parsed.custom}
          placeholder="Where it lives"
          onChange={(event) => onChange(event.target.value)}
        />
      ) : null}
    </Field>
  );
}
