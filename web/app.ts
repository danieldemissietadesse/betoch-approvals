import { connectTriage } from './triage';
import { OwnerDesk, RuleError } from '../src/approvals';
import { requests, sample } from '../src/sample';
import { facade } from './facade';

let service = new OwnerDesk(sample());
let index = 0;
let drafts = ['', ''];
let blocked = [false, false];
const root = document.querySelector<HTMLElement>('#desk')!;
const announce = document.querySelector<HTMLElement>('#announce')!;
const money = (minor: number) =>
  'Br ' + (minor / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
const when = (at: string) =>
  new Date(at).toLocaleString('en-GB', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    timeZone: 'UTC',
  }) + ' UTC';
const icons = {
  user: 'M7 8a5 5 0 1 0 10 0A5 5 0 1 0 7 8M3 21a9 7 0 0 1 18 0',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 15v1',
  tick: 'm5 12 4 4L19 6',
  cross: 'm6 6 12 12M6 18 18 6',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  building: 'M3 21h18M6 21V3h12v18M10 8h.5m3 0h.5M10 12h.5m3 0h.5M11 21v-5h2v5',
  clock: 'M3 12a9 9 0 1 1 18 0 9 9 0 0 1-18 0M12 7v5l3 2',
  receipt: 'M5 3h14v18l-4-2-3 2-3-2-4 2zM9 9h6M9 13h6',
};
const icon = (key: keyof typeof icons) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[key]}"/></svg>`;
const safe = (value: string) => {
  const element = document.createElement('span');
  element.textContent = value;
  return element.innerHTML;
};
type View = ReturnType<OwnerDesk['read']>;

function review({ approval, ticket }: View) {
  const current = requests[index];
  const other = requests[1 - index];
  if (approval.status !== 'pending') {
    const approved = approval.status === 'approved';
    return `<div class="result ${approved ? 'accepted' : 'returned'}">
   ${icon(approved ? 'tick' : 'cross')}<h2>Repair ${approved ? 'approved' : 'declined'}</h2>
   <p>${approved ? 'The manager can proceed with this quote for ' + money(ticket.totalMinor) + '.' : 'The manager can review your reason and submit a new quote.'} This decision is final.</p></div>
   ${approval.decisionNote ? `<blockquote>${safe(approval.decisionNote)}</blockquote>` : ''}
   <div class="signature">${icon('user')} ${current.property} · ${approval.decisionBy}</div>
   <button class="primary" data-action="other">View ${other.property} ${icon('arrow')}</button>`;
  }
  return `<div class="identity">${icon('user')} ${current.property} owner <span>${current.account.uid}</span></div>
 <h2>Review the quote</h2><p>Approve ${money(ticket.totalMinor)} for this repair or explain why you’re declining.</p>
 <label for="note">Decision note <small>Required to decline</small></label>
 <textarea id="note" rows="3" maxlength="400" placeholder="E.g. Please get a second quote." aria-describedby="validation"></textarea>
 <p role="alert" id="validation"></p>
 <div class="actions"><button data-action="approve" class="primary">${icon('tick')} Approve repair</button>
 <button data-action="decline" class="outline">Decline</button></div>
 <div class="guard">
 ${
   blocked[index]
     ? `<div class="denial">${icon('lock')}<div><b>Access denied · 403</b><p>The ${other.property} owner cannot decide this request. The quote is still pending.</p></div></div>`
     : `<button data-action="test">${icon('lock')} Try as the other owner ${icon('arrow')}</button>`
 }
 </div>`;
}

function activity({ ticket, approval, activity }: View) {
  return `<section class="trail"><h2>Audit trail</h2>
 <ol><li><i></i><div><b>Manager requested approval</b><span>${ticket.id} · ${approval.id} · Original quote</span></div></li>
 ${activity.map((a) => `<li><i></i><div><b>Owner ${a.decision} the repair</b><span>${a.actor} · ${when(a.at)}</span><code>${a.action} / ${a.targetId} / v${a.revision}</code></div></li>`).join('')}</ol></section>`;
}

