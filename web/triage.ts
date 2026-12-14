import { triage } from '../src/triage';
import { requests } from '../src/sample';
import type { OwnerDesk } from '../src/approvals';

const samples = [
  'The water pump in the utility room is leaking again. Water pressure drops every morning.',
  'The lobby door stays open. It will not close unless I pull it shut. Could someone check the closer?',
];

export function connectTriage(getDesk: () => OwnerDesk, handoff: (index: number) => void) {
  const form = document.querySelector<HTMLFormElement>('#intake')!;
  const input = form.querySelector<HTMLTextAreaElement>('#resident')!;
  const property = form.querySelector<HTMLSelectElement>('#building')!;
  const output = document.querySelector<HTMLElement>('#routing')!;
  const error = document.querySelector<HTMLElement>('#triage-error')!;

  function clear() {
    output.innerHTML = '<h2>Message changed</h2><p>Analyse the updated request to check its routing.</p>';
    error.textContent = '';
  }

  function analyse() {
    const index = property.selectedIndex;
    const current = requests[index];
    if (!input.value.trim()) {
      error.textContent = 'Enter a resident message.';
      input.focus();
      return;
    }
    const result = triage(input.value, index);
    const record = result.quote ? getDesk().read(current.account, result.quote) : undefined;
    const ticket = record?.ticket;
    const approval = record?.approval;
    output.innerHTML = `<div class="route-title"><span>Suggested category</span>
       <b class="${result.priority.toLowerCase()}">${result.priority} priority</b></div>
      <h2>${result.category === 'other' ? 'Needs clarification' : result.category[0].toUpperCase() + result.category.slice(1)}</h2>
      <p>Matching words · <span id="evidence"></span></p>
      <div class="match">${ticket && approval ?
        `<strong>${approval.title} · ${ticket.id}</strong><p>${current.property} / ${ticket.location} · ${approval.id} · ${approval.status}</p>`
        : '<strong>Manager review required</strong>'}
        <p>${result.next}</p></div>
      ${approval ? '<button class="primary" id="handoff">Review matching quote ↓</button>' : ''}`;
    output.querySelector('#evidence')!.textContent = result.evidence.slice(0, 5).join(', ') || 'none';
    output.querySelector('#handoff')?.addEventListener('click', () => {
      if (property.selectedIndex !== index || triage(input.value, index).quote !== result.quote) return;
      handoff(index);
    });
  }
  function sample(index: number) {
    property.selectedIndex = index;
    input.value = samples[index];
    error.textContent = '';
    analyse();
  }
  form.addEventListener('input', clear);
  form.addEventListener('submit', event => { event.preventDefault(); analyse(); });
  form.querySelectorAll<HTMLButtonElement>('[data-example]').forEach(button => {
    button.onclick = () => sample(Number(button.dataset.example));
  });
  document.querySelector('#reset')!.addEventListener('click', () => sample(0));
  sample(0);
  return () => { if (output.querySelector('#evidence')) analyse(); };
}
