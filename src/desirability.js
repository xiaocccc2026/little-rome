'use strict';

const DESIRABILITY_RADIUS = 10;

const BUILDING_DESIRABILITY = Object.freeze({
  // Zero desirability
  road: 0,
  wall: 0,
  clear_land: 0,
  repair_land: 0,
  house_small_insula: 0,
  house_medium_insula: 0,
  house_large_insula: 0,
  house_grand_insula: 0,
  doctor: 0,
  engineers_post: 0,
  fountain: 0,
  latrines: 0,
  low_bridge: 0,
  ship_bridge: 0,
  native_hut: 0,
  native_meeting: 0,
  native_crops: 0,
  native_hut_alt: 0,
  native_well: 0,
  native_hut_alt_2: 0,
  native_large_hut_alt: 0,
  native_large_hut_alt_2: 0,
  native_palisade: 0,
  palisade: 0,
  hedge_gate_dark: 0,
  hedge_gate_light: 0,
  palisade_gate: 0,
  looped_garden_gate: 0,
  panelled_garden_gate: 0,
  roadblock: 0,

  // Positive desirability
  plaza: 4,
  gardens: 3,
  small_statue: 3,
  medium_statue: 10,
  large_statue: 14,
  small_temple_ceres: 4,
  small_temple_neptune: 4,
  small_temple_mercury: 4,
  small_temple_mars: 4,
  small_temple_venus: 4,
  large_temple_ceres: 14,
  large_temple_neptune: 14,
  large_temple_mercury: 14,
  large_temple_mars: 14,
  large_temple_venus: 14,
  grand_temple_ceres: 20,
  grand_temple_neptune: 20,
  grand_temple_mercury: 20,
  grand_temple_mars: 20,
  grand_temple_venus: 20,
  bathhouse: 4,
  library: 4,
  academy: 4,
  actor_colony: 2,
  theater: 2,
  amphitheater: 4,
  forum: 3,
  governors_house: 12,
  governors_villa: 20,
  governors_palace: 28,
  senate: 8,
  oracle: 8,
  lighthouse: 6,
  nymphaeum: 12,
  pantheon: 20,
  small_pond: 10,
  large_pond: 14,
  pine_tree: 3,
  fir_tree: 3,
  oak_tree: 3,
  elm_tree: 3,
  fig_tree: 3,
  plum_tree: 3,
  palm_tree: 3,
  date_tree: 3,
  pine_path: 3,
  fir_path: 3,
  oak_path: 3,
  elm_path: 3,
  fig_path: 3,
  plum_path: 3,
  palm_path: 3,
  date_path: 3,
  pavilion_blue: 3,
  pavilion_red: 3,
  pavilion_orange: 3,
  pavilion_yellow: 3,
  pavilion_green: 3,
  goddess_statue: 3,
  senator_statue: 3,
  obelisk: 10,
  horse_statue: 14,
  dolphin_fountain: 10,
  hedge_dark: 3,
  hedge_light: 3,
  looped_garden_wall: 3,
  legion_statue: 10,
  decorative_column: 3,
  colonnade: 3,
  garden_path: 3,
  lararium: 4,
  shrub_ceres: 4,
  shrine_mars: 4,
  shrine_mercury: 4,
  shrine_neptune: 4,
  shrine_venus: 4,
  overgrown_gardens: 3,
  willow_tree: 3,
  native_decoration: 6,
  native_monument: 15,
  roofed_garden_wall: 3,
  panelled_garden_wall: 3,
  gladiator_statue: 3,

  // Negative desirability
  draggable_reservoir: -6,
  aqueduct: -2,
  house_small_tent: -3,
  house_large_tent: -3,
  house_small_shack: -2,
  house_large_shack: -2,
  house_small_hovel: -2,
  house_large_hovel: -2,
  house_small_casa: -1,
  house_large_casa: -1,
  hippodrome: -3,
  colosseum: -3,
  gladiator_school: -3,
  lion_house: -3,
  chariot_maker: -3,
  fort_legionaries: -20,
  fort_javelin: -20,
  fort_mounted: -20,
  fort_archers: -20,
  fort_auxilia_infantry: -20,
  doctor: 0,
  hospital: -2,
  school: -2,
  prefecture: -2,
  gatehouse: -4,
  tower: -8,
  market: -2,
  granary: -4,
  warehouse: -5,
  shipyard: -8,
  dock: -8,
  wharf: -8,
  mission_post: -3,
  engineers_post: 0,
  reservoir: -6,
  fountain: 0,
  well: -1,
  wheat_farm: -2,
  vegetable_farm: -2,
  fruit_farm: 2,
  olive_farm: 2,
  vines_farm: 2,
  pig_farm: -2,
  marble_quarry: -6,
  iron_mine: -6,
  timber_yard: -4,
  clay_pit: -3,
  wine_workshop: -1,
  oil_workshop: -4,
  weapons_workshop: -4,
  furniture_workshop: -4,
  pottery_workshop: -4,
  workcamp: -10,
  burning_ruin: -1,
  barracks: -6,
  military_academy: -3,
  architect_guild: -8,
  mess_hall: -8,
  tavern: -2,
  arena: -3,
  highway: -4,
  gold_mine: -6,
  stone_quarry: -6,
  sand_pit: -6,
  brickworks: -3,
  concrete_maker: -3,
  city_mint: -3,
  depot: -3,
  small_mausoleum: -8,
  large_mausoleum: -10,
  watchtower: -6,
  caravanserai: -10,
  highway_station: -2,
  armoury: -5,
  latrines: 0,
  native_watchtower: -10
});

