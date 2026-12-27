import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  STORY_REPAIR_COST, advanceStory, isStory, newStory, protagonistOf, storyBegun,
  storyShowsCounts, storyTown
} from '../src/story.js';
import { createGameState } from '../src/game-state.js';
import { STORY_TOWN } from '../src/scenarios.js';
import { parseSettings } from '../src/settings.js';

test('the first step plays in order, and only the protagonist answers', () => {
  let story = newStory();
  assert.equal(story.population, 1);
  // Pressing anything else changes nothing.
  assert.equal(advanceStory(story, 'talk'), story);
  assert.equal(advanceStory(story, 'repair'), story);
  for (const action of ['next', 'talk', 'yes', 'next', 'talk']) story = advanceStory(story, action);
  assert.equal(story.step, 'repair');
  const before = story.denarii;
  story = advanceStory(story, 'repair');
  assert.equal(story.denarii, before - STORY_REPAIR_COST);
  // The repair cannot be paid for twice.
  assert.equal(advanceStory(story, 'repair'), story);
  story = advanceStory(story, 'repaired');
  story = advanceStory(story, 'arrived');
  assert.equal(story.step, 'lit');
  assert.equal(story.population, 1);
  story = advanceStory(story, 'next');
  assert.equal(story.step, 'lamps');
  assert.equal(story.population, 3);
  story = advanceStory(story, 'next');
  story = advanceStory(story, 'next');
  assert.equal(story.step, 'done');
});

test('one protagonist at a time, and counts only in the second act', () => {
  assert.equal(protagonistOf('empty'), 'veteran');
  assert.equal(protagonistOf('gate'), 'grandmother');
  assert.equal(protagonistOf('house'), 'brokenHouse');
  // The reward scenes stay lit: the house while it is mended, the pair
  // while they walk home.
  assert.equal(protagonistOf('repairing'), 'brokenHouse');
  assert.equal(protagonistOf('walking'), 'grandmother');
  assert.equal(protagonistOf('veteran'), 'veteran');
  assert.equal(protagonistOf('twoLamps'), 'veteran');
  assert.equal(storyShowsCounts('veteran'), false);
  assert.equal(storyShowsCounts('gate'), true);
});

test('story progress is kept in settings, and nonsense is not', () => {
  const kept = { step: 'gate', denarii: 100, population: 1 };
  assert.equal(isStory(kept), true);
  assert.deepEqual(parseSettings(JSON.stringify({ story: kept })).story, kept);
  assert.equal(parseSettings(JSON.stringify({ story: { step: 'mars' } })).story, undefined);
  assert.equal(parseSettings(JSON.stringify({ story: null })).story, null);
});

test('the title offers the story, and the stage is in the page', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /<section id="story-screen" hidden><\/section>/);
  const title = readFileSync(new URL('../src/title-view.js', import.meta.url), 'utf8');
  assert.match(title, /openStory/);
  assert.match(title, /openFree/);
});

test('the story town is the real map emptied: one lamp, broken houses, a gate', () => {
  const city = storyTown(createGameState(), 'empty');
  assert.equal(city.population, 1);
  assert.ok(city.roads.length > 0 && city.walls.some((wall) => wall.kind === 'wall-gate-y'));
  const lit = city.residences.filter((home) => home.residents > 0);
  assert.deepEqual(lit.map(({ x, y }) => [x, y]), [STORY_TOWN.veteranHome]);
  const broken = city.residences.find((home) =>
    home.x === STORY_TOWN.brokenHome[0] && home.y === STORY_TOWN.brokenHome[1]);
  assert.equal(broken.fire, true);
  assert.ok(!city.buildings.some((building) => building.kind === 'theater'));
  // Coming back past the mending finds the second lamp already lit.
  const later = storyTown(createGameState(), 'lit');
  assert.equal(later.population, 3);
  assert.equal(later.residences.find((home) => home.x === broken.x && home.y === broken.y).fire, undefined);
});

test('a begun story says continue on the title', () => {
  assert.equal(storyBegun(null), false);
  assert.equal(storyBegun(newStory()), false);
  assert.equal(storyBegun({ step: 'gate', denarii: 100, population: 1 }), true);
  assert.equal(storyBegun({ step: 'done', denarii: 70, population: 3 }), false);
  const title = readFileSync(new URL('../src/title-view.js', import.meta.url), 'utf8');
  assert.match(title, /openStoryContinue/);
});

test('a resting mouse cannot wash out the opening or tile the people', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /#story-screen \.story-black:hover \{ background: #000; \}/);
  assert.match(page, /button\.story-person:hover[^{]*\{ background-color: transparent; \}/);
});
