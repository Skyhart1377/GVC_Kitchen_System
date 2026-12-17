/** The frame around every screen: camp name, section links, and the theme switch. */

import type { ReactNode } from 'react';
import { href, navSection, useRoute } from './router';
import { useKitchen } from './kitchen';

const LINKS = [
  { id: 'home', path: '/', label: 'Home' },
  { id: 'ingredients', path: '/ingredients', label: 'Ingredients' },
  { id: 'recipes', path: '/recipes', label: 'Recipes' },
  { id: 'templates', path: '/templates', label: 'Templates' },
  { id: 'retreats', path: '/retreats', label: 'Retreats' },
];

export function Shell({
  theme,
  onToggleTheme,
  children,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  children: ReactNode;
}) {
  const route = useRoute();
  const section = navSection(route);
  const kitchen = useKitchen();
  const when = kitchen.cachedAt
    ? new Date(kitchen.cachedAt).toLocaleString(undefined, { hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })
    : '';

  return (
    <div className="shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      <aside className="sidebar">
        <a className="brand" href={href('/')}>
          <span className="brand-kicker">Grand View Camp</span>
          <span className="brand-name">Kitchen</span>
        </a>
        <nav className="nav" aria-label="Sections">
          {LINKS.map((link) => (
            <a key={link.id} className={section === link.id ? 'nav-link active' : 'nav-link'} href={href(link.path)}>
              {link.label}
            </a>
          ))}
        </nav>
        <p className="brand-foot">8,300 ft</p>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <p className="who">{kitchen.practice ? 'Practice notebook' : kitchen.email || 'Signed in'}</p>
          <div className="topbar-actions">
            <button type="button" className="btn quiet small" onClick={onToggleTheme}>
              {theme === 'dark' ? 'Light mode' : 'Dark mode'}
            </button>
            <a className="btn quiet small" href={href('/settings')}>
              Settings
            </a>
          </div>
        </header>
        <div className="banners">
          {kitchen.practice ? (
            <p className="notice">
              Practice notebook on this browser. Nothing is written to Google. Connect a spreadsheet in Settings when you are ready.
            </p>
          ) : null}
          {kitchen.offline ? (
            <p className="notice warn">
              Showing the copy saved on this computer{when ? ` at ${when}` : ''}. The spreadsheet could not be reached.
            </p>
          ) : null}
          {kitchen.error ? (
            <p className="notice bad" role="alert">
              {kitchen.error}
            </p>
          ) : null}
          {kitchen.data.missingTables.length > 0 && !kitchen.loading ? (
            <p className="notice warn">
              This spreadsheet is missing {kitchen.data.missingTables.length === 1 ? 'a tab' : 'some tabs'}. Existing rows are untouched.{' '}
              {kitchen.canEdit ? <a href={href('/settings')}>Add them in Settings</a> : 'The editor account can add them from Settings.'}
            </p>
          ) : null}
          {!kitchen.canEdit && !kitchen.practice ? (
            <p className="notice">
              Signed in as {kitchen.email}. Only {kitchen.connection.mode === 'sheet' ? kitchen.connection.ownerEmail : 'the editor'} can change the kitchen book. You can look through everything.
            </p>
          ) : null}
        </div>
        <main id="content">{children}</main>
      </div>
    </div>
  );
}
