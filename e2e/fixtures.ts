import { test as base, expect } from '@playwright/test';

type Options = {
  /**
   * Problems a test causes on purpose, as one pattern that matches their text.
   * One pattern rather than a list: Playwright would read a two-item list as [value, options].
   */
  allowedProblems: RegExp | null;
};

/**
 * A `test` that fails on console errors, page errors, failed /api responses
 * and requests to any host other than 127.0.0.1.
 */
export const test = base.extend<Options>({
  allowedProblems: [null, { option: true }],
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
