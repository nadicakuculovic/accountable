import { defineConfig } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const dbPath = join(root, 'e2e', '.data', 'e2e.db');
const reportDir = join(root, 'playwright-report');
/** The browser's saved session, signed in as Alex Rivera by auth.setup.ts. Git ignores e2e/.data. */
export const SESSION_FILE = join(root, 'e2e', '.data', 'session.json');

export default defineConfig({
  testDir: '.',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  // A test.only left in would quietly skip every other test.
  forbidOnly: true,
  timeout: 30_000,
  expect: { timeout: 7_500 },
  // The HTML report holds each failed test's trace.
  reporter: [['list'], ['html', { outputFolder: reportDir, open: 'never' }]],
  use: {
    channel: 'chrome',
    baseURL: 'http://127.0.0.1:5174',
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [
    // Signs in once on the sign-in screen, and saves the session for the other tests.
    { name: 'setup', testMatch: 'auth.setup.ts' },
    {
      name: 'chrome',
      testMatch: '*.spec.ts',
      dependencies: ['setup'],
      use: { storageState: SESSION_FILE },
    },
  ],
  webServer: [
    {
      // The seed and accountable.local both run in local mode, with the stand-in sign-in, so the
      // tests never touch Supabase, whatever the Supabase settings.
      command:
        'uv run python -m accountable.seed && uv run python -m accountable.local --port 8001',
      url: 'http://127.0.0.1:8001/api/health',
      cwd: root,
      env: { ACCOUNTABLE_DB_PATH: dbPath },
      timeout: 180_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: 'npm run dev:e2e --workspace frontend',
      url: 'http://127.0.0.1:5174',
      cwd: root,
      env: { API_PORT: '8001', VITE_CACHE_DIR: join(root, 'node_modules', '.vite-e2e') },
      timeout: 180_000,
      reuseExistingServer: false,
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
