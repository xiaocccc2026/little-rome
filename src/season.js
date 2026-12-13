'use strict';

/**
 * Season logic module for 《羅馬小城》.
 * Pure functions for season determination, festival calendar, and seasonal coefficients.
 * Does NOT handle rendering or game state - pure logic only.
 */

// Months are 1-12 (January = 1, December = 12)
const MONTHS_PER_SEASON = 3;
const SEASONS = Object.freeze(['spring', 'summer', 'autumn', 'winter']);
const DAYS_PER_MONTH = Object.freeze([31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
const DAYS_PER_YEAR = DAYS_PER_MONTH.reduce((total, days) => total + days, 0);

/**
 * Roman festival calendar with at least 4 festivals.
 * Each festival has: id, name, month (1-12), day, duration (days), effectTags.
 * Based on historical Roman festivals.
 */
const FESTIVALS = Object.freeze([
  Object.freeze({
    id: 'floralia',
    name: 'Floralia',
    month: 4,      // April
    day: 28,       // April 28 - May 3 (Julian calendar)
    duration: 6,
    effectTags: Object.freeze(['agriculture_bonus', 'joy_increase', 'foot_traffic_increase'])
  }),
  Object.freeze({
    id: 'ludi_romani',
    name: 'Ludi Romani',
    month: 9,      // September
    day: 4,        // September 4-19
    duration: 16,
    effectTags: Object.freeze(['foot_traffic_increase', 'joy_increase', 'commerce_bonus'])
  }),
  Object.freeze({
    id: 'vestalia',
    name: 'Vestalia',
    month: 6,      // June
    day: 9,        // June 9-15
    duration: 7,
    effectTags: Object.freeze(['religious_observance', 'foot_traffic_increase', 'temple_efficiency'])
  }),
  Object.freeze({
    id: 'saturnalia',
    name: 'Saturnalia',
    month: 12,     // December
    day: 17,       // December 17-23
    duration: 7,
    effectTags: Object.freeze(['joy_increase', 'foot_traffic_increase', 'commerce_bonus', 'work_reduction'])
  }),
  Object.freeze({
    id: 'cerealia',
    name: 'Cerealia',
    month: 4,      // April
    day: 12,       // April 12-19
    duration: 8,
    effectTags: Object.freeze(['agriculture_bonus', 'grain_production', 'foot_traffic_increase'])
  }),
  Object.freeze({
    id: 'consualia',
    name: 'Consualia',
    month: 8,      // August
    day: 21,       // August 21
    duration: 1,
    effectTags: Object.freeze(['horse_racing', 'joy_increase', 'foot_traffic_increase'])
  }),
  Object.freeze({
    id: 'vulcanalia',
    name: 'Vulcanalia',
    month: 8,      // August
    day: 23,       // August 23
    duration: 1,
    effectTags: Object.freeze(['fire_protection', 'craft_bonus'])
  })
]);

/**
 * Seasonal coefficients for agriculture, ambient sound, and foot traffic.
 * Each season has multipliers (base = 1.0).
 */
const SEASONAL_COEFFICIENTS = Object.freeze({
  spring: Object.freeze({
    agriculture: 1.2,      // Planting season, good growth
    ambientSound: 1.1,     // Birds, insects active
    footTraffic: 1.0,      // Normal activity
    construction: 1.1,     // Good building weather
    disease: 0.8           // Lower disease risk
  }),
  summer: Object.freeze({
    agriculture: 1.0,      // Growing season, steady
    ambientSound: 1.3,     // Peak insect/bird activity
    footTraffic: 1.1,      // More outdoor activity
    construction: 1.0,     // Hot but workable
    disease: 1.2           // Higher disease risk in heat
  }),
  autumn: Object.freeze({
    agriculture: 1.3,      // Harvest season, peak production
    ambientSound: 1.0,     // Moderate, migration sounds
    footTraffic: 1.2,      // Harvest festivals, market activity
    construction: 1.1,     // Good weather for building
    disease: 0.9           // Moderate disease risk
  }),
  winter: Object.freeze({
    agriculture: 0.3,      // Dormant, minimal production
    ambientSound: 0.6,     // Quiet, fewer birds/insects
    footTraffic: 0.8,      // Reduced outdoor activity
    construction: 0.7,     // Difficult weather
    disease: 1.1           // Seasonal illness
  })
});

/**
 * Validate month input (1-12).
 * @param {number} month - Month number (1 = January, 12 = December)
 * @throws {RangeError} If month is invalid
 */
function validateMonth(month) {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError(`Invalid month: ${month}. Month must be an integer between 1 and 12.`);
  }
}

function validateDay(month, day) {
  if (!Number.isInteger(day) || day < 1 || day > DAYS_PER_MONTH[month - 1]) {
    throw new RangeError(`Invalid day: ${day}. Day must be an integer between 1 and ${DAYS_PER_MONTH[month - 1]}.`);
  }
}

// Festival dates have no year argument, so February 29 is supported.
function getDayOfYear(month, day) {
  return DAYS_PER_MONTH.slice(0, month - 1).reduce((total, days) => total + days, day);
}

function isFestivalActiveOnDate(festival, month, day) {
  const start = getDayOfYear(festival.month, festival.day);
  const date = getDayOfYear(month, day);
  const offset = (date - start + DAYS_PER_YEAR) % DAYS_PER_YEAR;
  return offset < festival.duration;
}

function isFestivalInMonth(festival, month) {
  for (let day = 1; day <= DAYS_PER_MONTH[month - 1]; day++) {
    if (isFestivalActiveOnDate(festival, month, day)) return true;
  }
  return false;
}

/**
 * Determine season from month (1-12).
 * Spring: 3-5 (Mar-May), Summer: 6-8 (Jun-Aug)
 * Autumn: 9-11 (Sep-Nov), Winter: 12,1,2 (Dec-Feb)
 * @param {number} month - Month number (1-12)
 * @returns {string} Season name: 'spring', 'summer', 'autumn', or 'winter'
 * @throws {RangeError} If month is invalid
 */
function getSeasonFromMonth(month) {
  validateMonth(month);

  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter'; // 12, 1, 2
}

/**
 * Get the season index (0-3) from month.
 * @param {number} month - Month number (1-12)
 * @returns {number} Season index: 0=spring, 1=summer, 2=autumn, 3=winter
 * @throws {RangeError} If month is invalid
 */
function getSeasonIndexFromMonth(month) {
  const season = getSeasonFromMonth(month);
  return SEASONS.indexOf(season);
}

/**
 * Get all festivals that occur in a given month.
 * @param {number} month - Month number (1-12)
 * @returns {Array} Array of festival objects for that month
 * @throws {RangeError} If month is invalid
 */
function getFestivalsByMonth(month) {
  validateMonth(month);
  return FESTIVALS.filter(festival => isFestivalInMonth(festival, month));
}

/**
 * Get all festivals for a given season.
 * @param {string} season - Season name
 * @returns {Array} Array of festival objects for that season
 * @throws {RangeError} If season is invalid
 */
function getFestivalsBySeason(season) {
  if (!SEASONS.includes(season)) {
    throw new RangeError(`Invalid season: ${season}. Must be one of: ${SEASONS.join(', ')}`);
  }

  // Map season to months
  const seasonMonths = {
    spring: [3, 4, 5],
    summer: [6, 7, 8],
    autumn: [9, 10, 11],
    winter: [12, 1, 2]
  };

  const months = seasonMonths[season];
  return FESTIVALS.filter(festival => months.some(month => isFestivalInMonth(festival, month)));
}

/**
 * Check if a specific festival is active on a given month and day.
 * @param {string} festivalId - Festival ID
 * @param {number} month - Month number (1-12)
 * @param {number} day - Valid day for the given month (1-based)
 * @returns {boolean} True if festival is active
 * @throws {RangeError} If inputs are invalid
 */
function isFestivalActive(festivalId, month, day) {
  validateMonth(month);

  validateDay(month, day);

  const festival = FESTIVALS.find(f => f.id === festivalId);
  if (!festival) {
    throw new RangeError(`Unknown festival: ${festivalId}`);
  }

  return isFestivalActiveOnDate(festival, month, day);
}

/**
 * Get the active festival (if any) for a given month and day.
 * Returns the first matching festival (festivals don't overlap in this calendar).
 * @param {number} month - Month number (1-12)
 * @param {number} day - Valid day for the given month (1-based)
 * @returns {Object|null} Festival object or null if none active
 * @throws {RangeError} If inputs are invalid
 */
function getActiveFestival(month, day) {
  validateMonth(month);

  validateDay(month, day);

  return FESTIVALS.find(festival => {
    return isFestivalActiveOnDate(festival, month, day);
  }) || null;
}

/**
 * Get seasonal coefficients for a given season.
 * @param {string} season - Season name
 * @returns {Object} Coefficients object with agriculture, ambientSound, footTraffic, construction, disease
 * @throws {RangeError} If season is invalid
 */
function getSeasonalCoefficients(season) {
  if (!SEASONS.includes(season)) {
    throw new RangeError(`Invalid season: ${season}. Must be one of: ${SEASONS.join(', ')}`);
  }

  return SEASONAL_COEFFICIENTS[season];
}

/**
 * Get seasonal coefficients for a given month.
 * @param {number} month - Month number (1-12)
 * @returns {Object} Coefficients object for the month's season
 * @throws {RangeError} If month is invalid
 */
function getSeasonalCoefficientsByMonth(month) {
  const season = getSeasonFromMonth(month);
  return getSeasonalCoefficients(season);
}

/**
 * Get all seasons array.
 * @returns {string[]} Copy of seasons array
 */
function getAllSeasons() {
  return [...SEASONS];
}

/**
 * Get all festivals array.
 * @returns {Array} Copy of festivals array
 */
function getAllFestivals() {
  return FESTIVALS.map(f => ({ ...f }));
}

/**
 * Get the month range for a season.
 * @param {string} season - Season name
 * @returns {Object} Object with startMonth and endMonth (inclusive)
 * @throws {RangeError} If season is invalid
 */
function getSeasonMonthRange(season) {
  if (!SEASONS.includes(season)) {
    throw new RangeError(`Invalid season: ${season}. Must be one of: ${SEASONS.join(', ')}`);
  }

  const ranges = {
    spring: { startMonth: 3, endMonth: 5 },
    summer: { startMonth: 6, endMonth: 8 },
    autumn: { startMonth: 9, endMonth: 11 },
    winter: { startMonth: 12, endMonth: 2 }
  };

  return ranges[season];
}

/**
 * Get the next season.
 * @param {string} season - Current season
 * @returns {string} Next season
 * @throws {RangeError} If season is invalid
 */
function getNextSeason(season) {
  if (!SEASONS.includes(season)) {
    throw new RangeError(`Invalid season: ${season}. Must be one of: ${SEASONS.join(', ')}`);
  }

  const index = SEASONS.indexOf(season);
  return SEASONS[(index + 1) % SEASONS.length];
}

/**
 * Get the previous season.
 * @param {string} season - Current season
 * @returns {string} Previous season
 * @throws {RangeError} If season is invalid
 */
function getPreviousSeason(season) {
  if (!SEASONS.includes(season)) {
    throw new RangeError(`Invalid season: ${season}. Must be one of: ${SEASONS.join(', ')}`);
  }

  const index = SEASONS.indexOf(season);
  return SEASONS[(index - 1 + SEASONS.length) % SEASONS.length];
}

module.exports = {
  SEASONS,
  FESTIVALS,
  SEASONAL_COEFFICIENTS,
  MONTHS_PER_SEASON,
  validateMonth,
  getSeasonFromMonth,
  getSeasonIndexFromMonth,
  getFestivalsByMonth,
  getFestivalsBySeason,
  isFestivalActive,
  getActiveFestival,
  getSeasonalCoefficients,
  getSeasonalCoefficientsByMonth,
  getAllSeasons,
  getAllFestivals,
  getSeasonMonthRange,
  getNextSeason,
  getPreviousSeason
};