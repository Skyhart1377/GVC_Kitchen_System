/**
 * Compact tiles for the lists, and the only right-hand drawer in the app.
 * The name is a link to the full page. Details is the only control that opens the drawer.
 */

import { useEffect, useRef, type ReactNode } from 'react';
import { storageKind, type StorageKind } from '../domain/storage';

export function TileGrid({ children }: { children: ReactNode }) {
  return <ul className="tile-grid">{children}</ul>;
}

export function SmallTile({
  href,
  name,
  tags,
  onDetails,
  icon,
  attention,
}: {
  href: string;
  name: string;
  tags: { text: string; tone?: string }[];
  onDetails?: () => void;
  icon?: ReactNode;
  attention?: boolean;
}) {
  return (
    <li>
      <article className={attention ? 'tile is-attention' : 'tile'}>
        <div className="tile-top">
          {icon}
          <a className="tile-name" href={href}>
            {name}
          </a>
        </div>
        <div className="tile-foot">
          <p className="tile-tags">
            {tags.slice(0, 2).map((tag) => (
              <span key={tag.text} className={tag.tone ? `tag ${tag.tone}` : 'tag'}>
                {tag.text}
              </span>
            ))}
          </p>
          {onDetails ? (
            <button type="button" className="btn small tile-details" onClick={onDetails}>
              Details
            </button>
          ) : null}
        </div>
      </article>
    </li>
  );
}

export function QuickDrawer({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="drawer-root">
      <button type="button" className="drawer-scrim" aria-label="Close details" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-head">
          <h2>{title}</h2>
          <button ref={closeRef} type="button" className="btn small quiet" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}

const ICON = {
  width: 16,
  height: 16,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true as const,
  focusable: false as const,
};

export function StorageIcon({ location, title }: { location: string; title?: string }) {
  const kind = storageKind(location);
  return (
    <svg {...ICON} className="storage-icon" role={title ? 'img' : undefined} aria-label={title}>
      {paths(kind)}
    </svg>
  );
}

function paths(kind: StorageKind): ReactNode {
  if (kind === 'dry') {
    return (
      <>
        <rect x="2.5" y="4.5" width="11" height="8" rx="1" />
        <path d="M2.5 8h11M8 4.5v8" />
      </>
    );
  }
  if (kind === 'fridge') {
    return (
      <>
        <rect x="4" y="1.5" width="8" height="13" rx="1.2" />
        <path d="M4 7h8M10.2 4v1.4M10.2 9.6v1.8" />
      </>
    );
  }
  if (kind === 'freezer') {
    return <path d="M8 1.8v12.4M3.2 4.4 12.8 11.6M12.8 4.4 3.2 11.6" />;
  }
  if (kind === 'cove') {
    return (
      <>
        <path d="M2 6.2h12v2.2c0 2.2-2.2 3.8-6 3.8s-6-1.6-6-3.8V6.2z" />
        <path d="M6 6.2V4h4v2.2" />
      </>
    );
  }
  if (kind === 'clean') {
    return (
      <>
        <rect x="5" y="6" width="5.2" height="7.5" rx="1" />
        <path d="M6.6 6V3.4h2.6V6M9.2 3.4c1.6 0 2.6.5 2.6 1.5" />
      </>
    );
  }
  return (
    <>
      <path d="M2.4 8.2 7.2 3h5.4v5.4L7.8 13.2 2.4 8.2z" />
      <circle cx="10.2" cy="5.5" r="0.8" fill="currentColor" stroke="none" />
    </>
  );
}

export function dietTone(label: string): string {
  const text = label.toLowerCase();
  if ((text.includes('gluten') && text.includes('dairy')) || text.includes('gf + df') || text.includes('gluten + dairy')) {
    return 'tag-both';
  }
  if (text.includes('gluten')) return 'tag-gf';
  if (text.includes('dairy')) return 'tag-df';
  if (text.includes('allerg') || text === 'other' || text.startsWith('other')) return 'tag-allergy';
  return '';
}
