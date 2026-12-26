// What the player has collected (#75): badges, and the page of buildings.
// Badges belong to the player, not to one city, and are kept with the
// settings (src/settings.js). Pure rules; the sheet is src/codex-sheet.js.
//
// A badge is one entry here: its picture and a question about the city.
// Its words are in src/i18n.js, `badge_<id>` and `badgeHow_<id>`.
import { ORDER_KINDS, ORDER_SPECS } from './orders.js';
import { artFor, houseArt } from './city-art.js';
import { daysWithout, everBuilt } from './record.js';
import { beatChallenge } from './scenarios.js';
import { VISITORS } from './visitors.js';

const YEAR = 360;
const SEASON = 90;

export const BADGES = {
  well: { emblem: 'well', won: ({ built }) => built.well >= 1 },
  home: { emblem: 'house', won: ({ residences }) => residences.some(({ level, residents }) => level >= 7 && residents > 0) },
  roads: { emblem: 'road', won: ({ built }) => built.road >= 10 },
  schools: { emblem: 'school', won: ({ built }) => built.school >= 1 && built.library >= 1 },
  baths: { emblem: 'bath', won: ({ built }) => built.bathhouse >= 2 },
  festival: { emblem: 'festival', won: ({ events }) => events.held.some(({ size }) => size === 'big') },
  quiet: { emblem: 'nofire', won: (city) => city.gameDay > YEAR && daysWithout(city, Math.max(0, ...city.events.fires)) >= SEASON },
  fed: { emblem: 'bread', won: (city) => daysWithout(city, city.record.hungry) >= YEAR },
  sold: { emblem: 'trade', won: ({ record }) => record.sold >= 100 },
  rich: { emblem: 'coins', won: ({ denarii }) => denarii >= 10000 },
  people: { emblem: 'people', won: ({ mostPeople }) => mostPeople >= 1000 },
  ratings: { emblem: 'star', won: ({ cheered }) => cheered >= 60 },
  visitors: { emblem: 'mask', won: ({ visitors }) => VISITORS.every((id) => visitors.met[id] !== undefined) },
  senate: { emblem: 'senate', won: ({ senate }) => senate.kept >= 3 }, // (#116)
  drought: { emblem: 'drought', won: (city) => beatChallenge(city, 'drought') }, // (#126)
  poor: { emblem: 'poor', won: (city) => beatChallenge(city, 'poor') },
  arch: { emblem: 'arch', won: ({ built }) => built.arch >= 1 },
  arena: { emblem: 'arena', won: ({ built }) => built.arena >= 1 }, // (#73)
  lighthouse: { emblem: 'lighthouse', won: ({ built }) => built.lighthouse >= 1 }, // (#173)
  circus: { emblem: 'circus', won: ({ built }) => built.circus >= 1 }, // (#174)
  villa: { emblem: 'villa', won: ({ residences }) => residences.some((home) => home.villa && home.villa.until === undefined) } // (#175)
};
export const BADGE_IDS = Object.keys(BADGES);

// `kept` is id -> when it was won. Returns the new ones, and all of them.
export function takeBadges(kept, city, now = Date.now()) {
  const fresh = BADGE_IDS.filter((id) => kept[id] === undefined && BADGES[id].won(city));
  return { fresh, badges: fresh.length ? { ...kept, ...Object.fromEntries(fresh.map((id) => [id, now])) } : kept };
}

// Everything that can be ordered has a place on the page of buildings.
const PICTURES = {
  road: 'assets/pixel/road-15.png', housing: `assets/buildings/${houseArt({ level: 3, x: 0, y: 0 })}.png`,
  'district-north': 'assets/buildings/wall-tower.png', 'district-south': 'assets/buildings/wall-gate-y.png', 'city-wall': 'assets/buildings/wall-x.png',
  aqueduct: 'assets/buildings/aqueduct-x.png', fountain: 'assets/buildings/fountain-dry.png'
};
// `stands`: the city began with the only one it may have (#107).
export const codexBuildings = (city) => ORDER_KINDS.map((kind) => ({
  kind, count: everBuilt(city, kind),
  stands: Boolean(ORDER_SPECS[kind].single) && city.buildings.some((building) => building.kind === kind),
  picture: PICTURES[kind] ?? `assets/buildings/${artFor({ kind: kind === 'farm' ? 'wheat-farm' : kind })}.png`
}));
