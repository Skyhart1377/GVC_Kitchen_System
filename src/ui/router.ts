/** Hash routes so GitHub Pages can host the app without a server rewrite. */

import { useEffect, useState } from 'react';

export type Route =
  | { name: 'home' }
  | { name: 'settings' }
  | { name: 'ingredients' }
  | { name: 'ingredient'; id: string }
  | { name: 'recipes' }
  | { name: 'recipe'; id: string }
  | { name: 'templates' }
  | { name: 'template'; id: string }
  | { name: 'retreats' }
  | { name: 'retreat-new' }
  | { name: 'retreat'; id: string; editing: boolean };

export function parseRoute(hash: string): Route {
  const path = (hash.replace(/^#/, '') || '/').split('?')[0] ?? '/';
  const parts = path.split('/').filter(Boolean).map((part) => decodeURIComponent(part));
  const [section, id, extra] = parts;
  if (!section) return { name: 'home' };
  if (section === 'settings') return { name: 'settings' };
  if (section === 'ingredients') return id ? { name: 'ingredient', id } : { name: 'ingredients' };
  if (section === 'recipes') return id ? { name: 'recipe', id } : { name: 'recipes' };
  if (section === 'templates') return id ? { name: 'template', id } : { name: 'templates' };
  if (section === 'retreats' && id === 'new') return { name: 'retreat-new' };
  if (section === 'retreats' && id) return { name: 'retreat', id, editing: extra === 'edit' };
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
  if (route.name === 'retreat' || route.name === 'retreat-new') return 'retreats';
  return route.name;
}
