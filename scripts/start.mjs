// `npm start`: builds the frontend, then runs the built app the way Render does, in Supabase
// mode with the settings from .env, at http://127.0.0.1:8080 (docs/specs/deployment.md).
// Its changes go to the team's database on Supabase.
// Uses only Node's built-in modules.
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const settingsFile = join(root, '.env');
const SETTINGS = ['DATABASE_URL', 'SUPABASE_URL', 'SUPABASE_PUBLISHABLE_KEY'];
// 8000 and 5173 are left to `npm run dev`, so both can run at once.
const PORT = 8080;

function settingsWithValues(text) {
  const named = new Set();
  for (const line of text.split(/\r?\n/)) {
    const match = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(line);
    if (match && match[2].trim() !== '') named.add(match[1]);
  }
  return named;
}

function stop(message) {
  console.error(message);
  process.exit(1);
}

// Fails before the build, which takes a while, rather than after it.
function checkSettings() {
  if (!existsSync(settingsFile)) {
    stop(
      'npm start needs a .env file at the project root with ' +
        `${SETTINGS.join(', ')}. Copy .env.example to .env and fill in the values from Supabase.`,
    );
  }
  const named = settingsWithValues(readFileSync(settingsFile, 'utf8'));
  const missing = SETTINGS.filter((name) => !named.has(name));
  if (missing.length > 0) {
    stop(`.env has no value for ${missing.join(', ')}. Add them, then run npm start again.`);
  }
}

// One command string with a shell: Windows needs the shell to find npm.cmd and uv.
function run(command, env = process.env) {
  const result = spawnSync(command, { cwd: root, stdio: 'inherit', shell: true, env });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

checkSettings();
run('npm run build --workspace frontend');
// Always Supabase mode, even if ACCOUNTABLE_MODE is set in this terminal.
const supabaseMode = { ...process.env };
delete supabaseMode.ACCOUNTABLE_MODE;
run(
  'uv run --env-file .env uvicorn accountable.main:create_app --factory ' +
    `--host 127.0.0.1 --port ${PORT}`,
  supabaseMode,
);