function assertCity(city) {
  if (!city || !Array.isArray(city.grid) || city.grid.length === 0 ||
      !Array.isArray(city.grid[0]) || city.grid[0].length === 0 ||
      city.grid.some((row) => !Array.isArray(row) || row.length !== city.grid[0].length)) {
    throw new TypeError('A city with a rectangular grid is required');
  }
  // Check for empty rows (all grids must have at least one column)
  if (city.grid.some((row) => row.length === 0)) {
    throw new TypeError('A city with a rectangular grid is required');
  }
}

function assertBuilding(building, city, seenIds) {
  if (!building || typeof building !== 'object' || Array.isArray(building)) {
    throw new TypeError('Each building must be an object');
  }
  if (typeof building.id !== 'string' || building.id === '') {
    throw new TypeError('Each building must have a non-empty string id');
  }
  if (seenIds.has(building.id)) {
    throw new RangeError(`Duplicate building id: ${building.id}`);
  }
  seenIds.add(building.id);
  if (typeof building.type !== 'string' || building.type === '') {
    throw new TypeError('Each building must have a non-empty string type');
  }
  if (!(building.type in BUILDING_DESIRABILITY)) {
    throw new RangeError(`Unknown building type: ${building.type}`);
  }
  for (const coordinate of ['x', 'y']) {
    if (!Number.isInteger(building[coordinate]) || building[coordinate] < 0) {
      throw new RangeError(`Building ${coordinate} must be a non-negative integer`);
    }
  }
  if (building.y >= city.grid.length || building.x >= city.grid[0].length) {
    throw new RangeError(`Building ${building.id} is outside the city`);
  }
}

function calculateDesirabilityAtDistance(baseDesirability, distance) {
  if (baseDesirability === 0) return 0;
  if (distance === 0) return baseDesirability;
  if (distance > DESIRABILITY_RADIUS) return 0;
  // Linear falloff: full value at distance 0, 0 at radius
  return Math.round(baseDesirability * (1 - distance / DESIRABILITY_RADIUS));
}

function getDesirabilityTier(score) {
  if (score >= 80) return 'optimal';
  if (score >= 60) return 'desirable';
  if (score >= 40) return 'average';
  if (score >= 20) return 'poor';
  if (score >= 0) return 'unattractive';
  if (score >= -20) return 'undesirable';
  return 'abysmal';
}

function calculateDesirability(city, buildings) {
  assertCity(city);
  if (!Array.isArray(buildings)) {
    throw new TypeError('buildings must be an array');
  }

  const seenIds = new Set();
  for (const building of buildings) {
    assertBuilding(building, city, seenIds);
  }

  // Collect housing positions
  const homes = [];
  city.grid.forEach((row, y) => row.forEach((tile, x) => {
    if (tile && tile.housing) homes.push({ x, y });
  }));

  // Calculate desirability for each home
  const results = homes.map(({ x, y }) => {
    let totalDesirability = 0;
    for (const building of buildings) {
      const baseDesirability = BUILDING_DESIRABILITY[building.type];
      const distance = Math.abs(x - building.x) + Math.abs(y - building.y);
      totalDesirability += calculateDesirabilityAtDistance(baseDesirability, distance);
    }
    return {
      x,
      y,
      score: totalDesirability,
      tier: getDesirabilityTier(totalDesirability)
    };
  });

  return { desirability: results };
}

module.exports = {
  DESIRABILITY_RADIUS,
  BUILDING_DESIRABILITY,
  calculateDesirability,
  getDesirabilityTier
};