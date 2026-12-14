import assert from 'node:assert/strict';
import test from 'node:test';
import { triage } from '../src/triage';

test('the local text model classifies sample vocabulary, ignoring case and punctuation', () => {
  const cases = [
    ['PUMP: leaking water.', 'plumbing'],
    ['The door closer is stuck.', 'security'],
    ['Power outlet sparks', 'electrical'],
    ['Dryer appliance spinning', 'appliance'],
    ['Dirty floors trash', 'cleaning'],
    ['Please come soon', 'other'],
    ['pump pump pump', 'other'],
  ];
  for (const [message, category] of cases)
    assert.equal(triage(message, 0).category, category);
});

test('a property and issue must both match before presenting a quote', () => {
  const pump = 'The water pump is leaking.';
  const door = 'The entrance door closer is broken.';
  assert.equal(triage(pump, 0).quote, 'AR-041');
  assert.equal(triage(pump, 1).quote, null);
  assert.equal(triage(door, 1).quote, 'AR-042');
  assert.equal(triage(door, 0).quote, null);
  assert.equal(triage('The water tap is leaking.', 0).quote, null);
  assert.equal(triage(pump + ' Already fixed.', 0).quote, null);
  assert.equal(triage(pump + ' ' + door, 0).quote, null);
  assert.throws(() => triage(pump, 2));
  assert.throws(() => triage(' '.repeat(10), 0));
  assert.throws(() => triage('x'.repeat(601), 1));
});

test('urgent flags take precedence over a plausible ticket match', () => {
  const result = triage('Water pump leak and flooding in utility room', 0);
  assert.equal(result.priority, 'Urgent');
  assert.equal(result.quote, null);
  assert.equal(triage('Water pump leak in utility room', 0).priority, 'High');
});
