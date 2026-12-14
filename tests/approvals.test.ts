import assert from 'node:assert/strict';
import test from 'node:test';
import { OwnerDesk, RuleError, totalMinor, type Principal } from '../src/approvals';
import { accounts, sample } from '../src/sample';

const [a, b] = accounts;
const id = 'AR-041';
const approve = { status: 'approved' };
const reject = { status: 'rejected', decisionNote: '  Please request another quote.  ' };
const status = (code: number) => (e: unknown) => e instanceof RuleError && e.code === code;
const make = () => new OwnerDesk(sample());

test('the owner sees the linked job and a correctly summed quote', () => {
  const d = make();
  assert.equal(d.read(a, id).ticket.totalMinor, 420000);
  assert.equal(d.read(b, 'AR-042').ticket.totalMinor, 230000);
  assert.throws(() => totalMinor([{ label: 'fraction', amountMinor: 1.1 }]));
  assert.throws(() => totalMinor([{ label: 'negative', amountMinor: -1 }]));
  assert.throws(() =>
    totalMinor([
      { label: 'large', amountMinor: Number.MAX_SAFE_INTEGER },
      { label: 'extra', amountMinor: 1 },
    ]),
  );
});

test('an unrelated owner cannot read or decide a request, even with a forged body', () => {
  const d = make();
  const before = d.read(a, id);
  assert.throws(() => d.read(b, id), status(403));
  assert.throws(
    () => d.decide(b, id, { ...approve, uid: a.uid, landlordId: 'landlord-0' }),
    status(403),
  );
  assert.throws(() => d.decide(b, id, {}), status(403));
  assert.throws(() => d.read(b, 'AR-999'), status(403));
  assert.deepEqual(d.read(a, id), before);
});

test('only a matched owner has authority', () => {
  const d = make();
  for (const auth of [
    { ...a, role: 'tenant' },
    { ...a, role: 'agent' },
    { uid: 'unknown', role: 'owner', email: a.email },
  ] as Principal[])
    assert.throws(() => d.decide(auth, id, approve), status(403));
});

test('ambiguous or archived profiles fail closed', () => {
  for (const ambiguous of [true, false]) {
    const data = sample();
    if (ambiguous) data.owners.push({ ...data.owners[0], id: 'extra' });
    else data.owners[0].status = 'archived';
    assert.throws(() => new OwnerDesk(data).read(a, id), status(403));
  }
});

test('email fallback matches only unlinked profiles, normalizes, and rejects duplicates', () => {
  const data = sample();
  delete data.owners[0].authUid;
  const auth = { ...a, email: ' ONE@EXAMPLE.TEST ' };
  assert.equal(new OwnerDesk(data).read(auth, id).approval.id, id);
  data.owners.push({ ...data.owners[0], id: 'extra' });
  assert.throws(() => new OwnerDesk(data).read(auth, id), status(403));
});

test('property ownership and a direct ticket assignment are independent valid paths', () => {
  const data = sample();
  data.properties[0].landlordIds = [];
  assert.throws(() => new OwnerDesk(data).read(a, id), status(403));
  data.tickets[0].landlordId = data.owners[0].id;
  assert.equal(new OwnerDesk(data).decide(a, id, approve).status, 'approved');
  data.tickets[0].status = 'archived';
  assert.throws(() => new OwnerDesk(data).read(a, id), status(403));
});

test('inactive links, unsupported targets and requests for other roles are excluded', () => {
  const data = sample();
  for (const modify of [
    () => {
      data.properties[0].status = 'archived';
    },
    () => {
      data.tickets[0].status = 'archived';
    },
    () => {
      data.approvals[0].targetType = 'lease';
    },
    () => {
      data.approvals[0].requestedFromRole = 'agent';
    },
    () => {
      data.approvals[0].targetId = 'unknown';
    },
  ]) {
    Object.assign(data, sample());
    modify();
    assert.throws(() => new OwnerDesk(data).decide(a, id, approve), status(403));
  }
});

test('bad decisions and missing reasons leave no audit entry', () => {
  const d = make();
  const initial = d.read(a, id);
  for (const body of [
    undefined,
    null,
    [],
    {},
    'yes',
    { status: 'pending' },
    { status: 'rejected' },
    { ...approve, decisionNote: '  ' },
    { ...reject, decisionNote: '  ' },
    { ...approve, decisionNote: 23 },
    { ...reject, decisionNote: 'x'.repeat(401) },
  ]) {
    assert.throws(() => d.decide(a, id, body), status(400));
    assert.deepEqual(d.read(a, id), initial);
  }
});

test('a decision is final, the clock and actor come from the service and the note is trimmed', () => {
  const at = '2026-05-22T09:30:00.000Z';
  const d = new OwnerDesk(sample(), () => at);
  const saved = d.decide(a, id, {
    ...reject,
    expectedRevision: 1,
    decisionBy: b.uid,
    decisionAt: 'yesterday',
  });
  assert.equal(saved.decisionNote, 'Please request another quote.');
  assert.equal(saved.decisionAt, at);
  assert.equal(saved.decisionBy, a.uid);
  assert.equal(saved.revision, 2);
  assert.throws(() => d.decide(a, id, approve), status(400));
  assert.deepEqual(d.read(a, id).activity, [
    {
      action: 'DECIDE',
      entity: 'approvalRequest',
      targetId: id,
      decision: 'rejected',
      actor: a.uid,
      at,
      revision: 2,
      ownerScoped: true,
    },
  ]);
  assert.deepEqual(d.read(b, 'AR-042').activity, []);
});

test('stale revisions and failed clock reads do not commit', () => {
  const d = new OwnerDesk(sample(), () => {
    throw new Error('clock');
  });
  const initial = d.read(a, id);
  assert.throws(() => d.decide(a, id, { ...approve, expectedRevision: 0 }), status(409));
  assert.throws(() => d.decide(a, id, approve), /clock/);
  assert.deepEqual(d.read(a, id), initial);
});

test('input objects and returned records do not alias the store', () => {
  const data = sample();
  const d = new OwnerDesk(data);
  data.tickets[0].items = [];
  d.read(a, id).approval.revision = 100;
  const receipt = d.decide(a, id, approve);
  receipt.status = 'pending';
  const after = d.read(a, id);
  assert.equal(after.ticket.items.length, 2);
  assert.equal(after.approval.revision, 2);
  assert.equal(after.approval.status, 'approved');
});
