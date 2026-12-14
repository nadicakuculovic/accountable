// Claude Code Stop hook: runs `npm run check:quick` when the agent finishes a turn, and sends
// what failed back to the agent to fix. It blocks once a turn: when the agent is already
// going on because of this hook, it lets it stop, so a failure it can't fix doesn't loop.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stripVTControlCharacters } from 'node:util';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CHECK_COMMAND = 'npm run check:quick';
const LOG_FILE = join(root, 'logs', 'check-quick.log');
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
// Under the 10,000 characters Claude Code takes from a hook, with room for the rest.
const MAX_REPORT_CHARS = 8000;
// concurrently ends each command's output with "[name] npm run x exited with code N",
// and prefixes a nested command's lines with both names: "[static] [eslint] ...".
const EXIT_LINE = /^(?<prefix>(?:\[[\w-]+\] )+)npm run \S+ exited with code (?<code>\S+)$/;
const SUCCESS_CODE = '0';
const SUMMARY_PREFIX = '-->';

function runCheck() {
  // One command string with a shell: Windows needs the shell to find npm.cmd.
  const result = spawnSync(`${CHECK_COMMAND} 2>&1`, {
    cwd: root,
    shell: true,
    encoding: 'utf8',
    maxBuffer: MAX_OUTPUT_BYTES,
  });
  return { passed: result.status === 0, output: stripVTControlCharacters(result.stdout ?? '') };
}

// The prefixes of the commands that failed, innermost only: "[static] " fails because
// "[static] [eslint] " did, and the other static checks' output would only add noise.
function failedPrefixes(lines) {
  const failed = lines
    .map((line) => line.match(EXIT_LINE)?.groups)
    .filter((exit) => exit && exit.code !== SUCCESS_CODE)
    .map((exit) => exit.prefix);
  return failed.filter(
    (prefix) => !failed.some((other) => other !== prefix && other.startsWith(prefix)),
  );
}

function failureReport(output) {
  const lines = output.split(/\r?\n/);
  const prefixes = failedPrefixes(lines);
  if (prefixes.length === 0) return output;
  const failedLines = lines.filter((line) => prefixes.some((prefix) => line.startsWith(prefix)));
  const summary = lines.filter((line) => line.startsWith(SUMMARY_PREFIX));
  return [...failedLines, '', ...summary].join('\n');
}

function shorten(report) {
  if (report.length <= MAX_REPORT_CHARS) return report;
  return `${report.slice(0, MAX_REPORT_CHARS)}\n[The rest is cut. The log file has all of it.]`;
}

function blockReason(output) {
  const logPath = relative(root, LOG_FILE).replaceAll('\\', '/');
  return [
    `\`${CHECK_COMMAND}\` failed when you finished. Fix what it found, then run`,
    `\`${CHECK_COMMAND}\` again to confirm. The full output is in ${logPath}.`,
    '',
    shorten(failureReport(output)),
  ].join('\n');
}

function saveLog(output) {
  mkdirSync(dirname(LOG_FILE), { recursive: true });
  writeFileSync(LOG_FILE, output);
}

const { stop_hook_active: alreadyContinuing } = JSON.parse(readFileSync(0, 'utf8'));
if (!alreadyContinuing) {
  const { passed, output } = runCheck();
  saveLog(output);
  if (!passed) console.log(JSON.stringify({ decision: 'block', reason: blockReason(output) }));
}
