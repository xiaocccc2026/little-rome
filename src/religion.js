'use strict';

const { GODS, PUBLIC_BUILDINGS } = require('./public');

const TEMPLE_COVERAGE_RANGE = PUBLIC_BUILDINGS.temple.coverageRange;

function assertCity(city) {
  if (!city || !Array.isArray(city.grid) || city.grid.length === 0 ||
      !Array.isArray(city.grid[0]) || city.grid[0].length === 0 ||
      city.grid.some((row) => !Array.isArray(row) || row.length !== city.grid[0].length)) {
    throw new TypeError('A city with a rectangular grid is required');
  }
}

function assertTemple(temple, city, seenIds) {
  if (!temple || typeof temple !== 'object' || Array.isArray(temple)) {
    throw new TypeError('Each temple must be an object');
  }
  if (typeof temple.id !== 'string' || temple.id === '') {
    throw new TypeError('Each temple must have a non-empty string id');
  }
  if (seenIds.has(temple.id)) {
    throw new RangeError(`Duplicate temple id: ${temple.id}`);
  }
  seenIds.add(temple.id);
  if (!GODS.includes(temple.god)) {
    throw new RangeError(`Temple god must be one of: ${GODS.join(', ')}`);
  }
  for (const coordinate of ['x', 'y']) {
    if (!Number.isInteger(temple[coordinate]) || temple[coordinate] < 0) {
      throw new RangeError(`Temple ${coordinate} must be a non-negative integer`);
    }
  }
  if (temple.y >= city.grid.length || temple.x >= city.grid[0].length) {
    throw new RangeError(`Temple ${temple.id} is outside the city`);
  }
  if (temple.coverageRange !== undefined &&
      (typeof temple.coverageRange !== 'number' ||
       !Number.isFinite(temple.coverageRange) || temple.coverageRange < 0)) {
    throw new RangeError(`Temple ${temple.id} coverageRange must be a non-negative finite number`);
  }
}

function getWrathRisk(templeCount, coveredHomes, totalHomes) {
  if (templeCount === 0) return 'high';
  return coveredHomes === totalHomes ? 'low' : 'medium';
}

function calculateReligion(city, temples) {
  assertCity(city);
  if (!Array.isArray(temples)) {
    throw new TypeError('temples must be an array');
  }

  const seenIds = new Set();
  for (const temple of temples) {
    assertTemple(temple, city, seenIds);
  }

  const homes = [];
  city.grid.forEach((row, y) => row.forEach((tile, x) => {
    if (tile && tile.housing) homes.push({ x, y });
  }));

  const coverageByGod = {};
  const wrathRiskByGod = {};
  const unworshippedGods = [];

  for (const god of GODS) {
    const godTemples = temples.filter((temple) => temple.god === god);
    const coveredHomes = homes.filter(({ x, y }) => godTemples.some((temple) => {
      const range = temple.coverageRange ?? TEMPLE_COVERAGE_RANGE;
      return Math.abs(x - temple.x) + Math.abs(y - temple.y) <= range;
    })).length;
    const totalHomes = homes.length;

    if (godTemples.length === 0) unworshippedGods.push(god);
    coverageByGod[god] = {
      coveredHomes,
      totalHomes,
      coverageRate: totalHomes === 0 ? 1 : coveredHomes / totalHomes
    };
    wrathRiskByGod[god] = getWrathRisk(godTemples.length, coveredHomes, totalHomes);
  }

  return { coverageByGod, unworshippedGods, wrathRiskByGod };
}

module.exports = {
  TEMPLE_COVERAGE_RANGE,
  calculateReligion
};