function render(message = '', focus?: string) {
  const { id, account, property } = requests[index];
  const view = service.read(account, id);
  root.dataset.revision = String(view.approval.revision);
  const { ticket, approval } = view;
  const pending = approval.status === 'pending';
  root.innerHTML = `<div class="intro">
   <div><h1>Owner desk</h1><p>Review maintenance requests for two sample owners.</p></div>
   <div role="group" aria-label="Sample accounts" class="selector">
   ${requests.map((r, i) => `<button aria-pressed="${i === index}" data-action="pick${i}">${icon('building')} ${r.property}</button>`).join('')}
   </div></div>
   <div class="columns">
   <section class="quote">
    <div class="art">${facade(index === 1)}<span>${property} &nbsp; / &nbsp; ${id}</span></div>
    <div class="summary">
     <div class="status ${approval.status}">${icon(pending ? 'clock' : approval.status === 'approved' ? 'tick' : 'cross')} ${pending ? 'Awaiting owner' : approval.status === 'approved' ? 'Approved' : 'Declined'}</div>
     <h2>${approval.title}</h2><p>${ticket.location} · ${ticket.id}</p>
     <p>${ticket.summary}</p>
     <table><caption>${icon('receipt')} Cost estimate <span>ETB</span></caption>
       <tbody>${ticket.items.map((i) => `<tr><th scope="row">${i.label}</th><td>${money(i.amountMinor)}</td></tr>`).join('')}</tbody>
       <tfoot><tr><th scope="row">Total quote</th><td>${money(ticket.totalMinor)}</td></tr></tfoot>
     </table></div>
   </section>
   <div class="right"><aside tabindex="-1">${review(view)}</aside>${activity(view)}</div>
   </div>`;
  const note = root.querySelector<HTMLTextAreaElement>('#note');
  if (note) note.value = drafts[index];
  announce.textContent = message;
  if (focus)
    root
      .querySelector<HTMLButtonElement>('[data-action="' + focus + '"]')!
      .focus({ preventScroll: true });
  else if (message) root.querySelector('aside')!.focus({ preventScroll: true });
}
root.addEventListener('input', (event) => {
  const input = event.target as HTMLTextAreaElement;
  if (input.id === 'note') {
    drafts[index] = input.value;
    input.removeAttribute('aria-invalid');
    root.querySelector('#validation')!.textContent = '';
  }
});
root.addEventListener('click', (event) => {
  const button = (event.target as Element).closest('button');
  const action = button?.dataset.action;
  if (!action) return;
  if (action === 'pick0' || action === 'pick1' || action === 'other') {
    index = action === 'other' ? 1 - index : Number(action.slice(-1));
    render('Viewing ' + requests[index].property + '.', 'pick' + index);
    if (action === 'other') root.querySelector('.intro')!.scrollIntoView({ block: 'start' });
    return;
  }
  const { account, id } = requests[index];
  if (action === 'test') {
    try {
      service.decide(requests[1 - index].account, id, { status: 'approved' });
      throw new Error('Unexpected cross-owner write.');
    } catch (error) {
      if (!(error instanceof RuleError && error.code === 403)) throw error;
      blocked[index] = true;
      render('Other owner denied. This request is unchanged.');
      return;
    }
  }
  if (action !== 'approve' && action !== 'decline') return;
  try {
    const result = service.decide(account, id, {
      status: action === 'approve' ? 'approved' : 'rejected',
      decisionNote: drafts[index] || undefined,
      expectedRevision: Number(root.dataset.revision),
    });
    render('Repair ' + result.status + '. Audit trail updated.');
    refreshTriage();
  } catch (error) {
    if (!(error instanceof RuleError)) throw error;
    const note = root.querySelector<HTMLTextAreaElement>('#note')!;
    root.querySelector('#validation')!.textContent = error.message;
    note.setAttribute('aria-invalid', 'true');
    note.focus();
  }
});
document.querySelector('#reset')!.addEventListener('click', () => {
  service = new OwnerDesk(sample());
  index = 0;
  drafts = ['', ''];
  blocked = [false, false];
  render('Sample requests reset.');
});
render();

const refreshTriage = connectTriage(() => service, selected => {
  index = selected;
  render('Review the matching maintenance record.');
  root.scrollIntoView({ block: 'start' });
});
