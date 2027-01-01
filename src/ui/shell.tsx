/**
 * The frame: left navigation, the theme switch, and a slim search bar.
 * Page search filters the open section. Find anything jumps across the book.
 */

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { href, isPopoutMode, navSection, useRoute } from './router';
import { useKitchen } from './kitchen';
import { useSearchBar } from './search';

const LINKS = [
  { id: 'home', path: '/', label: 'Home' },
  { id: 'retreats', path: '/retreats', label: 'Retreats' },
  { id: 'meal-blocks', path: '/meal-blocks', label: 'Meal Blocks' },
  { id: 'recipes', path: '/recipes', label: 'Recipes' },
  { id: 'groups', path: '/groups', label: 'Groups' },
  { id: 'inventory', path: '/inventory', label: 'Inventory' },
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
  const search = useSearchBar();
  const [navOpen, setNavOpen] = useState(false);
  // A kitchen-board route, or a retreat pop-out, hides the left menu and the top bar.
  const bare = (route.name === 'retreat' && route.view === 'board') || isPopoutMode();
  const when = kitchen.cachedAt
    ? new Date(kitchen.cachedAt).toLocaleString(undefined, { hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })
    : '';

  useEffect(() => {
    setNavOpen(false);
  }, [route]);

  if (bare) {
    return <div className={isPopoutMode() ? 'shell is-board is-popout' : 'shell is-board'}>{children}</div>;
  }

  return (
    <div className="shell">
      <a className="skip" href="#content">
        Skip to content
      </a>
      {navOpen ? <button type="button" className="nav-scrim" aria-label="Close menu" onClick={() => setNavOpen(false)} /> : null}
      <aside className={navOpen ? 'sidebar open' : 'sidebar'}>
        <a className="brand" href={href('/')}>
          <img className="brand-logo" src="./icon-192.png" alt="" />
          <span className="brand-copy">
            <span className="brand-camp">Grand View Camp</span>
            <span className="brand-name">Kitchen</span>
          </span>
        </a>
        <nav className="nav" aria-label="Sections">
          {LINKS.map((link) => (
            <a key={link.id} className={section === link.id ? 'nav-link active' : 'nav-link'} href={href(link.path)} aria-current={section === link.id ? 'page' : undefined}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          <button
            type="button"
            className={theme === 'dark' ? 'theme-switch is-dark' : 'theme-switch is-light'}
            aria-pressed={theme === 'dark'}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            onClick={onToggleTheme}
          >
            <span className="theme-knob" aria-hidden="true">
              {theme === 'dark' ? <MoonIcon /> : <SunIcon />}
            </span>
          </button>
          <p className="brand-foot">{kitchen.practice ? 'Practice notebook' : kitchen.email || 'Signed in'} · 8,300 ft</p>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
          <button
            type="button"
            className="nav-toggle"
            aria-label={navOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={navOpen}
            onClick={() => setNavOpen((open) => !open)}
          >
            <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
              <path d="M3 5h12M3 9h12M3 13h12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <div className="topbar-search">
            <input
              className="search page-search"
              type="search"
              value={search.query}
              placeholder={search.placeholder}
              aria-label={search.placeholder}
              autoComplete="off"
              onChange={(event) => search.setQuery(event.target.value)}
            />
            <FindAnything />
          </div>
        </header>
        <div className="banners">
          {kitchen.practice ? (
            <p className="notice">
              Practice notebook on this browser. Nothing is written to Google. Connect a spreadsheet in Settings when you are ready.{' '}
              <button
                type="button"
                className="btn small"
                onClick={() => {
                  if (kitchen.data.retreats.length > 0 && !window.confirm('Replace the practice notebook with the sample retreat?')) return;
                  void kitchen.loadSamplePractice();
                }}
              >
                Load sample retreat
              </button>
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

interface Hit {
  id: string;
  kind: string;
  label: string;
  detail: string;
  path: string;
}

function FindAnything() {
  const { data } = useKitchen();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const needle = text.trim().toLowerCase();
  const hits = useMemo(() => {
    if (!needle) return [];
    const found: Hit[] = [];
    for (const recipe of data.recipes) {
      if (`${recipe.name} ${recipe.category} ${recipe.notes}`.toLowerCase().includes(needle)) {
        found.push({ id: recipe.id, kind: 'Recipe', label: recipe.name, detail: recipe.category || 'Recipe', path: `/recipes/${recipe.id}` });
      }
    }
    for (const retreat of data.retreats) {
      if (`${retreat.name} ${retreat.season} ${retreat.eventType} ${retreat.notes}`.toLowerCase().includes(needle)) {
        found.push({ id: retreat.id, kind: 'Retreat', label: retreat.name, detail: `${retreat.season} ${retreat.year}`.trim(), path: `/retreats/${retreat.id}` });
      }
    }
    for (const item of data.ingredients) {
      if (`${item.name} ${item.category} ${item.vendor}`.toLowerCase().includes(needle)) {
        found.push({ id: item.id, kind: 'Ingredient', label: item.name, detail: item.category || 'Ingredient', path: `/ingredients/${item.id}` });
      }
    }
    for (const profile of data.groupProfiles) {
      if (`${profile.name} ${profile.eventType} ${profile.notes} ${profile.favoriteMeals}`.toLowerCase().includes(needle)) {
        found.push({ id: profile.id, kind: 'Group', label: profile.name, detail: profile.eventType || 'Group', path: `/groups/${profile.id}` });
      }
    }
    return found.slice(0, 12);
  }, [data, needle]);

  useEffect(() => {
    function onDoc(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div className="find" ref={box}>
      <input
        className="search"
        type="search"
        value={text}
        placeholder="Find anything"
        aria-label="Find anything"
        aria-expanded={open && needle.length > 0}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false);
          if (event.key === 'Enter' && hits[0]) {
            window.location.hash = hits[0].path;
            setOpen(false);
            setText('');
          }
        }}
      />
      {open && needle ? (
        <ul className="find-results" role="listbox">
          {hits.length === 0 ? <li className="find-empty">Nothing matches.</li> : null}
          {hits.map((hit) => (
            <li key={`${hit.kind}-${hit.id}`}>
              <a
                href={href(hit.path)}
                onClick={() => {
                  setOpen(false);
                  setText('');
                }}
              >
                <span className="find-kind">{hit.kind}</span>
                <strong>{hit.label}</strong>
                <span>{hit.detail}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function SunIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle cx="7" cy="7" r="2.4" fill="currentColor" />
      <path d="M7 1.2v1.6M7 11.2v1.6M1.2 7h1.6M11.2 7h1.6M2.8 2.8l1.1 1.1M10.1 10.1l1.1 1.1M11.2 2.8l-1.1 1.1M3.9 10.1l-1.1 1.1" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M8.2 1.6a4.8 4.8 0 1 0 4.2 7.2 4.2 4.2 0 0 1-4.2-7.2z" fill="currentColor" />
    </svg>
  );
}
