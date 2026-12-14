import { requests } from './sample';

// Balanced, synthetic examples. Training occurs locally once per page load.
// No request text or owner decisions are added to the training corpus.
const examples = {
  plumbing: [
    'utility room water pump leaks leaking seal pressure drops',
    'water pipe leak sink tap dripping water running wet',
    'toilet blocked drain shower pipe backed up flooding',
    'water pump noisy no pressure leaking burst pipes',
  ],
  security: [
    'entrance lobby door closer broken open latch',
    'front door lock will not close closes slowly hinges',
    'gate jammed keys missing lock stuck front entrance',
    'lobby door failing close hydraulic closer building unsecured',
  ],
  electrical: [
    'lights outlets power tripped breaker electrical wiring',
    'no power light switch flickering socket fuse plugs',
    'electricity outlet sparks electrical burning smell voltage',
    'electric lights dark hall power outage circuit breaker',
  ],
  appliance: [
    'fridge freezer stopped cooling food warm compressor',
    'oven stove not heating appliance controls',
    'washer washing machine spinning dryer noise',
    'refrigerator dishwasher microwave broken appliance',
  ],
  cleaning: [
    'hall trash bins rubbish spilling smells dirty',
    'cleaning stairwell floors muddy lobby needs sweeping',
    'garbage collection spilled rubbish overflowing bins',
    'stains carpet dirty windows clean common spaces',
  ],
} as const;

type Category = keyof typeof examples;
const tokens = (text: string) => text.toLowerCase().match(/[a-z]{3,}/g) ?? [];
const vocabulary = new Set<string>();
const corpus = (Object.keys(examples) as Category[]).map(category => {
  const words = examples[category].flatMap(tokens);
  const counts = new Map<string, number>();
  for (const word of words) {
    vocabulary.add(word);
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return { category, counts, size: words.length };
});

function classify(text: string) {
  const words = tokens(text).filter(word => vocabulary.has(word));
  const ranked = corpus.map(({ category, counts, size }) => ({
    category,
    score: words.reduce((sum, word) =>
      sum + Math.log(((counts.get(word) ?? 0) + 1) / (size + vocabulary.size)), 0),
    evidence: [...new Set(words.filter(word => counts.has(word)))],
  })).sort((a, b) => b.score - a.score);
  const winner = ranked[0];
  // Abstain on one-word evidence and when the top two likelihoods are too close.
  const uncertain = winner.evidence.length < 2 || winner.score - ranked[1].score < Math.log(2);
  return { category: uncertain ? 'other' as const : winner.category, evidence: winner.evidence };
}

export function triage(message: string, propertyIndex: number) {
  if (typeof message !== 'string' || !message.trim() || message.length > 600)
    throw new Error('Enter a resident message of 1 to 600 characters.');
  if (!Number.isInteger(propertyIndex) || !requests[propertyIndex]) throw new Error('Select a property.');
  const result = classify(message);
  const urgent = /\b(smoke|sparks?|fire|flooding|gas smell|burning smell)\b/i.test(message);
  const high = /\b(leaks?|leaking|burst|unsecured|no power|no water|won.t lock)\b/i.test(message);
  const priority = urgent ? 'Urgent' : high ? 'High' : 'Medium';
  const ambiguous = /\b(not the|no longer|already fixed|resolved|false alarm)\b/i.test(message);
  const pump = /\bpump\b/i.test(message) && /\b(leak|leaks|leaking|seal|pressure)\b/i.test(message);
  const door = /\bdoor\b/i.test(message) && /\b(closer|close|closing|closes|hinges)\b/i.test(message);
  const match = propertyIndex === 0 ? pump && result.category === 'plumbing'
    : door && result.category === 'security';
  const quote = match && !urgent && !ambiguous && !(pump && door) ? requests[propertyIndex].id : null;
  const next = urgent ? 'Flag for immediate human review. This demo cannot contact building staff.'
    : quote ? 'Check the ticket and quote against the resident’s message before opening owner review.'
    : 'Ask the manager to verify the location and scope. No quote is linked.';
  return { ...result, priority, quote, next };
}
