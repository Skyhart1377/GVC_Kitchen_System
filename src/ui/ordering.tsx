/**
 * Retreat ordering. Amounts come from each meal's recipes, then buffer,
 * then pantry. US Foods can download an import file. Local and Sam's Club
 * stay on the page so they can be ordered by hand.
 */

import { useMemo, useState } from 'react';
import { createId } from '../data/ids';
import { formatDateRange } from '../domain/dates';
import {
  DEFAULT_BUFFER_PERCENT,
  DEFAULT_PO_NUMBER,
  ORDER_STATUSES,
  PO_CHOICES,
  buildRetreatOrder,
  linesFromPlan,
  ordersForRetreat,
  usFoodsCopyText,
  usFoodsImportCsv,
  type OrderNeedLine,
} from '../domain/ordering';
import type { KitchenOrder, Retreat } from '../domain/models';
import { mealHeadcount } from '../domain/scaling';
import { mealSlotLabel } from '../domain/catalog';
import { formatDate } from '../domain/dates';
import { useKitchen } from './kitchen';
import { errorText, Field, Notice } from './widgets';

export function OrderingPlan({ retreat }: { retreat: Retreat }) {
  const kitchen = useKitchen();
  const { data, canEdit } = kitchen;
  const saved = ordersForRetreat(data.orders, retreat.id);
  const meals = data.retreatMeals
    .filter((meal) => meal.retreatId === retreat.id)
    .sort((a, b) => a.date.localeCompare(b.date) || a.sortOrder - b.sortOrder);

  const [poChoice, setPoChoice] = useState(saved.open?.poNumber && PO_CHOICES.some((item) => item.value === saved.open?.poNumber) ? saved.open.poNumber : saved.open?.poNumber ? 'custom' : DEFAULT_PO_NUMBER);
  const [customPo, setCustomPo] = useState(saved.open && !PO_CHOICES.some((item) => item.value === saved.open?.poNumber) ? saved.open.poNumber : '1000');
  const [buffer, setBuffer] = useState(String(saved.open?.bufferPercent || DEFAULT_BUFFER_PERCENT));
  const [deliveryDate, setDeliveryDate] = useState(saved.open?.deliveryDate ?? '');
  const [status, setStatus] = useState(saved.open?.status || 'Draft');
  const [notes, setNotes] = useState(saved.open?.notes ?? '');
  const [openId, setOpenId] = useState(saved.open?.id ?? '');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const bufferPercent = Number(buffer);
  const plan = useMemo(
    () => buildRetreatOrder(data, retreat, Number.isFinite(bufferPercent) ? bufferPercent : DEFAULT_BUFFER_PERCENT),
    [data, retreat, bufferPercent],
  );
  const usFoods = plan.lines.filter((line) => line.source === 'US Foods');
  const poNumber = poChoice === 'custom' ? customPo.trim() : poChoice;

  async function save() {
    if (!canEdit) return;
    if (poChoice === 'custom' && (!/^\d+$/.test(poNumber) || Number(poNumber) < 1000)) {
      setError('A custom PO number is 1000 or higher.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const now = new Date().toISOString();
      const order: KitchenOrder = {
        id: openId || createId('ord'),
        retreatId: retreat.id,
        poNumber: poNumber || DEFAULT_PO_NUMBER,
        status: status || 'Draft',
        deliveryDate,
        bufferPercent: Number.isFinite(bufferPercent) ? bufferPercent : DEFAULT_BUFFER_PERCENT,
        createdAt: saved.open?.createdAt || now,
        updatedAt: now,
        notes,
      };
      await kitchen.saveOrder(order, linesFromPlan(order.id, plan, createId));
      setOpenId(order.id);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  function downloadCsv() {
    const csv = usFoodsImportCsv(usFoods);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${retreat.name.replace(/[^\w]+/g, '-').toLowerCase()}-us-foods.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  async function copyProductNumbers() {
    const text = usFoodsCopyText(usFoods);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      setError('The product numbers could not be copied. Select them from the downloaded file instead.');
    }
  }

  function startNewOrder() {
    setOpenId('');
    setStatus('Draft');
    setDeliveryDate('');
    setNotes('');
    setPoChoice(DEFAULT_PO_NUMBER);
    setBuffer(String(DEFAULT_BUFFER_PERCENT));
  }

  return (
    <div className="stack ordering-page">
      {error ? <Notice tone="bad">{error}</Notice> : null}
      <section className="card pad ordering-head">
        <h2>{retreat.name}</h2>
        <p className="lede">{formatDateRange(retreat.startDate, retreat.endDate)}</p>
        <p className="hint">Headcount is guests + staff. Dietary counts stay inside those totals.</p>
        <ul className="ordering-heads">
          {meals.length === 0 ? <li>No meals planned yet.</li> : null}
          {meals.map((meal) => {
            const head = mealHeadcount(retreat, meal);
            return (
              <li key={meal.id}>
                <span>
                  {formatDate(meal.date)} · {mealSlotLabel(meal.mealSlot)}
                  {meal.name ? ` · ${meal.name}` : ''}
                </span>
                <strong>
                  {head.total} ({head.guests} guests + {head.staff} staff)
                </strong>
              </li>
            );
          })}
        </ul>
        <div className="form-grid ordering-fields">
          <Field label="Buffer %">
            <input
              inputMode="decimal"
              value={buffer}
              disabled={!canEdit}
              onChange={(event) => setBuffer(event.target.value)}
            />
          </Field>
          <Field label="PO number">
            <select value={poChoice} disabled={!canEdit} onChange={(event) => setPoChoice(event.target.value)}>
              {PO_CHOICES.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
              <option value="custom">1000+ custom</option>
            </select>
          </Field>
          {poChoice === 'custom' ? (
            <Field label="Custom PO">
              <input inputMode="numeric" value={customPo} disabled={!canEdit} onChange={(event) => setCustomPo(event.target.value)} />
            </Field>
          ) : null}
          <Field label="Delivery date" hint={deliveryDate ? undefined : 'not set'}>
            <input type="date" value={deliveryDate} disabled={!canEdit} onChange={(event) => setDeliveryDate(event.target.value)} />
          </Field>
          <Field label="Order status">
            <select value={status} disabled={!canEdit} onChange={(event) => setStatus(event.target.value)}>
              {ORDER_STATUSES.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </Field>
          <Field label="Notes">
            <input value={notes} disabled={!canEdit} onChange={(event) => setNotes(event.target.value)} />
          </Field>
        </div>
        {canEdit ? (
          <div className="row-actions">
            <button type="button" className="btn primary" disabled={busy} onClick={() => void save()}>
              {busy ? 'Saving…' : 'Save order'}
            </button>
            {saved.open?.status === 'Received' || status === 'Received' ? (
              <button type="button" className="btn" onClick={startNewOrder}>
                Start a new order
              </button>
            ) : null}
          </div>
        ) : null}
      </section>

      {plan.groups.map((group) => (
        <section key={group.source} className="card pad">
          <div className="section-head">
            <h2>{group.source}</h2>
            {group.source === 'US Foods' ? (
              <div className="row-actions">
                <button type="button" className="btn" onClick={downloadCsv}>
                  Download import file (CSV)
                </button>
                <button type="button" className="btn" onClick={() => void copyProductNumbers()}>
                  {copied ? 'Copied' : 'Copy product #s'}
                </button>
              </div>
            ) : null}
          </div>
          <OrderTable
            lines={group.lines}
            usFoods={group.source === 'US Foods'}
            expanded={expanded}
            onToggle={(id) => setExpanded((current) => (current === id ? null : id))}
          />
        </section>
      ))}

      {plan.missingRecipes.length > 0 ? (
        <section className="card pad">
          <h2>Needs recipe</h2>
          <p className="hint">These dishes are on the menu but have no ingredient lines yet.</p>
          <ul className="plain-list">
            {plan.missingRecipes.map((item) => (
              <li key={`${item.date}-${item.recipeId}-${item.mealName}`}>
                {item.recipeName} · {item.mealName} · {formatDate(item.date)}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {plan.lines.length === 0 && plan.missingRecipes.length === 0 ? (
        <p className="hint">No amounts to order yet. Add recipes with per-person amounts first.</p>
      ) : null}

      <details className="card pad past-orders">
        <summary>Past orders</summary>
        {saved.past.length === 0 ? (
          <p className="hint">No past orders for this retreat.</p>
        ) : (
          <ul className="plain-list">
            {saved.past.map((order) => (
              <li key={order.id}>
                <strong>
                  PO {order.poNumber || '—'} · {order.status || 'Draft'}
                </strong>
                <span>
                  Delivery {order.deliveryDate || 'not set'} · buffer {order.bufferPercent || DEFAULT_BUFFER_PERCENT}%
                </span>
                <PastLines orderId={order.id} />
              </li>
            ))}
          </ul>
        )}
      </details>
    </div>
  );
}

function OrderTable({
  lines,
  usFoods,
  expanded,
  onToggle,
}: {
  lines: OrderNeedLine[];
  usFoods: boolean;
  expanded: string | null;
  onToggle: (id: string) => void;
}) {
  return (
    <table className="data-table ordering-table">
      <thead>
        <tr>
          {usFoods ? <th>Product #</th> : null}
          <th>Description</th>
          <th>Pack size</th>
          <th>Need incl. buffer</th>
          <th>On hand</th>
          <th>Order qty</th>
          <th>Case/each</th>
          {usFoods ? <th>Est. price</th> : null}
        </tr>
      </thead>
      <tbody>
        {lines.map((line) => (
          <OrderRow key={line.ingredientId} line={line} usFoods={usFoods} open={expanded === line.ingredientId} onToggle={() => onToggle(line.ingredientId)} />
        ))}
      </tbody>
    </table>
  );
}

function OrderRow({
  line,
  usFoods,
  open,
  onToggle,
}: {
  line: OrderNeedLine;
  usFoods: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const columns = usFoods ? 8 : 6;
  return (
    <>
      <tr className="ordering-row">
        {usFoods ? <td>{line.productNumber || '—'}</td> : null}
        <td>
          <button
            type="button"
            className="btn quiet small"
            onClick={(event) => {
              event.stopPropagation();
              onToggle();
            }}
            aria-expanded={open}
          >
            {open ? '▾' : '▸'} {line.name}
          </button>
        </td>
        <td>{[line.packSize, line.packUnit].filter(Boolean).join(' ') || '—'}</td>
        <td>{line.needLabel}</td>
        <td>{line.onHandLabel}</td>
        <td>{line.orderQty}</td>
        <td>{line.caseOrEach}</td>
        {usFoods ? <td>{line.estimatedPrice ? `$${line.estimatedPrice}` : '—'}</td> : null}
      </tr>
      {open ? (
        <tr className="ordering-drivers">
          <td colSpan={columns}>
            <ul>
              {line.drivers.map((driver, index) => (
                <li key={`${driver.mealId}-${driver.recipeId}-${index}`}>
                  {formatDate(driver.date)} · {driver.mealName} · {driver.recipeName} · {driver.people} people · {formatDriver(driver.amount, driver.unit)}
                </li>
              ))}
            </ul>
          </td>
        </tr>
      ) : null}
    </>
  );
}

function formatDriver(amount: number, unit: string): string {
  return `${Math.round(amount * 100) / 100} ${unit}`.trim();
}

function PastLines({ orderId }: { orderId: string }) {
  const { data } = useKitchen();
  const lines = data.orderLines.filter((line) => line.orderId === orderId);
  if (lines.length === 0) return <p className="hint">No lines saved on this order.</p>;
  return (
    <ul>
      {lines.map((line) => {
        const name = data.ingredients.find((item) => item.id === line.ingredientId)?.name ?? line.ingredientId;
        return (
          <li key={line.id}>
            {name}: {line.quantity} {line.unit}
            {line.productNumber ? ` · #${line.productNumber}` : ''}
          </li>
        );
      })}
    </ul>
  );
}
