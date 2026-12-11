// Runs `npm install` when node_modules is missing, or when package.json,
// frontend/package.json or package-lock.json changed since the last install.
// Uses only Node's built-in modules, so it works before anything is installed.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const stampFile = join(root, 'node_modules', '.install-stamp');
const watched = ['package.json', 'frontend/package.json', 'package-lock.json'];

function currentHash() {
  const hash = createHash('sha256');
  for (const file of watched) {
    const path = join(root, file);
    hash.update(file);
    hash.update(existsSync(path) ? readFileSync(path) : '');
  }
  return hash.digest('hex');
}

const stamp = existsSync(stampFile) ? readFileSync(stampFile, 'utf8').trim() : '';
if (existsSync(join(root, 'node_modules')) && stamp === currentHash()) {
  process.exit(0);
}

console.log('Installing the app\'s libraries. The first time takes a few minutes.');
// One command string with a shell: Windows needs the shell to find npm.cmd,
// and Node warns when separate arguments are passed with shell: true.
const result = spawnSync('npm install --no-audit --no-fund', {
  cwd: root,
  stdio: 'inherit',
  shell: true,
});
if (result.status !== 0) {
  console.error('npm install failed. Check the messages above, then run the command again.');
  process.exit(result.status ?? 1);
}
// npm install can rewrite package-lock.json, so hash after it finishes.
writeFileSync(stampFile, currentHash() + '\n');
