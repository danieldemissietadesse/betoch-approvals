// Maintenance-ticket subset of Betoch's owner portal. Both interfaces call
// this service. Mutating identity or scope through the decision body is disallowed.
export type Role = 'owner' | 'agent' | 'tenant';
export type Principal = { uid: string; role: Role; email?: string };
type RecordState = 'active' | 'archived';
type Owner = { id: string; authUid?: string; email?: string; status: RecordState };
type Site = { id: string; name: string; landlordIds: string[]; status: RecordState };
export type Quote = { label: string; amountMinor: number };
type Ticket = {
  id: string;
  propertyId: string;
  landlordId?: string;
  status: RecordState;
  location: string;
  summary: string;
  items: Quote[];
};
type Decision = 'approved' | 'rejected';
type Request = {
  id: string;
  targetType: 'ticket' | 'lease';
  targetId: string;
  requestedFromRole: Role;
  title: string;
  status: 'pending' | Decision;
  revision: number;
  decisionAt?: string;
  decisionBy?: string;
  decisionNote?: string;
};
export type Records = {
  owners: Owner[];
  properties: Site[];
  tickets: Ticket[];
  approvals: Request[];
};
type Audit = {
  action: 'DECIDE';
  entity: 'approvalRequest';
  targetId: string;
  decision: Decision;
  actor: string;
  at: string;
  revision: number;
  ownerScoped: true;
};
export class RuleError extends Error {
  constructor(
    public code: 400 | 403 | 409,
    message: string,
  ) {
    super(message);
  }
}
function denied(): never {
  throw new RuleError(403, 'This approval is unavailable to this account.');
}
function invalid(message: string): never {
  throw new RuleError(400, message);
}
const normalize = (email?: string) => email?.trim().toLowerCase();

// Prefer an explicit UID link. The email fallback applies only to unlinked
// profiles, and only when the trusted account has a unique active match.
function resolveLandlordScope(owners: Owner[], auth: Principal) {
  if (auth.role !== 'owner' || !auth.uid.trim()) denied();
  const active = owners.filter((o) => o.status !== 'archived');
  const linked = active.filter((o) => o.authUid === auth.uid);
  const email = normalize(auth.email);
  const matches =
    linked.length > 0
      ? linked
      : active.filter((o) => !o.authUid && email && normalize(o.email) === email);
  if (matches.length !== 1) denied();
  return matches[0].id;
}

function scopedRequest(records: Records, auth: Principal, id: string) {
  const landlordId = resolveLandlordScope(records.owners, auth);
  const approval = records.approvals.find((r) => r.id === id);
  if (!approval || approval.requestedFromRole !== 'owner' || approval.targetType !== 'ticket')
    denied();
  const propertyIds = new Set(
    records.properties
      .filter((p) => p.landlordIds.includes(landlordId) && p.status !== 'archived')
      .map((p) => p.id),
  );
  const ticket = records.tickets.find((t) => t.id === approval.targetId);
  if (
    !ticket ||
    ticket.status === 'archived' ||
    !(ticket.landlordId === landlordId || propertyIds.has(ticket.propertyId))
  )
    denied();
  return { approval, ticket };
}

function parseBody(body: unknown, approval: Request) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid('Supply a decision.');
  const { status, decisionNote, expectedRevision } = body as Record<string, unknown>;
  if (status !== 'approved' && status !== 'rejected') invalid('Choose approve or decline.');
  if (approval.status !== 'pending') invalid('Only pending requests can be decided.');
  if (expectedRevision !== undefined && expectedRevision !== approval.revision)
    throw new RuleError(409, 'The request has changed. Review the latest version.');
  if (decisionNote !== undefined && typeof decisionNote !== 'string')
    invalid('Enter the note as text.');
  const note = decisionNote === undefined ? approval.decisionNote : decisionNote.trim();
  if (decisionNote !== undefined && !note) invalid('Remove the blank note or enter a reason.');
  if (status === 'rejected' && !note) invalid('Add a reason before declining the repair.');
  if (note && note.length > 400) invalid('Keep the note to 400 characters.');
  return { status: status as Decision, decisionNote: note };
}

export function totalMinor(items: Quote[]) {
  let total = 0;
  for (const { amountMinor } of items) {
    if (
      !Number.isSafeInteger(amountMinor) ||
      amountMinor < 0 ||
      !Number.isSafeInteger(total + amountMinor)
    )
      invalid('Quote values must be whole non-negative minor units.');
    total += amountMinor;
  }
  return total;
}

export class OwnerDesk {
  #records: Records;
  #audit: Audit[] = [];
  constructor(
    records: Records,
    private now = () => new Date().toISOString(),
  ) {
    this.#records = structuredClone(records);
    for (const ticket of this.#records.tickets) totalMinor(ticket.items);
  }

  read(auth: Principal, id: string) {
    const { approval, ticket } = scopedRequest(this.#records, auth, id);
    const activity = this.#audit.filter((a) => a.targetId === id);
    return structuredClone({
      approval,
      ticket: {
        id: ticket.id,
        location: ticket.location,
        summary: ticket.summary,
        items: ticket.items,
        totalMinor: totalMinor(ticket.items),
      },
      activity,
    });
  }

  decide(auth: Principal, id: string, body: unknown) {
    // Check scope before revealing decision state, note validation or revisions.
    const { approval } = scopedRequest(this.#records, auth, id);
    const decision = parseBody(body, approval);
    const at = this.now();
    const revision = approval.revision + 1;
    const event: Audit = {
      action: 'DECIDE',
      entity: 'approvalRequest',
      targetId: id,
      decision: decision.status,
      actor: auth.uid,
      at,
      revision,
      ownerScoped: true,
    };
    // Synchronous in-memory transition. No awaits between validation and write.
    Object.assign(approval, decision, { decisionAt: at, decisionBy: auth.uid, revision });
    this.#audit.push(event);
    return structuredClone(approval);
  }
}
