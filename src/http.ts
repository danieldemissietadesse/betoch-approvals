import { createServer, type IncomingMessage } from 'node:http';
import { OwnerDesk, RuleError } from './approvals';
import { accounts, sample } from './sample';

async function readDecision(request: IncomingMessage) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json')
    throw new RuleError(400, 'Send a JSON decision.');
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes > 8192) throw new RuleError(400, 'Decision body too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } catch {
    throw new RuleError(400, 'Invalid JSON.');
  }
}

// This local-only test adapter chooses one of two fixtures via a header.
// It is deliberately separate from the public static build.
export function createDemoServer(desk = new OwnerDesk(sample())) {
  return createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    const reply = (status: number, body: unknown) => {
      res.statusCode = status;
      res.end(JSON.stringify(body));
    };
    const route = /^\/api\/v1\/owner\/approval-requests\/([A-Z0-9-]+)(\/decision)?$/.exec(
      req.url || '',
    );
    if (!route) return reply(404, { error: 'Unknown route.' });
    const [, id, write] = route;
    if (req.method !== (write ? 'POST' : 'GET')) return reply(405, { error: 'Unsupported method.' });
    const auth = accounts.find((a) => a.uid === req.headers['x-demo-actor']);
    if (!auth) return reply(401, { error: 'Select a sample account.' });
    try {
      const data = write ? desk.decide(auth, id, await readDecision(req)) : desk.read(auth, id);
      reply(200, { data });
    } catch (error) {
      if (error instanceof RuleError) return reply(error.code, { error: error.message });
      reply(500, { error: 'Could not complete the operation.' });
    }
  });
}
