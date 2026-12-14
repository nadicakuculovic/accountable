// Lints the frontend, the end-to-end tests, the scripts and the coding agent's hooks.
// `npm run check` runs it.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import reactHooks from 'eslint-plugin-react-hooks';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const MAX_COMPLEXITY = 15;

export default defineConfig([
  globalIgnores([
    '**/dist/',
    '**/coverage/',
    '.venv/',
    'test-results/',
    'playwright-report/',
    '.playwright-mcp/',
    'course/',
    'community_contributions/',
    'docs/',
  ]),
  {
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    rules: {
      complexity: ['error', MAX_COMPLEXITY],
    },
  },
  {
    files: ['frontend/src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.configs.recommended],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.js', 'scripts/**', '.claude/hooks/**', 'e2e/**', 'frontend/vite.config.ts'],
    languageOptions: { globals: globals.node },
  },
  // Last, so Prettier alone decides the formatting.
  prettier,
]);
