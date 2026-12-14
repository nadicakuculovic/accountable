// Scans the repo for secrets with gitleaks: every commit in the git history, then the
// files on disk that git would commit. Files git ignores, such as .env and the installed
// libraries, are skipped: they are never committed.
// With --staged it scans only the staged changes, for the pre-commit hook.
// Downloads the official gitleaks release the first time, checked against its SHA-256.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const VERSION = '8.30.1';
const RELEASES_URL = 'https://github.com/gitleaks/gitleaks/releases/download';
// From gitleaks_8.30.1_checksums.txt in the release.
const SHA256 = {
  darwin_arm64: 'b40ab0ae55c505963e365f271a8d3846efbc170aa17f2607f13df610a9aeb6a5',
  darwin_x64: 'dfe101a4db2255fc85120ac7f3d25e4342c3c20cf749f2c20a18081af1952709',
  linux_arm64: 'e4a487ee7ccd7d3a7f7ec08657610aa3606637dab924210b3aee62570fb4b080',
  linux_x64: '551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb',
  windows_arm64: 'b95f5e4f5c425cedca7ee203d9afd29597e692c4924a12ed42f970537c72cc0f',
  windows_x64: 'd29144deff3a68aa93ced33dddf84b7fdc26070add4aa0f4513094c8332afc4e',
};
const PLATFORM_NAMES = { win32: 'windows', darwin: 'darwin', linux: 'linux' };
const isWindows = process.platform === 'win32';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const toolDir = join(root, 'node_modules', '.cache', 'gitleaks', VERSION);
const binary = join(toolDir, isWindows ? 'gitleaks.exe' : 'gitleaks');
const scanOptions = ['--no-banner', '--redact', '--verbose'];
const STAGED_FLAG = '--staged';

function releaseTarget() {
  const target = `${PLATFORM_NAMES[process.platform]}_${process.arch}`;
  if (!SHA256[target]) {
    throw new Error(`No gitleaks download for ${target}. Install gitleaks ${VERSION} yourself.`);
  }
  return target;
}

async function download(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Downloading ${url} failed: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

function verify(archive, expected) {
  const actual = createHash('sha256').update(archive).digest('hex');
  if (actual !== expected) {
    throw new Error(`The gitleaks download has SHA-256 ${actual}, expected ${expected}.`);
  }
}

function extract(archivePath) {
  // Windows' own tar reads zip files; the tar from Git for Windows can't.
  const tar = isWindows ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
  const result = spawnSync(tar, ['-xf', archivePath, '-C', toolDir], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`Extracting ${archivePath} failed.`);
}

async function install() {
  const target = releaseTarget();
  const fileName = `gitleaks_${VERSION}_${target}.${isWindows ? 'zip' : 'tar.gz'}`;
  console.log(`Downloading gitleaks ${VERSION}.`);
  const archive = await download(`${RELEASES_URL}/v${VERSION}/${fileName}`);
  verify(archive, SHA256[target]);
  mkdirSync(toolDir, { recursive: true });
  const archivePath = join(toolDir, fileName);
  writeFileSync(archivePath, archive);
  extract(archivePath);
  rmSync(archivePath);
}

function gitIgnoredPaths() {
  const result = spawnSync(
    'git',
    ['ls-files', '--others', '--ignored', '--exclude-standard', '--directory', '-z'],
    { cwd: root, encoding: 'utf8' },
  );
  if (result.status !== 0) throw new Error(`git ls-files failed: ${result.stderr}`);
  return result.stdout.split('\0').filter(Boolean);
}

// A regex for one path from git, matching either separator, as gitleaks
// reports paths with backslashes on Windows.
function pathPattern(gitPath) {
  const escaped = gitPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replaceAll('/', '[\\\\/]');
  return `^(?:\\.[\\\\/])?${escaped}${gitPath.endsWith('/') ? '' : '$'}`;
}

function workingTreeConfig() {
  const paths = gitIgnoredPaths().map((path) => `  '''${pathPattern(path)}''',`);
  return [
    '[extend]',
    'useDefault = true',
    '',
    '[[allowlists]]',
    'description = "Files git ignores"',
    'paths = [',
    ...paths,
    ']',
  ].join('\n');
}

function scan(label, args, env = process.env) {
  console.log(`\ngitleaks: ${label}`);
  const result = spawnSync(binary, [...args, ...scanOptions], { cwd: root, stdio: 'inherit', env });
  return result.status === 0;
}

function scanStaged() {
  return scan('the staged changes', ['git', '--pre-commit', '--staged', '.']);
}

function scanHistoryAndFiles() {
  const historyClean = scan('the git history', ['git', '.']);
  const treeClean = scan('the files on disk, except those git ignores', ['dir', '.'], {
    ...process.env,
    GITLEAKS_CONFIG_TOML: workingTreeConfig(),
  });
  return historyClean && treeClean;
}

async function main() {
  if (!existsSync(binary)) await install();
  const clean = process.argv.includes(STAGED_FLAG) ? scanStaged() : scanHistoryAndFiles();
  process.exit(clean ? 0 : 1);
}

await main();
