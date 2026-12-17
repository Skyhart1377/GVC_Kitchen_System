/** Hash routes so GitHub Pages can host the app without a server rewrite. */

import { useEffect, useState } from 'react';

export type RetreatView = 'calendar' | 'prep' | 'oven' | 'ordering' | 'guest' | 'board';

export type Route =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'ingredients' }
  | { name: 'ingredient'; id: string }
  | { name: 'recipes' }
  | { name: 'recipe'; id: string }
  | { name: 'templates' }
  | { name: 'template'; id: string }
  | { name: 'groups' }
  | { name: 'group'; id: string }
  | { name: 'retreats' }
  | { name: 'retreat-new' }
  | { name: 'retreat'; id: string; editing: boolean; kitchen: boolean; view: RetreatView }
  | { name: 'print'; id: string; kind: 'guest' | 'wall' | 'prep' };

const RETREAT_VIEWS: readonly RetreatView[] = ['calendar', 'prep', 'oven', 'ordering', 'guest', 'board'];

export function parseRoute(hash: string): Route {
  const path = (hash.replace(/^#/, '') || '/').split('?')[0] ?? '/';
  const parts = path.split('/').filter(Boolean).map((part) => decodeURIComponent(part));
  const [section, id, extra, detail] = parts;
  if (!section) return { name: 'home' };
  if (section === 'settings') return { name: 'settings' };
  if (section === 'ingredients') return id ? { name: 'ingredient', id } : { name: 'ingredients' };
  if (section === 'recipes') return id ? { name: 'recipe', id } : { name: 'recipes' };
  if (section === 'templates') return id ? { name: 'template', id } : { name: 'templates' };
  if (section === 'groups') return id ? { name: 'group', id } : { name: 'groups' };
  if (section === 'retreats' && id === 'new') return { name: 'retreat-new' };
  if (section === 'retreats' && id && extra === 'print' && (detail === 'guest' || detail === 'wall' || detail === 'prep')) {
    return { name: 'print', id, kind: detail };
  }
  if (section === 'retreats' && id) {
    const view = (RETREAT_VIEWS as readonly string[]).includes(extra ?? '') ? (extra as RetreatView) : 'calendar';
    return { name: 'retreat', id, editing: extra === 'edit', kitchen: extra === 'kitchen', view };
  }
  if (section === 'retreats') return { name: 'retreats' };
  return { name: 'home' };
}

export function href(path: string): string {
  return `#${path.startsWith('/') ? path : `/${path}`}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navSection(route: Route): string {
  if (route.name === 'ingredient') return 'ingredients';
  if (route.name === 'recipe') return 'recipes';
  if (route.name === 'template') return 'templates';
  if (route.name === 'group') return 'groups';
  if (route.name === 'retreat' || route.name === 'retreat-new' || route.name === 'print') return 'retreats';
  return route.name;
}
