// Small HTTP service on the host, so that n8n in Docker can start an Antigravity exploration.
// It can do nothing else: the only endpoint takes a project profile and runs explore.mjs.
import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { explore } from './explore.mjs';

// The default address is the gateway of the Docker network of n8n: reachable by containers, not from outside.
const HOST = process.env.QA_RUNNER_HOST || '172.19.0.1';
const PORT = Number(process.env.QA_RUNNER_PORT) || 8765;
const TOKEN_FILE = process.env.QA_RUNNER_TOKEN_FILE || join(homedir(), '.config/qa-runner/token');

async function token() {
  try {
    return (await readFile(TOKEN_FILE, 'utf8')).trim();
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
    const fresh = randomBytes(32).toString('hex');
    await mkdir(dirname(TOKEN_FILE), { recursive: true, mode: 0o700 });
    await writeFile(TOKEN_FILE, fresh + '\n', { mode: 0o600 });
    return fresh;
  }
}

const secret = await token();

// "node server.mjs --credential FILE" writes the n8n credential for this service, for "n8n import:credentials".
if (process.argv[2] === '--credential') {
  await writeFile(process.argv[3], JSON.stringify([{
    id: 'qaRunnerHeader', name: 'qa-runner', type: 'httpHeaderAuth',
    data: { name: 'Authorization', value: `Bearer ${secret}` },
  }]), { mode: 0o600 });
  process.exit(0);
}

const expected = Buffer.from(`Bearer ${secret}`);
let busy = false;

const server = createServer(async (req, res) => {
  const reply = (status, body) => {
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify(body));
  };
  const given = Buffer.from(req.headers.authorization || '');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return reply(401, { error: 'unauthorized' });
  if (req.method !== 'POST' || req.url !== '/explore') return reply(404, { error: 'not found' });
  if (busy) return reply(409, { error: 'another exploration is running' });

  busy = true;
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1e6) return reply(413, { error: 'request too large' });
      chunks.push(chunk);
    }
    const { profile, feedback } = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    console.log('exploration started');
    const result = await explore(profile, feedback || [], (line) => console.log(line));
    console.log(`exploration finished, ${result.findings.length} findings`);
    reply(200, result);
  } catch (e) {
    console.error(e.message);
    reply(500, { error: e.message });
  } finally {
    busy = false;
  }
});

server.requestTimeout = 0;
server.listen(PORT, HOST, () => console.log(`qa-runner listens on http://${HOST}:${PORT}`));
