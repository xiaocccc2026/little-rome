// What happens to the city and its people by itself, day by day (#114).
// Each story keeps its own part of `city.stories` and its own dice; this is
// the one place the rest of the game talks to. Pure.
import { familyDay, isFamilies, startingFamilies } from './families.js';

export const startingStories = () => ({ families: startingFamilies() });

// Works through one day, after everything in src/events.js. Returns news.
export const storyDay = (city) => [...familyDay(city)];

export const isStories = (stories) => Boolean(stories) && isFamilies(stories.families);
