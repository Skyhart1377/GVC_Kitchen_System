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
  requestAccessToken: (options?: { prompt?: string }) => void;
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
    client.requestAccessToken({ prompt });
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

export function readSession(): GoogleSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as GoogleSession;
    if (!session.token || !session.email || session.expiresAt < Date.now() + 15_000) return null;
    return session;
  } catch {
    return null;
  }
}

function storeSession(session: GoogleSession): void {
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

export function clearSession(): void {
  const current = readSession();
  sessionStorage.removeItem(SESSION_KEY);
  if (current?.token && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(current.token, () => undefined);
  }
}

/** `silent` returns null instead of opening a window when Google needs a click. */
export async function signInWithGoogle(clientId: string, mode: 'silent' | 'consent'): Promise<GoogleSession | null> {
  await loadGoogleIdentity();
  try {
    const token = await requestToken(clientId, mode === 'silent' ? '' : 'consent');
    const profile = await fetchProfile(token.accessToken);
    const session: GoogleSession = {
      token: token.accessToken,
      expiresAt: Date.now() + token.expiresIn * 1000 - 60_000,
      email: profile.email,
      name: profile.name,
    };
    storeSession(session);
    return session;
  } catch (error) {
    if (mode === 'silent') return null;
    throw error;
  }
}
