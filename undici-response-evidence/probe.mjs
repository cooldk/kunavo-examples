// Synthetic responses from a server bound only to 127.0.0.1.
// No API keys, generation, billing data, external services, or production retries.
import assert from 'node:assert/strict';
import http from 'node:http';
import { createRequire } from 'node:module';
import { once } from 'node:events';
import { request, Agent } from 'undici';

const require = createRequire(import.meta.url);
const valid = '{"task_id":"synthetic-1","status":"succeeded"}';
const incompleteJSON = '{"task_id":"synthetic-1","status":';
const checks = [];
const timers = new Set();
const sockets = new Set();
const hits = new Map();
const check = (label, condition) => {
  assert.ok(condition, label);
  checks.push(label);
};

const server = http.createServer((req, res) => {
  hits.set(req.url, (hits.get(req.url) ?? 0) + 1);
  const body = req.url === '/invalid-json' ? incompleteJSON : valid;
  const status = req.url === '/http-error' ? 503 : 200;
  res.writeHead(status, {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(body) + (req.url === '/truncated' ? 16 : 0),
  });
  res.flushHeaders();
  if (req.url === '/body-timeout') return;
  if (req.url === '/truncated') {
    res.write(body);
    const timer = setTimeout(() => {
      timers.delete(timer);
      res.destroy();
    }, 60);
    timers.add(timer);
    return;
  }
  res.end(body);
});
server.on('connection', socket => {
  sockets.add(socket);
  socket.on('close', () => sockets.delete(socket));
});

async function observe(origin, path, dispatcher) {
  const row = {
    case: path.slice(1), status_code: null, headers_received: false,
    body_complete: false, received_bytes: 0, parseable_received_prefix: false,
    complete_json_valid: false, expected_shape: false, accepted: false,
    body_error_code: null,
  };
  let body;
  const chunks = [];
  try {
    const response = await request(origin + path, {
      dispatcher, method: 'GET', headersTimeout: 1000, bodyTimeout: 150,
      maxRedirections: 0,
    });
    row.headers_received = true;
    row.status_code = response.statusCode;
    body = response.body;
    try {
      for await (const chunk of body) chunks.push(chunk);
      row.body_complete = true;
    } catch (error) {
      row.body_error_code = error.code ?? error.name;
    }
    const text = Buffer.concat(chunks).toString('utf8');
    row.received_bytes = Buffer.byteLength(text);
    let decoded;
    try {
      decoded = JSON.parse(text);
      row.parseable_received_prefix = true;
    } catch { /* A complete transport body may still not be JSON. */ }
    row.complete_json_valid = row.body_complete && row.parseable_received_prefix;
    row.expected_shape = row.complete_json_valid
      && decoded.task_id === 'synthetic-1' && decoded.status === 'succeeded';
    row.accepted = row.status_code >= 200 && row.status_code < 300
      && row.complete_json_valid && row.expected_shape;
  } finally {
    // Consuming fully or explicitly destroying a body releases its resources.
    if (body && !body.destroyed) body.destroy();
  }
  return row;
}

const dispatcher = new Agent({ connections: 1, pipelining: 1 });
const rows = [];
try {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  check('server bound to loopback', address.address === '127.0.0.1');
  const origin = `http://127.0.0.1:${address.port}`;
  for (const path of ['/complete', '/truncated', '/invalid-json', '/http-error', '/body-timeout']) {
    rows.push(await observe(origin, path, dispatcher));
  }
  const [complete, truncated, invalid, httpError, timeout] = rows;
  check('complete control accepted', complete.accepted);
  check('complete control has all expected bytes', complete.received_bytes === Buffer.byteLength(valid));
  check('truncated response exposed status 200', truncated.headers_received && truncated.status_code === 200);
  check('truncated body contains a parseable JSON prefix', truncated.parseable_received_prefix);
  check('truncated body did not complete', !truncated.body_complete && truncated.body_error_code !== null);
  check('parseable truncated prefix is not accepted', !truncated.accepted && !truncated.complete_json_valid);
  check('invalid JSON body completed transport', invalid.body_complete && invalid.body_error_code === null);
  check('invalid JSON is not accepted', !invalid.complete_json_valid && !invalid.accepted);
  check('HTTP error has complete valid JSON', httpError.body_complete && httpError.complete_json_valid);
  check('HTTP error is not accepted', httpError.status_code === 503 && !httpError.accepted);
  check('body timeout occurred after status 200', timeout.status_code === 200 && timeout.headers_received);
  check('native body timeout code observed', timeout.body_error_code === 'UND_ERR_BODY_TIMEOUT');
  check('body timeout is not accepted', !timeout.body_complete && !timeout.accepted);
  check('no scenario retried its request', [...hits.values()].every(count => count === 1) && hits.size === 5);
  check('only the successful complete result accepted', rows.filter(row => row.accepted).length === 1);
} finally {
  for (const timer of timers) clearTimeout(timer);
  timers.clear();
  await dispatcher.destroy();
  for (const socket of sockets) socket.destroy();
  await new Promise(resolve => server.close(resolve));
}
check('server stopped', !server.listening);
check('no fixture timers remain', timers.size === 0);
console.log(JSON.stringify({
  node: process.version, undici: require('undici/package.json').version,
  scope: 'Five synthetic HTTP/1.1 loopback responses; no external API or real task.',
  cases: rows, requests: Object.fromEntries(hits), checks_passed: checks.length, checks,
}, null, 2));
