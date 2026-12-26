// The numbers that set the pace of the whole game (#57), in one place.
// Change one, then run `node tools/playthrough.mjs` and compare the table
// with docs/design.md. Public buildings (school, bathhouse, library,
// prefecture) keep their price and staff in src/public.js, which follows
// docs/data-standards.md. The goals themselves are in src/guidance.js.

// What the player starts with.
export const START = Object.freeze({ denarii: 2450, food: 600, taxRatePercent: 7 });

// Prices in denarii.
export const COSTS = Object.freeze({
  road: 4, housing: 10, well: 5,
  farm: 40, 'vegetable-farm': 40,
  'clay-pit': 40, workshop: 40, 'olive-farm': 40, 'oil-press': 50, vineyard: 40, winery: 45,
  'district-north': 4000, 'district-south': 7000, 'city-wall': 3500,
  arch: 20500, statue: 0,
  arena: 500, // for each of its three stages (#73)
  lighthouse: 300, // the same way (#173)
  circus: 1200, // for each of its three stages (#174)
  fountain: 15, aqueduct: 8 // a tile
});
export const ARCH_MARBLE = 30; // three shiploads
// The lighthouse (#173): a big city's harbour work. The ship lies at
// the dock a day longer at each end once it stands (src/harbour.js).
export const LIGHTHOUSE = Object.freeze({ people: 1200, marble: 30, upkeep: 6 });
// The great circus (#174): the biggest work of all, east of the walls.
// Marble is paid with every stage, not all at once: 20 a stage is six
// shiploads in all (the arch takes 30, the lighthouse 30). At 2,000
// people the advisor's city holds some 19,000 denarii and gains about
// 800 a month (tools/playthrough.mjs), so 3,600 in three parts is a
// few months' saving, and the marble is the long part. A festival
// held with the circus standing brings its takings in, and word of
// the races brings newcomers a quarter faster while it is talked of.
export const CIRCUS = Object.freeze({
  people: 2000, marble: 20, upkeep: 10,
  festival: Object.freeze({ big: 240, small: 80 }), arrivals: 1.25, guests: 6
});
export const JOBS = 10; // people a farm or a workshop employs

// Work to build, in the unit the market site uses (100 = the market), and
// what one builder does in a second.
export const WORK = Object.freeze({
  road: 5, housing: 25, farm: 60, 'vegetable-farm': 60,
  school: 80, bathhouse: 80, library: 100, well: 15, prefecture: 40, 'small-temple': 70, clinic: 40, theater: 110,
  'clay-pit': 40, workshop: 60, 'olive-farm': 60, 'oil-press': 60, vineyard: 60, winery: 60, arch: 220, statue: 5,
  arena: 360, lighthouse: 180, circus: 540, fountain: 25, aqueduct: 6,
  'district-north': 160, 'district-south': 220, 'city-wall': 260
});
export const BUILDER_RATE = 0.4;

// Rations a month.
export const FOOD = Object.freeze({ farm: 160, vegetableFarm: 80, person: 0.5 });

// Days between two households of newcomers. The north has a gate of its
// own. When more than `crowded` of the people have no work, half as many come.
// `grateful` is how much faster they come after a tax was given back (#74).
// When the city eats more than it grows and buys (#179, food-supply.js),
// newcomers slow in proportion to the shortfall, never below
// `leastWhenHungry` of the usual pace.
export const ARRIVALS = Object.freeze({ usual: 4, north: 3, festival: 2, crowded: 0.15, grateful: 1.25, leastWhenHungry: 0.25 });

export const GROW_DAYS = 6; // between two steps of a house
export const GROW_SHARE = 14; // homes ready to grow for each that grows in one step (#105)
export const HOUSE_CAPACITY = Object.freeze([28, 28, 28, 28, 28, 36, 44, 52]); // by level

// The merchant ship, once a month: price for one, most it takes or brings.
export const SHIP = Object.freeze({
  pottery: { price: 2, quota: 30 }, oil: { price: 3, quota: 15 }, wine: { price: 4, quota: 15 },
  wheat: { price: 4, quota: 40 }, marble: { price: 15, quota: 10 }
});
export const RATIONS_PER_SACK = 10;

// The neighbours (#106): what opening the way costs, what they deal in, the
// price and the most their carts take or bring in a month. Dearer to buy from
// than the ship, better to sell to. The grain town feeds 1,200 people.
export const ROUTES = Object.freeze({
  grain: { good: 'wheat', cost: 1500, price: 6, quota: 60 },
  hills: { good: 'pottery', cost: 800, price: 3, quota: 20 },
  quarry: { good: 'marble', cost: 2500, price: 20, quota: 5 }
});
// A better road, paid once: twice the opening price for half as many carts again.
export const PAVED = Object.freeze({ cost: 2, carts: 1.5 });

// When the advisor speaks of a new district: free tiles left inside the
// walls, money that stays after paying, and people out of work with no
// plot left to give them any.
export const EXPAND = Object.freeze({ room: 60, left: 300, unemployed: 0.12 });
