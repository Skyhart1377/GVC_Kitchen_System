/** Theme, the one-time spreadsheet setup, and sign-out. Not a role manager. */

import { useState } from 'react';
import { clearPracticeStore } from '../data/memoryStore';
import type { SchemaReport } from '../data/repository';
import { href } from './router';
import { useKitchen } from './kitchen';
import { errorText, Notice, Page, PageHead } from './widgets';
import { ThemeSwitch } from './theme-switch';

export function SettingsScreen({
  theme,
  onToggleTheme,
  onSignOut,
  onChangeConnection,
}: {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onSignOut: () => void;
  onChangeConnection: () => void;
}) {
  const kitchen = useKitchen();
  const [report, setReport] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function createTabs() {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const result: SchemaReport = await kitchen.ensureSchema();
      if (result.created.length === 0 && result.headersAdded.length === 0) {
        setReport('Every tab is already there. Nothing was erased.');
      } else {
        const parts: string[] = [];
        if (result.created.length > 0) parts.push(`Created ${result.created.join(', ')}.`);
        if (result.headersAdded.length > 0) parts.push(`Added missing columns: ${result.headersAdded.join(', ')}.`);
        if (result.removedDefaultSheet) parts.push('Removed the empty Sheet1 tab.');
        setReport(parts.join(' '));
      }
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  const sheetLink =
    kitchen.connection.mode === 'sheet'
      ? `https://docs.google.com/spreadsheets/d/${kitchen.connection.spreadsheetId}/edit`
      : null;

  return (
    <Page narrow>
      <PageHead title="Settings" lede="The look of the app, and the one-time setup of the spreadsheet. Changing a recipe never needs a code update." />
      {error ? <Notice tone="bad">{error}</Notice> : null}
      {report ? <Notice>{report}</Notice> : null}

      <section className="stack card pad">
        <h2>Appearance</h2>
        <p>Dark mode is the default. The same switch sits at the bottom of the left menu.</p>
        <ThemeSwitch theme={theme} onToggle={onToggleTheme} />
      </section>

      <section className="stack card pad">
        <h2>Spreadsheet</h2>
        {kitchen.practice ? (
          <p>You are in the practice notebook. It is stored in this browser only.</p>
        ) : (
          <>
            <p>
              Editor account: <strong>{kitchen.connection.mode === 'sheet' ? kitchen.connection.ownerEmail : ''}</strong>
            </p>
            <p>
              Signed in as <strong>{kitchen.email || 'not signed in'}</strong> ({kitchen.canEdit ? 'can edit' : 'view only'}).
            </p>
            {sheetLink ? (
              <p>
                <a href={sheetLink} target="_blank" rel="noreferrer">
                  Open the spreadsheet
                </a>
              </p>
            ) : null}
          </>
        )}
        <p className="hint">
          The editor’s browser also checks for missing tabs and columns when it opens. This button does the same thing. It adds what is missing at the end of a tab and does not rename, reorder, or erase rows.
        </p>
        {kitchen.canEdit ? (
          <button type="button" className="btn primary" onClick={createTabs} disabled={busy}>
            {busy ? 'Working…' : 'Create the spreadsheet tabs'}
          </button>
        ) : (
          <p className="hint">Anyone with a grandviewcamp.org account can make changes. Other accounts can look, but not edit.</p>
        )}
      </section>

      <section className="stack card pad">
        <h2>This browser</h2>
        <div className="row-actions">
          {kitchen.practice ? null : (
            <button type="button" className="btn" onClick={onSignOut}>
              Sign out
            </button>
          )}
          <button type="button" className="btn quiet" onClick={onChangeConnection}>
            Change the connection
          </button>
          {kitchen.practice ? (
            <button
              type="button"
              className="btn danger"
              onClick={() => {
                clearPracticeStore();
                window.location.hash = '/';
                window.location.reload();
              }}
            >
              Erase the practice notebook
            </button>
          ) : null}
        </div>
        <p className="hint">
          Anyone with a grandviewcamp.org account can make changes. The owner email on the setup screen stays the owner label. Other signed-in accounts stay view-only. Sheet sharing in Google Drive is unchanged.
        </p>
        <p>
          <a href={href('/')}>Back home</a>
        </p>
      </section>
    </Page>
  );
}
