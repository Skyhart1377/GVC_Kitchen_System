/** Hash routes so GitHub Pages can host the app without a server rewrite. */

import { useEffect, useState } from 'react';

export type RetreatView = 'calendar' | 'oven' | 'ordering' | 'guest' | 'board';

export type Route =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'ingredients' }
  | { name: 'ingredient'; id: string }
  | { name: 'inventory'; tab: 'ingredients' | 'pantry' }
  | { name: 'recipes' }
  | { name: 'recipe'; id: string }
  | { name: 'templates' }
  | { name: 'template'; id: string }
  | { name: 'groups' }
  | { name: 'group'; id: string }
  | { name: 'retreats' }
  | { name: 'retreat-new' }
  | { name: 'retreat'; id: string; editing: boolean; kitchen: boolean; view: RetreatView }
  | { name: 'weeks'; id: string }
  | { name: 'popout'; retreatId: string; mealId: string }
  | { name: 'meal-prep'; retreatId: string; mealId: string }
  | { name: 'print'; id: string; kind: 'guest' | 'wall' | 'prep' }
  | { name: 'pantry' };

const RETREAT_VIEWS: readonly RetreatView[] = ['calendar', 'oven', 'ordering', 'guest', 'board'];

function splitHash(hash: string): { path: string; query: URLSearchParams } {
  const raw = hash.replace(/^#/, '') || '/';
  const cut = raw.indexOf('?');
  const path = (cut === -1 ? raw : raw.slice(0, cut)) || '/';
  const query = new URLSearchParams(cut === -1 ? '' : raw.slice(cut + 1));
  return { path, query };
}

export function hashQuery(hash: string): URLSearchParams {
  return splitHash(hash).query;
}

/** True when this window was opened as a retreat pop-out. */
export function isPopoutMode(hash = typeof window === 'undefined' ? '' : window.location.hash): boolean {
  return hashQuery(hash).get('popout') === '1';
}

export function parseRoute(hash: string): Route {
  const { path, query } = splitHash(hash);
  const parts = path.split('/').filter(Boolean).map((part) => decodeURIComponent(part));
  const [section, id, extra, detail] = parts;
  if (!section) return { name: 'home' };
  if (section === 'settings') return { name: 'settings' };
  if (section === 'inventory') return { name: 'inventory', tab: query.get('tab') === 'pantry' ? 'pantry' : 'ingredients' };
  if (section === 'ingredients') return id ? { name: 'ingredient', id } : { name: 'inventory', tab: 'ingredients' };
  if (section === 'recipes') return id ? { name: 'recipe', id } : { name: 'recipes' };
  // Old Templates links still open Meal Blocks.
  if (section === 'templates' || section === 'meal-blocks') return id ? { name: 'template', id } : { name: 'templates' };
  if (section === 'groups') return id ? { name: 'group', id } : { name: 'groups' };
  if (section === 'pantry') return { name: 'inventory', tab: 'pantry' };
  if (section === 'retreats' && id === 'new') return { name: 'retreat-new' };
  if (section === 'retreats' && id && extra === 'print' && (detail === 'guest' || detail === 'wall')) {
    return { name: 'retreat', id, editing: false, kitchen: false, view: 'guest' };
  }
  // The old whole-retreat prep plan is gone. Those bookmarks open the calendar.
  if (section === 'retreats' && id && extra === 'print' && detail === 'prep') {
    return { name: 'retreat', id, editing: false, kitchen: false, view: 'calendar' };
  }
  if (section === 'retreats' && id && extra === 'board' && detail) return { name: 'popout', retreatId: id, mealId: detail };
  if (section === 'retreats' && id && extra === 'meals' && detail) return { name: 'meal-prep', retreatId: id, mealId: detail };
  if (section === 'retreats' && id && extra === 'weeks') return { name: 'weeks', id };
  if (section === 'retreats' && id) {
    // Prep plan used to be its own tab. Treat that path as the calendar.
    const viewName = extra === 'prep' ? 'calendar' : extra;
    const view = (RETREAT_VIEWS as readonly string[]).includes(viewName ?? '') ? (viewName as RetreatView) : 'calendar';
    return { name: 'retreat', id, editing: extra === 'edit', kitchen: extra === 'kitchen', view };
  }
  if (section === 'retreats') return { name: 'retreats' };
  return { name: 'home' };
}

/** Send old bookmarks to the names Scott sees now, and keep a pop-out flag. */
export function canonicalHash(hash: string): string | null {
  const { path, query } = splitHash(hash);
  const parts = path.split('/').filter(Boolean);
  const [section, id] = parts;
  let nextPath: string | null = null;
  if (section === 'templates') nextPath = id ? `/meal-blocks/${id}` : '/meal-blocks';
  else if (section === 'ingredients' && !id) nextPath = '/inventory';
  else if (section === 'pantry') {
    nextPath = '/inventory';
    query.set('tab', 'pantry');
  } else if (section === 'retreats' && id && (parts[2] === 'prep' || (parts[2] === 'print' && parts[3] === 'prep'))) {
    nextPath = `/retreats/${id}`;
  }
  if (!nextPath) return null;
  const search = query.toString();
  return `#${nextPath}${search ? `?${search}` : ''}`;
}

export function href(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const cut = normalized.indexOf('?');
  const pathname = cut === -1 ? normalized : normalized.slice(0, cut);
  const params = new URLSearchParams(cut === -1 ? '' : normalized.slice(cut + 1));
  // Links inside a pop-out window stay in that window's retreat view.
  if (typeof window !== 'undefined' && isPopoutMode() && !params.has('popout')) params.set('popout', '1');
  const query = params.toString();
  return `#${pathname}${query ? `?${query}` : ''}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      const redirected = canonicalHash(window.location.hash);
      if (redirected && redirected !== window.location.hash) {
        window.location.replace(`${window.location.pathname}${window.location.search}${redirected}`);
        return;
      }
      setRoute(parseRoute(window.location.hash));
    };
    onChange();
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navSection(route: Route): string {
  if (route.name === 'ingredient' || route.name === 'ingredients' || route.name === 'inventory' || route.name === 'pantry') return 'inventory';
  if (route.name === 'recipe') return 'recipes';
  if (route.name === 'template' || route.name === 'templates') return 'meal-blocks';
  if (route.name === 'group') return 'groups';
  if (route.name === 'retreat' || route.name === 'retreat-new' || route.name === 'print' || route.name === 'weeks' || route.name === 'popout' || route.name === 'meal-prep') {
    return 'retreats';
  }
  return route.name;
}

/** The retreat this pop-out window is allowed to stay inside. */
export function retreatIdForRoute(route: Route): string | null {
  if (route.name === 'retreat') return route.id;
  if (route.name === 'meal-prep' || route.name === 'popout') return route.retreatId;
  if (route.name === 'weeks') return route.id;
  if (route.name === 'print') return route.id;
  return null;
}
