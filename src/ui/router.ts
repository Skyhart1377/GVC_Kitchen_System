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
  | { name: 'weeks'; id: string }
  | { name: 'popout'; retreatId: string; mealId: string }
  | { name: 'meal-prep'; retreatId: string; mealId: string }
  | { name: 'print'; id: string; kind: 'guest' | 'wall' | 'prep' }
  | { name: 'pantry' };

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
  if (section === 'pantry') return { name: 'pantry' };
  if (section === 'retreats' && id === 'new') return { name: 'retreat-new' };
  if (section === 'retreats' && id && extra === 'print' && (detail === 'guest' || detail === 'wall')) {
    return { name: 'retreat', id, editing: false, kitchen: false, view: 'guest' };
  }
  if (section === 'retreats' && id && extra === 'print' && detail === 'prep') {
    return { name: 'retreat', id, editing: false, kitchen: false, view: 'prep' };
  }
  if (section === 'retreats' && id && extra === 'board' && detail) return { name: 'popout', retreatId: id, mealId: detail };
  if (section === 'retreats' && id && extra === 'meals' && detail) return { name: 'meal-prep', retreatId: id, mealId: detail };
  if (section === 'retreats' && id && extra === 'weeks') return { name: 'weeks', id };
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
  if (route.name === 'retreat' || route.name === 'retreat-new' || route.name === 'print' || route.name === 'weeks' || route.name === 'popout' || route.name === 'meal-prep') {
    return 'retreats';
  }
  return route.name;
}
