// Draws the merchant ship and the goods on the quay (#42) from the rules
// in src/harbour.js. `placeArt(art, x, y)` and `cityIso(x, y)` belong to
// the scene in main.js; `isFree(x, y)` says a quay tile is not in use.
import { BERTH, QUAY } from './city-art.js';
import { quayPiles, shipLoaded, shipsAt } from './harbour.js';

const PILE_ART = { pottery: 'jars', oil: 'oil', wine: 'wine', wheat: 'sacks', marble: 'marble' };
const UPSTREAM = 38; // tiles from the berth to beyond the edge of the map

export function createHarbourView({ city, placeArt, cityIso, isFree }) {
  const berth = cityIso(BERTH.x, BERTH.y);
  const ships = []; // { art, sprite, left, top, depth } or null; the river port has two (#58)
  const piles = new Map(); // good -> { level, sprite }

  function showShip(state, index) {
    const { phase, at } = state;
    let ship = ships[index];
    if (phase === 'away') {
      ship?.sprite.destroy();
      ships[index] = null;
      return;
    }
    const art = `merchant-${phase === 'out' ? 'out' : 'in'}-${shipLoaded(city, state) ? 'full' : 'empty'}`;
    if (ship?.art !== art) {
      ship?.sprite.destroy();
      const sprite = placeArt(art, BERTH.x, BERTH.y);
      ship = { art, sprite, left: sprite.x, top: sprite.y, depth: sprite.depth };
      ships[index] = ship;
    }
    // It slows down into the berth and gathers way as it leaves.
    const away = { in: (1 - at) ** 2, docked: 0, out: at ** 2 }[phase] * UPSTREAM;
    const here = cityIso(BERTH.x - away, BERTH.y);
    const [dx, dy] = [Math.round(here.x - berth.x), Math.round(here.y - berth.y)];
    ship.sprite.setPosition(ship.left + dx, ship.top + dy).setDepth(ship.depth + dy);
    Object.assign(ship, { phase, x: here.x, y: here.y, speed: { in: 2 * (1 - at), docked: 0, out: 6 * at }[phase] });
  }

  function showPiles() {
    for (const [good, level] of Object.entries(quayPiles(city))) {
      if (piles.get(good)?.level === level) continue;
      piles.get(good)?.sprite?.destroy();
      const [x, y] = QUAY[good];
      const sprite = level && isFree(x, y) ? placeArt(`goods-${PILE_ART[good]}-${level}`, x, y) : null;
      piles.set(good, { level, sprite });
    }
  }

  return {
    // Returns the phase each ship is in.
    update() {
      showPiles();
      const now = shipsAt(city);
      now.forEach(showShip);
      return now.map(({ phase }) => phase);
    },
    // For the wake and the porters (#101): each ship on its way, as
    // { phase, x, y, speed }, or null, and whether one lies at the dock.
    underWay: () => ships.map((ship) => (ship && ship.phase !== 'docked' ? ship : null)),
    docked: () => ships.some((ship) => ship?.phase === 'docked'),
    // The ships' pictures, for finding what was tapped.
    shipSprites: () => ships.filter(Boolean).map(({ sprite }) => sprite)
  };
}
