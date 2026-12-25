// How hard the new city shall be (#126), and what the last one leaves it.
// Both are chosen on the start sheet and never change afterwards. Pure rules.
import { ARRIVALS } from './balance.js';
import { createGameState } from './game-state.js';
import { DIFFICULTIES } from './scenarios.js';

// After an ending the mayor leaves one of these to the next city, once.
export const GIFTS = Object.freeze({
  coins: (city) => { city.denarii += 500; },
  grain: (city) => { city.foodStock += 500; },
  fame: (city) => { city.petitions.welcomeUntil = 120; } // newcomers as fast as after a tax given back
});
export const GIFT_IDS = Object.keys(GIFTS);
export const FAME = ARRIVALS.grateful;

// A new city from what the start sheet answered.
export function beginCity({ scenario = 'road', difficulty = 'usual', gift = null } = {}) {
  const level = DIFFICULTIES[difficulty];
  if (!level) throw new RangeError(`Unknown difficulty: ${difficulty}`);
  const city = createGameState(scenario);
  city.difficulty = difficulty;
  city.denarii = Math.round(city.denarii * level.start / 10) * 10;
  city.foodStock = Math.round(city.foodStock * level.start / 10) * 10;
  if (gift) GIFTS[gift](city);
  return city;
}
