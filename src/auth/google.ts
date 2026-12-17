/**
 * Google sign-in for the kitchen computer.
 *
 * This uses Google Identity Services' token client: a short-lived access
 * token, not a password, and nothing we store in the GitHub repo.
 * The token is what the Sheets client sends to Google. When it expires
 * (about an hour) the app asks Google again. A silent check runs on load
 * so Scott is not prompted every time he reopens the tab.
 */

export interface GoogleSession {
  token: string;
  expiresAt: number;
  email: string;
  name: string;
}

const SESSION_KEY = 'gvc.session.v1';
const GRANTED_KEY = 'gvc.google.granted';
const SCOPES = [
  'openid',
  'https://www.googleapis.com/auth/userinfo.email',
  'https://www.googleapis.com/auth/userinfo.profile',
  'https://www.googleapis.com/auth/spreadsheets',
].join(' ');

interface TokenResponse {
  access_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

interface GoogleTokenClient {
  requestAccessToken: (options?: { prompt?: string; login_hint?: string }) => void;
}

interface GoogleIdentity {
  accounts: {
    oauth2: {
      initTokenClient: (config: {
        client_id: string;
        scope: string;
        callback: (response: TokenResponse) => void;
        error_callback?: (error: { type?: string; message?: string }) => void;
      }) => GoogleTokenClient;
      revoke: (token: string, done: () => void) => void;
    };
  };
}

declare global {
  interface Window {
    google?: GoogleIdentity;
  }
}

let loading: Promise<void> | null = null;

export function loadGoogleIdentity(): Promise<void> {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = null;
      reject(new Error('Google sign-in could not load. Check the network and try again.'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

function requestToken(clientId: string, prompt: '' | 'consent'): Promise<{ accessToken: string; expiresIn: number }> {
  return new Promise((resolve, reject) => {
    const google = window.google;
    if (!google?.accounts?.oauth2) {
      reject(new Error('Google sign-in did not load.'));
      return;
    }
    let settled = false;
    const finish = (run: () => void) => {
      if (settled) return;
      settled = true;
      run();
    };
    const client = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPES,
      callback: (response) => {
        finish(() => {
          if (!response.access_token || response.error) {
            const detail = response.error_description || response.error || 'Google sign-in was cancelled.';
            reject(new Error(detail));
            return;
          }
          resolve({ accessToken: response.access_token, expiresIn: response.expires_in ?? 3600 });
        });
      },
      error_callback: (error) => {
        finish(() => {
          reject(new Error(error.message || 'Google sign-in was closed before it finished. Allow pop-ups for this site and try again.'));
        });
      },
    });
    client.requestAccessToken({ prompt, login_hint: rememberedEmail() || undefined });
  });
}

async function fetchProfile(token: string): Promise<{ email: string; name: string }> {
  const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new Error('Google signed you in, but did not share the account email. Try again.');
  }
  const profile = (await response.json()) as { email?: string; name?: string };
  if (!profile.email) throw new Error('Google did not share an email address for this account.');
  return { email: profile.email, name: profile.name || profile.email };
}

function rememberedEmail(): string {
  try {
    return localStorage.getItem('gvc.google.email') || '';
  } catch {
    return '';
  }
}

export function readSession(): GoogleSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as GoogleSession;
    if (!session.token || !session.email || session.expiresAt < Date.now() + 15_000) return null;
    return session;
  } catch {
    return null;
  }
}

function storeSession(session: GoogleSession): void {
  const raw = JSON.stringify(session);
  localStorage.setItem(SESSION_KEY, raw);
  localStorage.setItem('gvc.google.email', session.email);
  localStorage.setItem(GRANTED_KEY, 'yes');
  sessionStorage.setItem(SESSION_KEY, raw);
}

export function clearSession(): void {
  const current = readSession();
  sessionStorage.removeItem(SESSION_KEY);
  localStorage.removeItem(SESSION_KEY);
  if (current?.token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(current.token, () => undefined);
  }
}

/** True after Scott has granted Sheets access once on this browser. */
export function hasGrantedSheets(): boolean {
  try {
    return localStorage.getItem(GRANTED_KEY) === 'yes';
  } catch {
    return false;
  }
}

async function sessionFromToken(accessToken: string, expiresIn: number): Promise<GoogleSession> {
  const profile = await fetchProfile(accessToken);
  const session: GoogleSession = {
    token: accessToken,
    expiresAt: Date.now() + expiresIn * 1000 - 60_000,
    email: profile.email,
    name: profile.name,
  };
  storeSession(session);
  return session;
}

/**
 * Ask Google for a token without opening a window.
 * Returns null when a person has to click. It never falls through to the consent screen.
 */
export async function signInWithGoogle(clientId: string, mode: 'silent' | 'click'): Promise<GoogleSession | null> {
  await loadGoogleIdentity();
  try {
    const token = await requestToken(clientId, '');
    return await sessionFromToken(token.accessToken, token.expiresIn);
  } catch (error) {
    if (mode === 'silent') return null;
    const message = error instanceof Error ? error.message : '';
    const needsConsent = !hasGrantedSheets() || /consent_required|invalid_scope/i.test(message);
    if (!needsConsent) throw error instanceof Error ? error : new Error('Google sign-in did not finish.');
    const token = await requestToken(clientId, 'consent');
    return await sessionFromToken(token.accessToken, token.expiresIn);
  }
}
