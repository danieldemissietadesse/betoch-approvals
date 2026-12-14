import assert from 'node:assert/strict';
import test from 'node:test';
import { once } from 'node:events';
import { createDemoServer } from '../src/http';

async function setup(t: import('node:test').TestContext) {
  const server = createDemoServer().listen(0, '127.0.0.1');
  t.after(() => {
    server.close();
    server.closeAllConnections();
  });
  await once(server, 'listening');
  const a = server.address();
  assert.ok(a && typeof a !== 'string');
  const base = `http://127.0.0.1:${a.port}/api/v1/owner/approval-requests/AR-041`;
  const get = (actor = 'owner-01') => fetch(base, { headers: { 'x-demo-actor': actor } });
  const post = (body: string, actor = 'owner-01') =>
    fetch(base + '/decision', {
      method: 'POST',
      body,
      headers: { 'content-type': 'application/json', 'x-demo-actor': actor },
    });
  return { get, post, base };
}

test('HTTP read, scoped write, replay, and audit projection', async (t) => {
  const { get, post } = await setup(t);
  assert.equal((await get('unknown')).status, 401);
  assert.equal((await get('owner-02')).status, 403);
  assert.equal((await get()).status, 200);
  const body = JSON.stringify({ status: 'approved', decisionBy: 'owner-02' });
  assert.equal((await post(body, 'owner-02')).status, 403);
  assert.equal((await post(body)).status, 200);
  assert.equal((await post(body)).status, 400);
  const { data } = await (await get()).json();
  assert.equal(data.activity.length, 1);
  assert.equal(data.approval.decisionBy, 'owner-01');
});
test('HTTP rejects malformed, oversized and unsupported requests', async (t) => {
  const { get, post, base } = await setup(t);
  assert.equal((await post('{')).status, 400);
  assert.equal((await post('x'.repeat(9000))).status, 400);
  assert.equal((await fetch(base + '/decision')).status, 405);
  assert.equal((await fetch(base + '/other')).status, 404);
  assert.equal((await post('{"status":"approved","expectedRevision":0}')).status, 409);
  assert.equal((await (await get()).json()).data.activity.length, 0);
});
test('two concurrent HTTP decisions yield a single decision event', async (t) => {
  const { get, post } = await setup(t);
  const responses = await Promise.all([
    post('{"status":"approved"}'),
    post('{"status":"rejected","decisionNote":"Get a second quote."}'),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 400]);
  const { data } = await (await get()).json();
  assert.equal(data.activity.length, 1);
  assert.equal(data.approval.status, data.activity[0].decision);
});
