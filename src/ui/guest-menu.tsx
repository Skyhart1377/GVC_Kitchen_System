/**
 * Guest menu page: the same landscape sheet on screen and in print.
 * Toggles hide drinks or gluten-free substitutes. Fit scaling keeps one page.
 */

import { useMemo, useState } from 'react';
import { buildGuestMenu, fitGuestMenu, guestCell, guestSlotEmpty } from '../domain/guestMenu';
import { formatDateRange } from '../domain/dates';
import type { Retreat } from '../domain/models';
import { useKitchen } from './kitchen';

export function GuestMenuPage({ retreat, printButton = true }: { retreat: Retreat; printButton?: boolean }) {
  const { data } = useKitchen();
  const [showDrinks, setShowDrinks] = useState(true);
  const [showGf, setShowGf] = useState(true);
  const model = useMemo(() => buildGuestMenu(data, retreat), [data, retreat]);
  const fit = fitGuestMenu({
    dayCount: model.days.length,
    mealRows: model.slots.length,
    maxCellLines: model.maxCellLines,
    showDrinks,
    emptyRows: model.slots.filter((slot) => guestSlotEmpty(model, slot.slot)).length,
  });

  return (
    <div className="guest-menu-wrap">
      <div className="no-print guest-menu-tools">
        {printButton ? (
          <button type="button" className="btn primary" onClick={() => window.print()}>
            Print landscape PDF
          </button>
        ) : null}
        <label className="check">
          <input type="checkbox" checked={showDrinks} onChange={(event) => setShowDrinks(event.target.checked)} />
          <span>Show drinks</span>
        </label>
        <label className="check">
          <input type="checkbox" checked={showGf} onChange={(event) => setShowGf(event.target.checked)} />
          <span>Show GF substitutes</span>
        </label>
      </div>
      {!fit.fits ? (
        <p className="notice warn no-print" role="alert">
          This menu is too long for one landscape page, even at the smallest readable type. Nothing has been cut. Shorten the menu or split the retreat before printing.
        </p>
      ) : null}
      <article
        className="guest-page print-sheet print-kind-guest"
        style={{ fontSize: `${fit.fontPt}pt`, ['--guest-pad' as string]: `${fit.paddingPx}px` }}
      >
        <header className="guest-page-head">
          <h1>{retreat.name}</h1>
          <div className="guest-page-meta">
            <p>{formatDateRange(retreat.startDate, retreat.endDate)}</p>
            {retreat.eventType.trim() ? <p>Event Type: {retreat.eventType.trim()}</p> : null}
            <p>{model.spanLabel}</p>
          </div>
        </header>
        {model.days.length === 0 ? <p>No meals scheduled yet.</p> : null}
        {model.days.length > 0 ? (
          <div className="guest-grid" style={{ gridTemplateColumns: `7.2rem repeat(${model.days.length}, minmax(0, 1fr))` }}>
            <div className="guest-corner" />
            {model.days.map((day) => (
              <div key={day.date} className="guest-day">
                {day.weekday}
              </div>
            ))}
            {model.slots.map((slot) => (
              <GuestSlotRow key={slot.slot} slot={slot} days={model.days} model={model} showDrinks={showDrinks} showGf={showGf} />
            ))}
          </div>
        ) : null}
        <p className="guest-legend">(Dark red) = gluten-free substitute for the dish before it.</p>
      </article>
    </div>
  );
}

function GuestSlotRow({
  slot,
  days,
  model,
  showDrinks,
  showGf,
}: {
  slot: { slot: string; label: string; time: string };
  days: { date: string; weekday: string }[];
  model: ReturnType<typeof buildGuestMenu>;
  showDrinks: boolean;
  showGf: boolean;
}) {
  const empty = guestSlotEmpty(model, slot.slot);
  return (
    <>
      <div className={`guest-slot guest-slot-${slot.slot}${empty ? ' is-empty-row' : ''}`}>
        <strong>{slot.label}</strong>
        {slot.time ? <small>{slot.time}</small> : null}
      </div>
      {days.map((day) => {
        const cell = guestCell(model, day.date, slot.slot);
        return (
          <div key={`${day.date}-${slot.slot}`} className={empty ? 'guest-cell is-empty-row' : 'guest-cell'}>
            {cell ? (
              <>
                {cell.mealName ? <p className="guest-meal-name">{cell.mealName}</p> : null}
                <ul>
                  {cell.dishes.map((dish, index) => (
                    <li key={`${dish.name}-${index}`}>
                      {dish.name}
                      {showGf && dish.gfSubstitute ? <span className="guest-gf"> ({dish.gfSubstitute})</span> : null}
                    </li>
                  ))}
                </ul>
                {showDrinks ? (
                  <>
                    <hr />
                    <p className="guest-drinks">Drinks: {cell.drinks || '—'}</p>
                  </>
                ) : null}
              </>
            ) : null}
          </div>
        );
      })}
    </>
  );
}
