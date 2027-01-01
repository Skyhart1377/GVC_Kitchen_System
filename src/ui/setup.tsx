/**
 * First run on a browser: where is the spreadsheet, and which Google account may edit.
 * Practice mode skips Google so the screens can be learned before the cloud project exists.
 */

import { useState } from 'react';
import { looksLikeEmail, parseSpreadsheetId } from '../auth/access';
import type { Connection } from '../config';
import { Field, Notice, onSubmit } from './widgets';

export const PAGES_URL = 'https://skyhart1377.github.io/GVC_Kitchen_System/';
export const PAGES_ORIGIN = 'https://skyhart1377.github.io';

export function SetupScreen({ onSave }: { onSave: (connection: Connection) => void }) {
  const [clientId, setClientId] = useState('');
  const [spreadsheet, setSpreadsheet] = useState('');
  const [ownerEmail, setOwnerEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  function save() {
    const id = clientId.trim();
    const sheet = parseSpreadsheetId(spreadsheet);
    const email = ownerEmail.trim();
    if (!id.endsWith('.apps.googleusercontent.com') || id.includes('YOUR_CLIENT_ID')) {
      setError('Paste the Google client ID. It ends with .apps.googleusercontent.com.');
      return;
    }
    if (!/^[a-zA-Z0-9-_]{20,}$/.test(sheet)) {
      setError('Paste the spreadsheet link, or the long ID from the middle of that link.');
      return;
    }
    if (!looksLikeEmail(email)) {
      setError('Enter the Google email that is allowed to edit. That is the only full-access account.');
      return;
    }
    onSave({ mode: 'sheet', clientId: id, spreadsheetId: sheet, ownerEmail: email });
  }

  return (
    <div className="gate">
      <div className="gate-card">
        <p className="brand-kicker">Grand View Camp</p>
        <h1>Connect the kitchen book</h1>
        <p className="lede">
          Recipes and retreats live in a Google Sheet, not in the website code. These three values stay in this browser.
        </p>
        <form onSubmit={onSubmit(save)} className="stack">
          {error ? <Notice tone="bad">{error}</Notice> : null}
          <Field label="Google client ID" hint="Ends with .apps.googleusercontent.com. The step-by-step is below.">
            <input value={clientId} onChange={(event) => setClientId(event.target.value)} autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Spreadsheet link" hint="The full Google Sheets URL is fine.">
            <input value={spreadsheet} onChange={(event) => setSpreadsheet(event.target.value)} autoComplete="off" spellCheck={false} />
          </Field>
          <Field label="Editor email" hint="This stays the owner label. Anyone with a grandviewcamp.org account can make changes. Other accounts are view-only.">
            <input type="email" value={ownerEmail} onChange={(event) => setOwnerEmail(event.target.value)} autoComplete="username" />
          </Field>
          <div className="row-actions">
            <button className="btn primary" type="submit">
              Save and sign in
            </button>
            <button className="btn quiet" type="button" onClick={() => onSave({ mode: 'practice' })}>
              Use a practice notebook
            </button>
          </div>
        </form>
        <details className="setup-help">
          <summary>How to get the client ID and the spreadsheet</summary>
          <ol>
            <li>In Google Drive, create a blank spreadsheet named “GVC Kitchen Database”. Copy its web address.</li>
            <li>
              Open Google Cloud Console and create a project. Enable the Google Sheets API. On the OAuth consent screen, add the editor email as a test user if the app is in Testing.
            </li>
            <li>
              Create an OAuth client ID of type Web application. Under Authorized JavaScript origins add <code>{PAGES_ORIGIN}</code> with no path after it. You can leave redirect URIs empty.
            </li>
            <li>Paste the client ID and the spreadsheet link here, then sign in with the editor account.</li>
            <li>After sign-in, open Settings and choose “Create the spreadsheet tabs” once.</li>
          </ol>
          <p className="hint">The published site will be {PAGES_URL}. The full click-by-click guide is in the README on GitHub.</p>
        </details>
      </div>
    </div>
  );
}

export function SignInScreen({
  ownerEmail,
  error,
  busy,
  onSignIn,
  onChangeConnection,
}: {
  ownerEmail: string;
  error: string | null;
  busy: boolean;
  onSignIn: () => void;
  onChangeConnection: () => void;
}) {
  return (
    <div className="gate">
      <div className="gate-card">
        <p className="brand-kicker">Grand View Camp</p>
        <h1>Sign in</h1>
        <p className="lede">
          Use <strong>{ownerEmail}</strong> or another grandviewcamp.org account. Anyone with a grandviewcamp.org account can make changes. If a Google window does not appear, allow pop-ups for this site.
        </p>
        {error ? <Notice tone="bad">{error}</Notice> : null}
        <div className="row-actions">
          <button className="btn primary" type="button" onClick={onSignIn} disabled={busy}>
            {busy ? 'Waiting for Google…' : 'Sign in with Google'}
          </button>
          <button className="btn quiet" type="button" onClick={onChangeConnection}>
            Change the connection
          </button>
        </div>
      </div>
    </div>
  );
}
