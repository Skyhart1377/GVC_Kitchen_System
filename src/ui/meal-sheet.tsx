/** Scaled dishes, altitude flags, dietary swaps, and the oven plan for one meal. */

import { dishRoleLabel } from '../domain/catalog';
import type { PresentedMeal, TemplateService } from '../domain/archive';

export function MealSheet({ presented, large = false }: { presented: PresentedMeal; large?: boolean }) {
  return (
    <div className={large ? 'scaled kitchen-sheet' : 'scaled'}>
      {presented.service ? <ServiceNotes service={presented.service} /> : null}
      {presented.dishes.map((dish) => (
        <section key={`${dish.view.id}:${dish.role}`}>
          <h3>
            {dish.customLabel || dish.view.name}{' '}
            {dish.view.estimated ? <span className="badge">Estimated</span> : null}{' '}
            <span className="hint">{dishRoleLabel(dish.role)} · {dish.portionLabel || `${dish.people} people`}</span>
          </h3>
          {dish.view.missingSnapshot ? <p className="hint">No frozen copy of this recipe was stored, so this is the live recipe.</p> : null}
          {dish.ovenNote ? <p className="altitude">{dish.ovenNote}</p> : null}
          {dish.rows.length === 0 ? <p className="hint">No ingredient lines yet.</p> : null}
          <ul>
            {dish.rows.map((row, index) => (
              <li key={`${dish.view.id}:${index}`}>
                <span>{row.ingredientName}</span>
                <strong>{row.totalLabel}</strong>
                <small>
                  {row.perPersonLabel} per person{row.prepNote ? ` · ${row.prepNote}` : ''}
                </small>
                {row.flag ? <p className="altitude">{row.flag.text}</p> : null}
                {row.rawLabel ? <small>{row.rawLabel}</small> : null}
              </li>
            ))}
          </ul>
          {dish.swaps.map((swap) => (
            <div key={swap.tag} className="swap-block">
              <h4>
                Also cook {swap.view.name} <span className="hint">{swap.label} · {swap.count} people, on top of the full meal</span>
              </h4>
              {swap.ovenNote ? <p className="altitude">{swap.ovenNote}</p> : null}
              <ul>
                {swap.rows.map((row, index) => (
                  <li key={`${swap.tag}:${index}`}>
                    <span>{row.ingredientName}</span>
                    <strong>{row.totalLabel}</strong>
                    <small>{row.perPersonLabel} per person</small>
                    {row.flag ? <p className="altitude">{row.flag.text}</p> : null}
                {row.rawLabel ? <small>{row.rawLabel}</small> : null}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
      <OvenPlanView plan={presented.oven} />
    </div>
  );
}

export function ServiceNotes({ service }: { service: TemplateService }) {
  return (
    <section className="service-notes">
      {service.drinks ? <p><strong>Drinks. </strong>{service.drinks}</p> : null}
      {service.dressings ? <p><strong>Dressings. </strong>{service.dressings}</p> : null}
      {service.pansAndUtensils ? <p><strong>Pans and utensils. </strong>{service.pansAndUtensils}</p> : null}
      {service.chaferCount > 0 ? <p><strong>Chafers. </strong>{service.chaferCount}</p> : null}
      {service.prepTimeline ? <p><strong>Prep. </strong>{service.prepTimeline}</p> : null}
    </section>
  );
}

export function OvenPlanView({ plan }: { plan: PresentedMeal['oven'] }) {
  if (plan.cavities.length === 0) return <p className="hint">No oven pans on this meal.</p>;
  return (
    <section className="oven-plan">
      <h3>Ovens</h3>
      {plan.warnings.map((warning) => (
        <p key={warning} className={plan.fits ? 'notice warn' : 'notice bad'}>
          {warning}
        </p>
      ))}
      {plan.fits && plan.warnings.length === 0 ? <p className="hint">Fits in the Blodgett.</p> : null}
      <ul className="plain-list">
        {plan.cavities.map((cavity) => (
          <li key={cavity.id}>
            <strong>{cavity.label}</strong>
            <span>
              {cavity.setting} · {cavity.summary}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
