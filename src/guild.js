// The craftsmen's academy (#150): a school and a library with all their
// people teach the city one craft at a time. Each costs money and days, and
// then it is there for good. Pure rules; the effects are read where they
// happen (food and upkeep in game-state.js, sites in orders.js, the ship
// and the carts in harbour.js / neighbours.js, workshops in workshops.js),
// the table is in the city hall (cityhall-sheet.js).
export const CRAFTS = Object.freeze({
  mill: Object.freeze({ cost: 300, days: 60, effect: 'harvest', by: 1.1 }), // the fields bring more
  pickling: Object.freeze({ cost: 500, days: 90, effect: 'eaten', by: 0.95, after: 'mill' }), // people eat less
  mortar: Object.freeze({ cost: 400, days: 60, effect: 'building', by: 1.2 }), // sites are done sooner
  vault: Object.freeze({ cost: 700, days: 90, effect: 'upkeep', by: 0.75, after: 'mortar' }), // roads and public buildings cost less
  kiln: Object.freeze({ cost: 300, days: 60, effect: 'price', by: 1.25 }), // the ship pays more for what the city makes
  seal: Object.freeze({ cost: 500, days: 90, effect: 'workshops', by: 1.2, after: 'kiln' }) // workshops work faster
});
export const CRAFT_IDS = Object.keys(CRAFTS);

export const startingGuild = () => ({
  known: [], // crafts, in the order they were learnt
  learning: null // { id, left }: days of teaching still to come
});
const guildOf = (city) => city.guild ?? startingGuild();

// One school and one library, open and with everyone at work.
const teaches = (city, kind) => city.buildings.some((building) => building.kind === kind && !building.fire
  && building.workersAssigned >= building.workersRequired);
export const isOpen = (city) => teaches(city, 'school') && teaches(city, 'library');

// Why this craft cannot be begun now, or null when it can.
export function refusal(city, id) {
  const craft = CRAFTS[id];
  if (!craft) throw new RangeError(`Unknown craft: ${id}`);
  const { known, learning } = guildOf(city);
  if (known.includes(id)) return 'known';
  if (learning) return 'busy';
  if (craft.after && !known.includes(craft.after)) return 'after';
  if (!isOpen(city)) return 'closed';
  return city.denarii < craft.cost ? 'money' : null;
}

// Pays and begins; says whether it did.
export function beginCraft(city, id) {
  if (refusal(city, id)) return false;
  city.guild ??= startingGuild();
  city.denarii -= CRAFTS[id].cost;
  city.guild.learning = { id, left: CRAFTS[id].days };
  return true;
}

// One day of teaching. A closed school only makes it wait. Returns the id of
// the craft that was learnt today, or null.
export function guildDay(city) {
  const { learning } = guildOf(city);
  if (!learning || !isOpen(city)) return null;
  learning.left -= 1;
  if (learning.left > 0) return null;
  city.guild.known.push(learning.id);
  city.guild.learning = null;
  return learning.id;
}

// What to multiply by for one kind of effect; 1 for a city that knows nothing.
export const craftOf = (city, effect) => guildOf(city).known
  .reduce((product, id) => (CRAFTS[id].effect === effect ? product * CRAFTS[id].by : product), 1);

export function isGuild(guild) {
  const { known, learning } = guild ?? {};
  return Array.isArray(known) && new Set(known).size === known.length && known.every((id, index) => Object.hasOwn(CRAFTS, id)
    && (!CRAFTS[id].after || known.slice(0, index).includes(CRAFTS[id].after)))
    && (learning === null || (Object.hasOwn(CRAFTS, learning?.id) && !known.includes(learning.id)
      && (!CRAFTS[learning.id].after || known.includes(CRAFTS[learning.id].after))
      && Number.isInteger(learning.left) && learning.left > 0 && learning.left <= CRAFTS[learning.id].days));
}
