// Draws what the events (#44) put on the map: festival decorations,
// firewood, flames and smoke. The rules are in src/events.js; `scene`,
// `placeArt(art, x, y)` and `cityIso(x, y)` belong to main.js. `isFree(x, y)`
// says nothing was built on a tile by an older version.
import { EFFECT_ART, FESTIVAL_SITES, artFor, footprintCentre, houseArt } from './city-art.js';
import { festivalOn, hasFirewood, isBurning, isSmoking } from './events.js';
import { dateOf } from './season.js';

const FESTIVAL_ART = {
  ludi_romani: 'festival-ludi', saturnalia: 'festival-saturnalia', floralia: 'festival-floralia',
  vestalia: 'festival-vestalia', ceres: 'festival-ceres'
};
const FRAME_MS = 160;

// What stands on each festival site today: a picture's name or null.
export function siteArtToday(city) {
  const festival = festivalOn(city);
  const { yearDay } = dateOf(city.gameDay);
  // The pile shrinks through the winter.
  const pile = hasFirewood(city) ? `goods-firewood-${yearDay < 300 ? 3 : yearDay < 330 ? 2 : 1}` : null;
  return FESTIVAL_SITES.map((_, index) => {
    if (festival && (festival.size === 'big' || index === 0)) return FESTIVAL_ART[festival.id];
    return index === FESTIVAL_SITES.length - 1 ? pile : null;
  });
}

export function createEventsView({ scene, city, placeArt, cityIso, isFree }) {
  const sites = FESTIVAL_SITES.map(() => ({ art: null, sprite: null }));
  const fires = new Map(); // burnt house or building -> { flames, smoke }

  function showSites() {
    siteArtToday(city).forEach((art, index) => {
      const site = sites[index];
      if (site.art === art) return;
      site.sprite?.destroy();
      const [x, y] = FESTIVAL_SITES[index];
      Object.assign(site, { art, sprite: art && isFree(x, y) ? placeArt(art, x, y) : null });
    });
  }

  const effect = (key, x, y, depth) => {
    const { anchor } = EFFECT_ART[key];
    return scene.add.sprite(Math.round(x) - anchor[0], Math.round(y) - anchor[1], key, 0).setOrigin(0, 0).setDepth(depth);
  };
  function lightFire(item) {
    const home = item.residents !== undefined;
    const art = home ? houseArt(item) : artFor(item);
    const middle = footprintCentre(art, item.x, item.y);
    const { x, y } = cityIso(middle.x, middle.y);
    const spots = home ? [[-5, -8, 'fire-small'], [7, -5, 'fire-small']]
      : [[0, -14, 'fire-big'], [-20, -4, 'fire-small'], [20, -4, 'fire-small']];
    return {
      flames: spots.map(([dx, dy, key]) => effect(key, x + dx, y + dy, y + 1)),
      smoke: effect('smoke', x, y - (home ? 18 : 34), y + 1.1)
    };
  }
  const putOut = (item) => {
    const { flames, smoke } = fires.get(item);
    [...flames, smoke].forEach((sprite) => sprite.destroy());
    fires.delete(item);
  };

  function showFires(now) {
    const burnt = [...city.residences, ...city.buildings].filter((item) => isSmoking(city, item));
    for (const item of fires.keys()) if (!burnt.includes(item)) putOut(item);
    for (const item of burnt) {
      if (!fires.has(item)) fires.set(item, lightFire(item));
      const { flames, smoke } = fires.get(item);
      flames.forEach((sprite, index) => sprite.setVisible(isBurning(city, item))
        .setFrame((Math.floor(now / FRAME_MS) + index) % 4));
      smoke.setFrame(Math.floor(now / FRAME_MS / 2) % 4);
    }
  }

  return {
    update(now) {
      showSites();
      showFires(now);
    }
  };
}
