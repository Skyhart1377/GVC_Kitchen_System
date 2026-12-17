/**
 * Left navigation stays the way Scott likes it.
 * Settings and the theme switch live in that sidebar.
 * The top of the page is only a slim title strip and a rainbow line.
 * On a phone the sidebar becomes a drawer opened from the top-left.
 */

import { useState, type ReactNode } from 'react';
import { href, navSection, useRoute } from './router';
import { useKitchen } from './kitchen';
import { ThemeSwitch } from './theme-switch';

const LINKS = [
  { id: 'home', path: '/', label: 'Home' },
  { id: 'ingredients', path: '/ingredients', label: 'Ingredients' },
  { id: 'recipes', path: '/recipes', label: 'Recipes' },
  { id: 'templates', path: '/templates', label: 'Templates' },
  { id: 'retreats', path: '/retreats', label: 'Retreats' },
  { id: 'pantry', path: '/pantry', label: 'Pantry' },
  { id: 'settings', path: '/settings', label: 'Settings' },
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
  const [menuOpen, setMenuOpen] = useState(false);
  const when = kitchen.cachedAt
    ? new Date(kitchen.cachedAt).toLocaleString(undefined, { hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })
    : '';

  return (
    <div className="shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      {menuOpen ? <button type="button" className="nav-backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} /> : null}
      <aside className={menuOpen ? 'sidebar open' : 'sidebar'}>
        <a className="brand" href={href('/')} onClick={() => setMenuOpen(false)}>
          <img className="brand-logo" src={`${import.meta.env.BASE_URL}logo.png`} alt="" />
          <span className="brand-text">
            <span className="brand-kicker">Grand View Camp</span>
            <span className="brand-name">Kitchen</span>
          </span>
        </a>
        <nav className="nav" aria-label="Sections">
          {LINKS.map((link) => (
            <a
              key={link.id}
              className={section === link.id ? 'nav-link active' : 'nav-link'}
              href={href(link.path)}
              onClick={() => setMenuOpen(false)}
            >
              {link.label}
            </a>
          ))}
        </nav>
        <div className="brand-foot">
          <ThemeSwitch theme={theme} onToggle={onToggleTheme} />
          <span>8,300 ft</span>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button type="button" className="hamburger" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <span />
            <span />
            <span />
          </button>
          <p className="who">{kitchen.practice ? 'Practice notebook' : kitchen.email || 'Signed in'}</p>
        </header>
        <div className="rainbow" aria-hidden="true" />
        <div className="banners">
          {kitchen.practice ? (
            <p className="notice">
              Practice notebook on this browser. Nothing is written to Google. Connect a spreadsheet in Settings when you are ready.
            </p>
          ) : null}
          {kitchen.offline ? (
            <p className="notice warn">
              Showing this week's saved copy{when ? ` from ${when}` : ''}. The spreadsheet could not be reached.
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
              Signed in as {kitchen.email}. Only {kitchen.connection.mode === 'sheet' ? kitchen.connection.ownerEmail : 'the editor'} can change the kitchen book.
            </p>
          ) : null}
        </div>
        <main id="content">{children}</main>
      </div>
    </div>
  );
}
