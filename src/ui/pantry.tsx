/**
 * On-hand food. The Pantry tab is plain columns so Demeter can read and write it.
 */

import { useState } from 'react';
import { createId } from '../data/ids';
import { COMMON_UNITS } from '../domain/catalog';
import { href } from './router';
import { useKitchen } from './kitchen';
import { byName, ConfirmButton, Empty, errorText, Field, Notice, Page, PageHead, SearchField } from './widgets';

export function PantryScreen({ embedded = false }: { embedded?: boolean }) {
  const kitchen = useKitchen();
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState('All');
  const [ingredientId, setIngredientId] = useState('');
  const [storageLocation, setStorageLocation] = useState('');
  const [quantity, setQuantity] = useState('');
  const [unit, setUnit] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const needle = query.trim().toLowerCase();
  const places = [...new Set(kitchen.data.pantry.map((item) => item.storageLocation).filter(Boolean))].sort();
  const rows = kitchen.data.pantry.filter((item) => {
    const name = kitchen.data.ingredients.find((ingredient) => ingredient.id === item.ingredientId)?.name ?? '';
    if (place !== 'All' && item.storageLocation !== place) return false;
    return !needle || name.toLowerCase().includes(needle) || item.storageLocation.toLowerCase().includes(needle);
  });

  async function add() {
    const ingredient = kitchen.data.ingredients.find((item) => item.id === ingredientId);
    if (!ingredient) {
      setError('Choose an ingredient.');
      return;
    }
    setError(null);
    try {
      await kitchen.savePantryItem({
        id: createId('pan'),
        ingredientId,
        storageLocation: storageLocation.trim(),
        quantity: Number(quantity) || 0,
        unit: unit.trim() || ingredient.defaultUnit,
        notes: notes.trim(),
        updatedAt: new Date().toISOString(),
      });
      setQuantity('');
      setNotes('');
    } catch (caught) {
      setError(errorText(caught));
    }
  }

  const body = (
    <>
      {embedded ? (
        <div className="section-head">
          <h2>Pantry</h2>
        </div>
      ) : (
        <PageHead title="Pantry" lede="What is on hand, and where it sits. This is the same Pantry tab Demeter can edit in the spreadsheet." />
      )}
      {embedded ? <p className="hint">What is on hand, and where it sits. This is the same Pantry tab Demeter can edit in the spreadsheet.</p> : null}
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <div className="browse">
        <aside className="filters card pad">
          <SearchField value={query} onChange={setQuery} placeholder="Search pantry" />
          <Field label="Location">
            <select aria-label="Storage location" value={place} onChange={(event) => setPlace(event.target.value)}>
              <option>All</option>
              {places.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
        </aside>
        <div className="stack">
          {kitchen.canEdit ? (
            <form
              className="form-grid"
              onSubmit={(event) => {
                event.preventDefault();
                void add();
              }}
            >
              <Field label="Ingredient">
                <select value={ingredientId} onChange={(event) => setIngredientId(event.target.value)} required>
                  <option value="">Choose…</option>
                  {byName(kitchen.data.ingredients).map((ingredient) => (
                    <option key={ingredient.id} value={ingredient.id}>
                      {ingredient.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Where it sits">
                <input value={storageLocation} onChange={(event) => setStorageLocation(event.target.value)} placeholder="Walk-in, freezer…" />
              </Field>
              <Field label="Quantity">
                <input inputMode="decimal" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              </Field>
              <Field label="Unit">
                <input value={unit} onChange={(event) => setUnit(event.target.value)} list="unit-suggestions" />
              </Field>
              <Field label="Notes">
                <input value={notes} onChange={(event) => setNotes(event.target.value)} />
              </Field>
              <button className="btn primary" type="submit">
                Add to pantry
              </button>
            </form>
          ) : null}
          {rows.length === 0 ? (
            <Empty>
              <p>{kitchen.data.pantry.length === 0 ? 'Nothing is logged in the pantry yet.' : 'Nothing matches that filter.'}</p>
            </Empty>
          ) : (
            <table className="data-table">
              <thead>
                <tr>
                  <th>Ingredient</th>
                  <th>Location</th>
                  <th>On hand</th>
                  <th>Notes</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => {
                  const name = kitchen.data.ingredients.find((ingredient) => ingredient.id === item.ingredientId)?.name ?? 'Unknown ingredient';
                  return (
                    <tr key={item.id}>
                      <td>
                        <a href={href(`/ingredients/${item.ingredientId}`)}>{name}</a>
                      </td>
                      <td>{item.storageLocation || '—'}</td>
                      <td>
                        {item.quantity} {item.unit}
                      </td>
                      <td>{item.notes}</td>
                      <td>
                        {kitchen.canEdit ? (
                          <ConfirmButton label="Remove" question="Remove this pantry row?" onConfirm={() => kitchen.deletePantryItem(item.id)} />
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          <datalist id="unit-suggestions">
            {COMMON_UNITS.map((unitName) => (
              <option key={unitName} value={unitName} />
            ))}
          </datalist>
        </div>
      </div>
    </>
  );

  if (embedded) return body;
  return <Page>{body}</Page>;
}
