/** Page search lives in the top bar. Each screen reads the same query. */

import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { navSection, useRoute, type Route } from './router';

interface SearchBar {
  query: string;
  setQuery: (value: string) => void;
  placeholder: string;
}

const SearchContext = createContext<SearchBar | null>(null);

function placeholderFor(route: Route): string {
  if (route.name === 'retreat' || route.name === 'print') return 'Search this retreat';
  const section = navSection(route);
  if (section === 'ingredients') return 'Search ingredients';
  if (section === 'recipes') return 'Search recipes';
  if (section === 'templates') return 'Search templates';
  if (section === 'retreats') return 'Search retreats';
  if (section === 'groups') return 'Search group profiles';
  if (section === 'pantry') return 'Search pantry';
  if (section === 'settings') return 'Search settings';
  if (section === 'home') return 'Search retreats on this page';
  return 'Search this page';
}

export function SearchProvider({ children }: { children: ReactNode }) {
  const route = useRoute();
  const section = navSection(route);
  const [query, setQuery] = useState('');
  const [sectionKey, setSectionKey] = useState(section);
  if (sectionKey !== section) {
    setSectionKey(section);
    setQuery('');
  }
  const placeholder = placeholderFor(route);
  const api = useMemo(() => ({ query, setQuery, placeholder }), [query, placeholder]);
  return <SearchContext.Provider value={api}>{children}</SearchContext.Provider>;
}

export function usePageQuery(): string {
  return useContext(SearchContext)?.query ?? '';
}

export function useSearchBar(): SearchBar {
  return useContext(SearchContext) ?? { query: '', setQuery: () => undefined, placeholder: 'Search this page' };
}
