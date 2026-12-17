/** Small pieces shared by every screen: fields, notices, and delete confirmation. */

import { useState, type FormEvent, type ReactNode } from 'react';
import { joinTags, splitTags } from '../domain/catalog';

export function Page({ narrow, children }: { narrow?: boolean; children: ReactNode }) {
  return <div className={narrow ? 'page page-narrow' : 'page'}>{children}</div>;
}

export function PageHead({ title, lede, children }: { title: string; lede?: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <div>
        <h1>{title}</h1>
        {lede ? <p className="lede">{lede}</p> : null}
      </div>
      {children ? <div className="page-actions">{children}</div> : null}
    </header>
  );
}

export function Notice({ tone = 'info', children }: { tone?: 'info' | 'warn' | 'bad'; children: ReactNode }) {
  return (
    <p className={`notice ${tone === 'info' ? '' : tone}`.trim()} role={tone === 'bad' ? 'alert' : undefined}>
      {children}
    </p>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint ? <small className="hint">{hint}</small> : null}
    </label>
  );
}

export function TagChecks({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly (readonly [string, string])[];
  value: string;
  onChange: (next: string) => void;
}) {
  const selected = new Set(splitTags(value));
  return (
    <fieldset className="check-grid">
      <legend>{legend}</legend>
      {options.map(([key, label]) => (
        <label key={key} className="check">
          <input
            type="checkbox"
            checked={selected.has(key)}
            onChange={() => {
              const next = new Set(selected);
              if (next.has(key)) next.delete(key);
              else next.add(key);
              onChange(joinTags(options.map(([id]) => id).filter((id) => next.has(id))));
            }}
          />
          <span>{label}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function ConfirmButton({
  label,
  question,
  onConfirm,
  disabled,
}: {
  label: string;
  question: string;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" className="btn danger" disabled={disabled} onClick={() => setOpen(true)}>
        {label}
      </button>
    );
  }
  return (
    <span className="confirm">
      <span>{question}</span>
      <button type="button" className="btn danger small" onClick={onConfirm}>
        Yes, delete
      </button>
      <button type="button" className="btn quiet small" onClick={() => setOpen(false)}>
        Cancel
      </button>
    </span>
  );
}

export function SearchField({ value, onChange, placeholder }: { value: string; onChange: (next: string) => void; placeholder: string }) {
  return (
    <input
      className="search"
      type="search"
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      aria-label={placeholder}
    />
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function errorText(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.';
}

export function onSubmit(run: () => void) {
  return (event: FormEvent) => {
    event.preventDefault();
    run();
  };
}

export function byName<T extends { name: string }>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}
