// Claude Code PreToolUse hook for the reviewer subagent (.claude/agents/reviewer.md). It lets the
// reviewer's Bash run only commands that read, since Claude Code can't limit a subagent's Bash to
// some commands through its tool list.
// A command passes if each part of it, split at |, &&, ||, ; and &, runs a program that only
// reads. Output may go only to /dev/null. Command substitution, ${...}, $'...' and braces are
// blocked, because they can build a word, such as -delete, that the hook can't see in the text.
import { readFileSync } from 'node:fs';

const READ_ONLY_PROGRAMS = new Set([
  'cat',
  'cd',
  'echo',
  'grep',
  'head',
  'ls',
  'pwd',
  'tail',
  'wc',
]);
const READ_ONLY_GIT_COMMANDS = new Set([
  'blame',
  'branch',
  'cat-file',
  'describe',
  'diff',
  'for-each-ref',
  'grep',
  'log',
  'ls-files',
  'ls-tree',
  'merge-base',
  'name-rev',
  'rev-list',
  'rev-parse',
  'shortlog',
  'show',
  'show-ref',
  'status',
]);
const GIT_OPTIONS_BEFORE_COMMAND = new Set(['--no-pager', '-P']);
// --output writes a file; git grep's -O opens the matches in another program.
const GIT_OPTIONS_THAT_WRITE_OR_RUN = /^(--output(=|$)|-O|--open-files-in-pager)/;
// git branch with any other argument creates, renames or deletes a branch.
const GIT_BRANCH_LISTING_OPTIONS =
  /^(--show-current|-a|--all|-r|--remotes|-vv?|--verbose|-l|--list|--(no-)?(contains|merged)(=\S+)?)$/;
const FIND_ACTIONS_THAT_WRITE_OR_RUN = new Set([
  '-delete',
  '-exec',
  '-execdir',
  '-fls',
  '-fprint',
  '-fprint0',
  '-fprintf',
  '-ok',
  '-okdir',
]);
// Followed by a space, the end or an operator, so that /dev/null/../file can't slip through.
const DISCARDED_OUTPUT =
  /(?<=^|\s)(?:\d|&)?>>?\s*\/dev\/null(?=$|[\s;&|])|(?<=^|\s)\d?>&\d(?=$|[\s;&|])/g;
const PART_SEPARATORS = new Set([';', '|', '&', '\n']);
const WORD_SEPARATORS = new Set([' ', '\t', '\r']);
const UNSAFE_UNQUOTED = new Set(['>', '<', '`', '(', ')', '{']);
const UNSAFE_AFTER_DOLLAR_UNQUOTED = new Set(['(', '{', "'", '"']);
const UNSAFE_AFTER_DOLLAR_QUOTED = new Set(['(', '{']);
const ESCAPABLE_IN_DOUBLE_QUOTES = new Set(['"', '\\', '$', '`']);
const SINGLE_QUOTE = "'";
const DOUBLE_QUOTE = '"';
const BACKSLASH = '\\';
const DOLLAR = '$';
const BACKTICK = '`';

const DENY_REASON =
  'The reviewer only reads, so its Bash runs only these: git ' +
  [...READ_ONLY_GIT_COMMANDS].join(', ') +
  ' (git branch only to list); find without -exec or -delete; and ' +
  [...READ_ONLY_PROGRAMS].join(', ') +
  '. Join them with |, && or ;. Output may go only to /dev/null, and $(...), backticks, ' +
  "${...}, $'...' and unquoted braces are blocked: quote a ref such as 'HEAD@{1}'. Use the " +
  "Read, Grep and Glob tools for the rest, and report anything you couldn't check.";

function appendToWord(scan, text) {
  scan.word = (scan.word ?? '') + text;
}

function endWord(scan) {
  if (scan.word !== null) {
    scan.parts.at(-1).push(scan.word);
  }
  scan.word = null;
}

function endPart(scan) {
  endWord(scan);
  scan.parts.push([]);
}

