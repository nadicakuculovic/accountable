// Claude Code PreToolUse hook: stops the agent from changing .env, which holds the secrets.
// It blocks Edit and Write on a .env file, and any shell command that names one: a
// command's text can't show reliably whether it writes to the file.
// The .env files are those .gitignore keeps out of git: .env and .env.*, but not .env.example.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const ENV_FILE_NAME = /^\.env(\.[\w-]+)*$/;
const ENV_FILE_IN_TEXT = /(?<![\w.-])\.env(?:\.[\w-]+)*(?![\w-])/g;
const TEMPLATE_FILE_NAME = '.env.example';
const FILE_TOOLS = new Set(['Edit', 'Write']);
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const FILE_TOOL_REASON =
  '.env holds the secrets, and coding agents may not change it. Ask the user to make the change.';
const SHELL_TOOL_REASON =
  'This command names a .env file. .env holds the secrets, and coding agents may not change ' +
  'it, so commands that name it are blocked. Ask the user to make the change. If the command ' +
  'only mentions .env in text, such as a commit message or a search, reword it so that it ' +
  "doesn't.";

function isEnvFile(name) {
  return ENV_FILE_NAME.test(name) && name !== TEMPLATE_FILE_NAME;
}

function namesEnvFile(command) {
  return [...command.matchAll(ENV_FILE_IN_TEXT)].some(([name]) => isEnvFile(name));
}

function blockReason(toolName, toolInput) {
  if (FILE_TOOLS.has(toolName) && isEnvFile(basename(toolInput.file_path))) {
    return FILE_TOOL_REASON;
  }
  if (SHELL_TOOLS.has(toolName) && namesEnvFile(toolInput.command)) {
    return SHELL_TOOL_REASON;
  }
  return null;
}

const { tool_name: toolName, tool_input: toolInput } = JSON.parse(readFileSync(0, 'utf8'));
const reason = blockReason(toolName, toolInput);
if (reason) {
  const decision = {
    hookEventName: 'PreToolUse',
    permissionDecision: 'deny',
    permissionDecisionReason: reason,
  };
  console.log(JSON.stringify({ hookSpecificOutput: decision }));
}
