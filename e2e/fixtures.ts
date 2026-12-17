import { readFileSync } from 'node:fs';
import { test as base, expect, type BrowserContextOptions } from '@playwright/test';

/** Where the frontend keeps the stand-in's token: STAND_IN_SESSION_KEY in standInSession.ts. */
export const SESSION_KEY = 'accountable-session';

/** For a test that needs an empty browser, with nobody signed in: `test.use(signedOut)`. */
export const signedOut = { storageState: { cookies: [], origins: [] } };

type SavedState = Exclude<BrowserContextOptions['storageState'], undefined>;

/** The token in the browser's saved session, or null when the test is signed out. */
function savedToken(storageState: SavedState | undefined): string | null {
  if (storageState === undefined) return null;
  const state =
    typeof storageState === 'string'
      ? (JSON.parse(readFileSync(storageState, 'utf-8')) as Exclude<SavedState, string>)
      : storageState;
  const items = state.origins.flatMap((origin) => origin.localStorage);
  return items.find((item) => item.name === SESSION_KEY)?.value ?? null;
}

type Options = {
  /**
   * Problems a test causes on purpose, as one pattern that matches their text.
   * One pattern rather than a list: Playwright would read a two-item list as [value, options].
   */
  allowedProblems: RegExp | null;
};

/**
 * A `test` that fails on console errors, page errors, failed /api responses
 * and requests to any host other than 127.0.0.1. Its `request` sends the saved session's token,
 * so it calls the API as the browser's teammate, Alex Rivera, or as nobody after `signedOut`.
 */
export const test = base.extend<Options>({
  allowedProblems: [null, { option: true }],
  request: async ({ playwright, baseURL, storageState }, use) => {
    const token = savedToken(storageState);
    const request = await playwright.request.newContext({
      baseURL,
      extraHTTPHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    });
    await use(request);
    await request.dispose();
  },
  page: async ({ page, allowedProblems }, use) => {
    const problems: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') problems.push(`console error: ${message.text()}`);
    });
    page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
    page.on('request', (request) => {
      const url = new URL(request.url());
      if (url.protocol.startsWith('http') && url.hostname !== '127.0.0.1') {
        problems.push(`request outside 127.0.0.1: ${request.url()}`);
      }
    });
    page.on('response', (response) => {
      if (new URL(response.url()).pathname.startsWith('/api/') && response.status() >= 400) {
        problems.push(`api ${response.status()}: ${response.request().method()} ${response.url()}`);
      }
    });
    page.on('requestfailed', (request) => {
      const failure = request.failure()?.errorText ?? '';
      // Requests cut short by a navigation are not errors.
      if (failure.includes('ERR_ABORTED')) return;
      if (new URL(request.url()).pathname.startsWith('/api/')) {
        problems.push(`api request failed: ${request.method()} ${request.url()} ${failure}`);
      }
    });

    await use(page);

    const unexpected = problems.filter((problem) => !allowedProblems?.test(problem));
    expect(unexpected, 'problems in the browser').toEqual([]);
  },
});

export { expect };