// Each reader takes one character and returns how many more it used up: 1 for an escaped one.
function readSingleQuoted(scan, char) {
  if (char === SINGLE_QUOTE) {
    scan.quote = null;
  } else {
    appendToWord(scan, char);
  }
  return 0;
}

function readDoubleQuoted(scan, char, next) {
  if (char === BACKTICK || (char === DOLLAR && UNSAFE_AFTER_DOLLAR_QUOTED.has(next))) {
    scan.unsafe = true;
  } else if (char === DOUBLE_QUOTE) {
    scan.quote = null;
  } else if (char === BACKSLASH && ESCAPABLE_IN_DOUBLE_QUOTES.has(next)) {
    appendToWord(scan, next);
    return 1;
  } else {
    appendToWord(scan, char);
  }
  return 0;
}

function readUnquoted(scan, char, next) {
  if (UNSAFE_UNQUOTED.has(char) || (char === DOLLAR && UNSAFE_AFTER_DOLLAR_UNQUOTED.has(next))) {
    scan.unsafe = true;
  } else if (char === SINGLE_QUOTE || char === DOUBLE_QUOTE) {
    scan.quote = char;
    appendToWord(scan, '');
  } else if (char === BACKSLASH) {
    appendToWord(scan, next ?? '');
    return 1;
  } else if (PART_SEPARATORS.has(char)) {
    endPart(scan);
  } else if (WORD_SEPARATORS.has(char)) {
    endWord(scan);
  } else {
    appendToWord(scan, char);
  }
  return 0;
}

function readChar(scan, char, next) {
  if (scan.quote === SINGLE_QUOTE) {
    return readSingleQuoted(scan, char);
  }
  if (scan.quote === DOUBLE_QUOTE) {
    return readDoubleQuoted(scan, char, next);
  }
  return readUnquoted(scan, char, next);
}

// Splits a command into its parts, each a list of words with the quotes and escapes taken out,
// as the shell would pass them. Returns null if the command has anything the hook doesn't allow.
function splitIntoParts(command) {
  const scan = { parts: [[]], word: null, quote: null, unsafe: false };
  const chars = [...command];
  for (let index = 0; index < chars.length && !scan.unsafe; index += 1) {
    index += readChar(scan, chars[index], chars[index + 1]);
  }
  endWord(scan);
  if (scan.unsafe || scan.quote !== null) {
    return null;
  }
  return scan.parts.filter((words) => words.length > 0);
}

function isReadOnlyGit(args) {
  const commandIndex = args.findIndex((arg) => !GIT_OPTIONS_BEFORE_COMMAND.has(arg));
  if (commandIndex === -1) {
    return false;
  }
  const [command, ...rest] = args.slice(commandIndex);
  if (!READ_ONLY_GIT_COMMANDS.has(command)) {
    return false;
  }
  if (rest.some((arg) => GIT_OPTIONS_THAT_WRITE_OR_RUN.test(arg))) {
    return false;
  }
  return command !== 'branch' || rest.every((arg) => GIT_BRANCH_LISTING_OPTIONS.test(arg));
}

function isReadOnly([program, ...args]) {
  if (program === 'git') {
    return isReadOnlyGit(args);
  }
  if (program === 'find') {
    return !args.some((arg) => FIND_ACTIONS_THAT_WRITE_OR_RUN.has(arg));
  }
  return READ_ONLY_PROGRAMS.has(program);
}

function isReadOnlyCommand(command) {
  if (typeof command !== 'string') {
    return false;
  }
  const parts = splitIntoParts(command.replace(DISCARDED_OUTPUT, ' '));
  return parts !== null && parts.every(isReadOnly);
}

const { tool_input: toolInput } = JSON.parse(readFileSync(0, 'utf8'));
if (!isReadOnlyCommand(toolInput?.command)) {
  const decision = {
    hookEventName: 'PreToolUse',
    permissionDecision: 'deny',
    permissionDecisionReason: DENY_REASON,
  };
  console.log(JSON.stringify({ hookSpecificOutput: decision }));
}
