// The three things the mayor decides for every day (#116): the tax, the
// rations and the money for festivals. Each choice has one gain and one
// price, and the middle one is the city as it always was. A choice starts
// with the next month, so nobody turns the tax up for a single day. Pure
// rules; the sheet is src/cityhall-sheet.js.
import { capacityOf } from './housing.js';
import { START } from './balance.js';

export const POLICIES = Object.freeze({
  // Percent of tax, how fast newcomers come, the share that leaves each month.
  tax: Object.freeze({
    low: Object.freeze({ rate: 5, arrivals: 1.25, leave: 0 }),
    usual: Object.freeze({ rate: START.taxRatePercent, arrivals: 1, leave: 0 }),
    high: Object.freeze({ rate: 9, arrivals: 1, leave: 0.02 })
  }),
  // How much a person eats, and how many more houses grow at each step.
  // Null: none grows at all.
  rations: Object.freeze({
    low: Object.freeze({ eats: 0.8, grow: null }), usual: Object.freeze({ eats: 1, grow: 0 }), high: Object.freeze({ eats: 1.3, grow: 1 })
  }),
  // What a festival costs and how long it lasts.
  festivals: Object.freeze({
    low: Object.freeze({ cost: 0.5, days: 0.5 }), usual: Object.freeze({ cost: 1, days: 1 }), high: Object.freeze({ cost: 1.6, days: 2 })
  })
});
export const POLICY_IDS = Object.keys(POLICIES);
export const CHOICES = ['low', 'usual', 'high'];

const usual = () => Object.fromEntries(POLICY_IDS.map((id) => [id, 'usual']));
// `now` is what holds this month, `next` what the player chose for the next.
export const startingPolicies = () => ({ now: usual(), next: usual() });
export const policyOf = (city, id) => POLICIES[id][city.policies?.now[id] ?? 'usual'];

export function choosePolicy(city, id, choice) {
  if (!POLICIES[id]?.[choice]) throw new RangeError(`Unknown policy: ${id} ${choice}`);
  city.policies.next[id] = choice;
}

// The first people to go live in the poorest homes, one from each at a time.
// Those with a job in a public building stay.
function leaveTown(city, count) {
  const free = (home) => home.residents - (home.workersRecruited ?? 0) - (home.buildersAssigned ?? 0);
  const homes = [...city.residences].sort((a, b) => a.level - b.level);
  let left = count;
  while (left > 0) {
    const before = left;
    for (const home of homes) {
      if (left > 0 && free(home) > 1) {
        home.residents -= 1;
        home.capacity = capacityOf(home); // no longer overfull
        left -= 1;
      }
    }
    if (left === before) break;
  }
  return count - left;
}

// At the end of the month, once the tax is in: some may leave, then the new
// choices begin. Returns how many people left.
export function turnPolicies(city) {
  const people = city.residences.reduce((sum, { residents }) => sum + residents, 0);
  const left = leaveTown(city, Math.floor(people * policyOf(city, 'tax').leave));
  city.policies.now = { ...city.policies.next };
  city.taxRatePercent = policyOf(city, 'tax').rate;
  return left;
}

const isSet = (set) => Boolean(set) && POLICY_IDS.every((id) => CHOICES.includes(set[id]));
export const isPolicies = (policies) => isSet(policies?.now) && isSet(policies?.next);
