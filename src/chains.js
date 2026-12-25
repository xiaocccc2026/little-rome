// The three production chains (#53): what is dug or grown, where it is
// worked and what comes out. Data only; the rules are in workshops.js.
export const CHAINS = Object.freeze([
  { good: 'pottery', raw: 'clay', site: 'clay-pit', workshop: 'workshop' },
  { good: 'oil', raw: 'olives', site: 'olive-farm', workshop: 'oil-press' },
  { good: 'wine', raw: 'grapes', site: 'vineyard', workshop: 'winery' }
].map(Object.freeze));
export const chainOf = (kind) => CHAINS.find(({ site, workshop }) => site === kind || workshop === kind) ?? null;
export const isSite = (kind) => CHAINS.some(({ site }) => site === kind);
export const isWorkshop = (kind) => CHAINS.some(({ workshop }) => workshop === kind);

// What a place of work carries in the city state: a site its pile, a
// workshop its raw goods, the days left on the batch in hand (null: none)
// and what is finished. Anything else carries nothing.
export const newWorks = (kind) => (isSite(kind) ? { store: 0 }
  : isWorkshop(kind) ? { raw: 0, batch: null, made: 0 } : {});
