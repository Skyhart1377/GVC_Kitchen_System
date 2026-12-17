/** Right-hand details drawer. The list stays put behind it. */

import type { ReactNode } from 'react';

export function Drawer({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="ref-backdrop" onClick={onClose} role="presentation">
      <aside className="ref-drawer" role="dialog" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <header className="drawer-head">
          <h2>{title}</h2>
          <button type="button" className="btn quiet small" onClick={onClose}>
            Close
          </button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>
  );
}

export function MountainCard({
  name,
  tone,
  meta,
  tags,
  onOpen,
}: {
  name: string;
  tone: number;
  meta: string;
  tags?: string[];
  onOpen: () => void;
}) {
  return (
    <article className="gvc-card">
      <button type="button" className={`gvc-card-hit tone-${tone % 6}`} onClick={onOpen}>
        <span className="gvc-art" aria-hidden="true">
          <span className="gvc-initial">{(name.trim()[0] || 'G').toUpperCase()}</span>
        </span>
        <span className="gvc-card-body">
          <strong>{name}</strong>
          <span className="hint">{meta}</span>
          {tags && tags.length > 0 ? (
            <span className="chips">
              {tags.map((tag) => (
                <span key={tag} className="chip">
                  {tag}
                </span>
              ))}
            </span>
          ) : null}
          <span className="details-link">Details ›</span>
        </span>
      </button>
    </article>
  );
}
