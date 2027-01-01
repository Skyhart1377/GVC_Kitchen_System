/**
 * Picks the first screen: setup, Google sign-in, or the kitchen itself.
 * The theme is stored on this browser and applied before the rest paints.
 */

import { useEffect, useState, type ReactNode } from 'react';
import { clearSession, readSession, signInWithGoogle, type GoogleSession } from '../auth/google';
import { clearConnection, loadConnection, writeConnection, type Connection } from '../config';
import { CalendarScreen } from './calendar';
import { HomeScreen } from './home';
import { IngredientsScreen } from './ingredients';
import { InventoryScreen } from './inventory';
import { KitchenProvider } from './kitchen';
import { RecipesScreen } from './recipes';
import { KitchenMode } from './kitchen-mode';
import { MealPrepPage } from './meal-prep';
import { MealBoard } from './popout';
import { RetreatDetail } from './retreat-detail';
import { NewRetreat, RetreatList } from './retreats';
import { isPopoutMode, retreatIdForRoute, useRoute } from './router';
import { SettingsScreen } from './settings';
import { SetupScreen, SignInScreen } from './setup';
import { Shell } from './shell';
import { SearchProvider } from './search';
import { TemplatesScreen } from './templates';
import { GroupsScreen } from './groups';
import { Page, PageHead } from './widgets';

type ThemeName = 'dark' | 'light';

