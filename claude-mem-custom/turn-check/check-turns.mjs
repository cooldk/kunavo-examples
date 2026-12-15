// Offline flag checks for Claude-Mem v17.7.0, commit a42a878d2cd60169b5bde1757484b8fd74b5dddc.
// See README.ja.md for the read-only Node.js 24 invocation.
// This file includes no upstream implementation. It checks four SHA-256 pins
// before running three small boolean functions from your own release copy.
// No imports from the checkout, project setup, network, profile or file writes.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, openSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { runInNewContext } from 'node:vm';

const sources = [
  ['src/shared/SettingsDefaultsManager.ts', '556d1de3865accb6f0cc54a57918577d44a6f37211cad6664677822e6542b33f'],
  ['src/shared/observer-capture.ts', '5c08761f50d27da07229f637272fc2eeecacb97722f62afccef4129719660789'],
  ['src/services/worker/transcript-capture.ts', 'eb1fdd9700387831bd3c7a8917c8e3f3b5ff2280335f3ffb8d04eb64175d2def'],
  ['src/services/worker/conversation-observation.ts', '25223c555f48355b162f3b4a763cb7e1e222abe75ce0b289a1d47de0393df706'],
];
const capture = 'CLAUDE_MEM_OBSERVER_ENABLED';
const transcript = 'CLAUDE_MEM_TRANSCRIPT_SEGMENTS_ENABLED';
const signals = 'CLAUDE_MEM_CONVERSATION_OBSERVER_ENABLED';

function verifiedText(root, [path, expected]) {
  const fd = openSync(resolve(root, path), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = fstatSync(fd);
    assert(info.isFile() && info.size < 128 * 1024);
    const text = readFileSync(fd, 'utf8').replaceAll('\r\n', '\n');
    assert.equal(createHash('sha256').update(text).digest('hex'), expected);
    return text;
  } finally {
    closeSync(fd);
  }
}

function readDefault(file, key) {
  const line = file.split('\n').filter(row => row.startsWith('    ' + key + ':'));
  assert.equal(line.length, 1);
  const match = line[0].match(/:\s*'(true|false)'/);
  assert(match);
  return match[1];
}

function pureBody(file, name) {
  // Discard the TypeScript signature. Keep the verified function body as-is.
  const declaration = new RegExp('^export function ' + name + '\\(settings: \\w+\\): boolean (\\{[^{}]*\\n\\})$', 'm');
  const match = file.match(declaration);
  assert(match);
  return 'function ' + name + '(settings) ' + match[1];
}

function check(root) {
  const [settings, gateCode, transcriptCode, signalsCode] = sources.map(source => verifiedText(root, source));
  const defaults = Object.fromEntries([capture, transcript, signals].map(key => [key, readDefault(settings, key)]));
  // node:vm is not a security boundary. Keep all four hash checks above.
  const program = [
    '"use strict";',
    pureBody(gateCode, 'isObserverCaptureEnabled'),
    pureBody(transcriptCode, 'shouldKeepTranscripts'),
    pureBody(signalsCode, 'shouldObserveConversation'),
    '([isObserverCaptureEnabled, shouldKeepTranscripts, shouldObserveConversation].map(fn => fn(input)))',
  ].join('\n');
  // These are effective setting values, not pasted user settings.
  const cases = [
    ['Release defaults', {}, '111'],
    ['Capture off', { [capture]: 'false' }, '000'],
    ['Only signals off', { [signals]: 'false' }, '110'],
    ['Only transcripts off', { [transcript]: 'false' }, '100'],
    ['Both optional features off', { [capture]: 'true', [transcript]: 'false', [signals]: 'false' }, '100'],
  ];
  const rows = cases.map(([label, overrides, expected]) => {
    const input = Object.freeze({ ...defaults, ...overrides });
    const flags = runInNewContext(program, { input }, {
      timeout: 100,
      contextCodeGeneration: { strings: false, wasm: false },
    });
    assert.equal(flags.map(Number).join(''), expected);
    return [label, ...flags.map(on => on ? 'on' : 'off')].join(' | ');
  });
  console.log('Case | Capture | Local transcripts | Conversation signals');
  console.log('--- | --- | --- | ---');
  console.log(rows.join('\n'));
  console.log('\nPASS — 5 flag checks. No session was started, no transcript stored and no model request made.');
}

if (process.argv.length !== 3) {
  console.error('Usage: node check-turns.mjs /path/to/claude-mem-v17.7.0');
  process.exitCode = 2;
} else {
  try {
    check(process.argv[2]);
  } catch {
    console.error('STOP — use the four unchanged v17.7.0 source files with local read access.');
    process.exitCode = 1;
  }
}
