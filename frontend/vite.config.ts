/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const apiPort = process.env.API_PORT ?? '8000';
const MIN_COVERAGE_PERCENT = 80;
// Five seconds here and on CI (development.md). The form tests drive a whole Mantine dialog
// through jsdom, and on a busy laptop some of them take more than a second.
const TEST_TIME_LIMIT_MS = 5_000;
// Each test file starts a fresh worker, which compiles React, Mantine and jsdom again on
// first use. Node's compile cache keeps that compiled code on disk between workers and runs.
const COMPILE_CACHE_DIR = fileURLToPath(
  new URL('../node_modules/.cache/vitest-compile', import.meta.url),
);

export default defineConfig({
  plugins: [react()],
  // The browser tests run their own dev server. A separate cache lets it run
  // while `npm run dev` is open, without the two writing to the same files.
  cacheDir: process.env.VITE_CACHE_DIR,
  // Bundle every library at startup. Otherwise Vite can find one at runtime, bundle it
  // again and briefly load two copies of React, which breaks hooks until a reload.
  optimizeDeps: {
    include: [
      'react',
      'react-dom',
      'react-dom/client',
      'react-router',
      '@tanstack/react-query',
      '@tanstack/react-table',
      '@mantine/core',
      '@mantine/hooks',
      '@mantine/form',
      '@mantine/dates',
      '@mantine/notifications',
      '@mantine/modals',
      '@supabase/supabase-js',
      '@tabler/icons-react',
      'recharts',
      '@dnd-kit/core',
      '@dnd-kit/sortable',
      '@dnd-kit/utilities',
      'dayjs',
      'dayjs/plugin/customParseFormat',
    ],
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    css: false,
    restoreMocks: true,
    testTimeout: TEST_TIME_LIMIT_MS,
    // Passed to each worker when it starts, which is when Node reads it.
    env: { NODE_COMPILE_CACHE: COMPILE_CACHE_DIR },
    // An it.only left in would quietly skip every other test.
    allowOnly: false,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: ['src/test/**', 'src/**/*.test.{ts,tsx}', 'src/**/fixtures.ts'],
      reporter: ['text-summary', 'text'],
      skipFull: true,
      thresholds: {
        lines: MIN_COVERAGE_PERCENT,
        statements: MIN_COVERAGE_PERCENT,
        functions: MIN_COVERAGE_PERCENT,
        branches: MIN_COVERAGE_PERCENT,
      },
    },
  },
});