function currentTheme(): ThemeName {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function useTheme(): { theme: ThemeName; toggle: () => void } {
  const [theme, setTheme] = useState<ThemeName>(currentTheme);
  function apply(next: ThemeName) {
    document.documentElement.setAttribute('data-theme', next);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', next === 'light' ? '#f8f4ee' : '#181512');
    localStorage.setItem('gvc.theme', next);
    setTheme(next);
  }
  return { theme, toggle: () => apply(theme === 'dark' ? 'light' : 'dark') };
}

export function App() {
  const { theme, toggle } = useTheme();
  const [connection, setConnection] = useState<Connection | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadConnection()
      .then((value) => {
        if (!cancelled) setConnection(value);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!ready) {
    return (
      <div className="gate">
        <p className="lede">Opening…</p>
      </div>
    );
  }

  if (!connection) {
    return (
      <SetupScreen
        onSave={(next) => {
          writeConnection(next);
          setConnection(next);
        }}
      />
    );
  }

  if (connection.mode === 'practice') {
    return (
      <KitchenProvider connection={connection} session={null} onSessionExpired={() => undefined}>
        <Framed theme={theme} onToggleTheme={toggle} onSignOut={() => undefined} onChangeConnection={() => forget(setConnection)} />
      </KitchenProvider>
    );
  }

  return (
    <SignInGate
      clientId={connection.clientId}
      ownerEmail={connection.ownerEmail}
      onChangeConnection={() => forget(setConnection)}
      render={(session, onSignOut) => (
        <KitchenProvider connection={connection} session={session} onSessionExpired={onSignOut}>
          <Framed theme={theme} onToggleTheme={toggle} onSignOut={onSignOut} onChangeConnection={() => forget(setConnection)} />
        </KitchenProvider>
      )}
    />
  );
}

function forget(setConnection: (connection: Connection | null) => void) {
  clearSession();
  clearConnection();
  setConnection(null);
}

function SignInGate({
  clientId,
  ownerEmail,
  onChangeConnection,
  render,
}: {
  clientId: string;
  ownerEmail: string;
  onChangeConnection: () => void;
  render: (session: GoogleSession, onSignOut: () => void) => ReactNode;
}) {
  const [session, setSession] = useState<GoogleSession | null>(() => readSession());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!session) return undefined;
    const wait = Math.max(15_000, session.expiresAt - Date.now() - 5 * 60_000);
    const timer = window.setTimeout(() => {
      signInWithGoogle(clientId, 'silent').then((next) => {
        if (next) setSession(next);
      });
    }, wait);
    return () => window.clearTimeout(timer);
  }, [clientId, session]);

  useEffect(() => {
    if (session) return;
    let cancelled = false;
    signInWithGoogle(clientId, 'silent')
      .then((next) => {
        if (!cancelled && next) setSession(next);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [clientId, session]);

  function signOut() {
    clearSession();
    setSession(null);
  }

  if (!session) {
    return (
      <SignInScreen
        ownerEmail={ownerEmail}
        error={error}
        busy={busy}
        onChangeConnection={onChangeConnection}
        onSignIn={() => {
          setBusy(true);
          setError(null);
          signInWithGoogle(clientId, 'click')
            .then((next) => {
              if (next) setSession(next);
              else setError('Google did not finish signing you in.');
            })
            .catch((caught: unknown) => setError(caught instanceof Error ? caught.message : 'Google sign-in failed.'))
            .finally(() => setBusy(false));
        }}
      />
    );
  }

  return render(session, signOut);
}

function Framed({
  theme,
  onToggleTheme,
  onSignOut,
  onChangeConnection,
}: {
  theme: ThemeName;
  onToggleTheme: () => void;
  onSignOut: () => void;
  onChangeConnection: () => void;
}) {
  const route = useRoute();
  const popout = isPopoutMode();
  const popoutRetreat = popout ? retreatIdForRoute(route) ?? sessionStorage.getItem('gvc.popout-retreat') : null;
  useEffect(() => {
    if (!popout || !popoutRetreat) return;
    sessionStorage.setItem('gvc.popout-retreat', popoutRetreat);
    const staysOnRetreat = retreatIdForRoute(route) === popoutRetreat;
    // Recipe and ingredient pages can open from a meal, then Back returns to the retreat.
    const detailPage = route.name === 'ingredient' || route.name === 'recipe' || route.name === 'template';
    if (!staysOnRetreat && !detailPage) window.location.hash = `/retreats/${popoutRetreat}?popout=1`;
  }, [popout, popoutRetreat, route]);
  if (route.name === 'popout') return <MealBoard retreatId={route.retreatId} mealId={route.mealId} />;
  let screen = <HomeScreen />;
  if (route.name === 'meal-prep') screen = <MealPrepPage retreatId={route.retreatId} mealId={route.mealId} />;
  else if (route.name === 'settings') {
    screen = <SettingsScreen theme={theme} onToggleTheme={onToggleTheme} onSignOut={onSignOut} onChangeConnection={onChangeConnection} />;
  } else if (route.name === 'ingredient') screen = <IngredientsScreen />;
  else if (route.name === 'inventory' || route.name === 'ingredients' || route.name === 'pantry') screen = <InventoryScreen tab={route.name === 'inventory' ? route.tab : route.name === 'pantry' ? 'pantry' : 'ingredients'} />;
  else if (route.name === 'recipes' || route.name === 'recipe') screen = <RecipesScreen />;
  else if (route.name === 'templates' || route.name === 'template') screen = <TemplatesScreen />;
  else if (route.name === 'groups' || route.name === 'group') screen = <GroupsScreen />;
  else if (route.name === 'retreats') screen = <RetreatList />;
  else if (route.name === 'retreat-new') screen = <NewRetreat />;
  else if (route.name === 'weeks') screen = <CalendarScreen id={route.id} />;
  else if (route.name === 'retreat' && route.kitchen) screen = <KitchenMode id={route.id} />;
  else if (route.name === 'retreat') screen = <RetreatDetail id={route.id} editing={route.editing} view={route.view} />;
  else if (route.name !== 'home') {
    screen = (
      <Page narrow>
        <PageHead title="That page is not in the kitchen" />
      </Page>
    );
  }

  return (
    <SearchProvider>
      <Shell theme={theme} onToggleTheme={onToggleTheme}>
        {screen}
      </Shell>
    </SearchProvider>
  );
}
