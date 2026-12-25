// What happens to the city and its people by itself, day by day (#114, #115).
// Each story keeps its own part of `city.stories` and its own dice; this is
// the one place the rest of the game talks to. Pure.
import { familyDay, isFamilies, startingFamilies, takeFamilyReport } from './families.js';
import { harvestAhead, harvestDay, isHarvest, startingHarvest } from './harvests.js';
import { isRiver, raidAhead, raidDay, startingRiver } from './river-raids.js';

export const startingStories = () => ({ families: startingFamilies(), harvest: startingHarvest(), river: startingRiver() });

// Works through one day, after everything in src/events.js. Returns news.
export const storyDay = (city) => [...raidDay(city), ...harvestDay(city), ...familyDay(city)];

// What the player should see coming: [{ key, days }], the nearest first.
export function warningsOf(city) {
  const harvest = harvestAhead(city);
  const raid = raidAhead(city);
  return [
    ...(raid === null || city.events.card?.type === 'raid' ? [] : [{ key: 'ahead_raid', days: raid }]),
    ...(harvest ? [{ key: harvest.days ? `ahead_${harvest.kind}` : `now_${harvest.kind}`, days: harvest.days }] : [])
  ].sort((a, b) => a.days - b.days);
}

// No rain from the first signs of a drought until it is over.
export const isDry = (city) => harvestAhead(city)?.kind === 'dry';

// Puts our news on the page of the month. `facts` are its three lines; the
// first may give way to a family, the second to the harvest or the river,
// unless something that cannot wait is there already.
const CAN_WAIT = ['built', 'homes', 'improved', 'roads', 'goals', 'nothingBuilt'];
export function tellPaper(city, facts) {
  const { harvest, river } = city.stories;
  const source = [river, harvest].find(({ report }) => report);
  if (source && CAN_WAIT.includes(facts[1][0])) {
    const { key, ...rest } = source.report;
    source.report = null;
    facts[1] = [key, rest];
  }
  if (facts[0][0] !== 'left') {
    const { key, ...who } = takeFamilyReport(city) ?? {};
    if (key) facts[0] = [key, who];
  }
}

export const isStories = (stories) => Boolean(stories) && isFamilies(stories.families) && isHarvest(stories.harvest) && isRiver(stories.river);
