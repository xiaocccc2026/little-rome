import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  STORY_REPAIR_COST, STORY_STEPS, STORY_WELL_COST, advanceStory, isStory, newStory,
  normalizeStory, protagonistOf, storyBegun, storyShowsCounts, storyShowsFood,
  storyTimeOfDay, storyTown
} from '../src/story.js';
import { restoreCity, saveSnapshot, serializeCity } from '../src/city-save.js';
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
  assert.equal(story.step, 'twoLamps');
  story = advanceStory(story, 'next');
  assert.equal(story.step, 'morning'); // the third act follows (#202)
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
  assert.equal(storyBegun({ step: 'done', denarii: 70, population: 3 }), true); // third act still ahead
  assert.equal(storyBegun({ step: 'done', denarii: 70, population: 7, choice: 'baker' }), true); // kept family still there
  const title = readFileSync(new URL('../src/title-view.js', import.meta.url), 'utf8');
  assert.match(title, /openStoryContinue/);
});

test('a resting mouse cannot wash out the opening or tile the people', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /#story-screen \.story-black:hover \{ background: #000; \}/);
  assert.match(page, /button\.story-person:hover[^{]*\{ background-color: transparent; \}/);
});


const playTo = (actions, story = newStory()) =>
  actions.reduce((at, action) => advanceStory(at, action), story);
const TO_FAMILIES = ['next', 'talk', 'yes', 'next', 'talk', 'repair', 'repaired',
  'arrived', 'next', 'next', 'next', 'next', 'talk', 'dig', 'dug', 'fetched', 'next'];

test('the third act plays in order: morning, a well, then one family', () => {
  let story = playTo(TO_FAMILIES.slice(0, 11));
  assert.equal(story.step, 'morning');
  assert.equal(story.denarii, 90); // 120 - 30 for the roof
  assert.equal(story.foodMonths, 3);
  // Only the protagonist answers, all the way through.
  assert.equal(advanceStory(story, 'dig'), story);
  assert.equal(advanceStory(story, 'keepBaker'), story);
  story = playTo(TO_FAMILIES.slice(11, 14), story);
  assert.equal(story.step, 'digging');
  assert.equal(story.denarii, 90 - STORY_WELL_COST);
  // The well cannot be paid for twice.
  assert.equal(advanceStory(story, 'dig'), story);
  story = playTo(TO_FAMILIES.slice(14), story);
  assert.equal(story.step, 'families');
  assert.equal(story.denarii, 70);
  assert.equal(story.population, 3);
  assert.equal(story.choice, null);
});

test('keeping a family is remembered and cannot be changed', () => {
  const atGate = playTo(TO_FAMILIES);
  const baker = advanceStory(atGate, 'keepBaker');
  assert.equal(baker.step, 'chosen');
  assert.equal(baker.choice, 'baker');
  assert.equal(baker.population, 7);
  assert.equal(baker.foodMonths, 4); // grain lasts a month longer
  assert.equal(advanceStory(baker, 'keepMason'), baker);
  const mason = advanceStory(atGate, 'keepMason');
  assert.equal(mason.choice, 'mason');
  assert.equal(mason.population, 6);
  assert.equal(mason.foodMonths, 2); // winter means buying from the ship
  assert.equal(advanceStory(mason, 'keepBaker'), mason);
  for (const kept of [baker, mason]) {
    // The lamps come on and are seen before the veteran speaks, then
    // the camera rests on the scarf before the ending (#202 check).
    const lit = playTo(['settled'], kept);
    assert.equal(lit.step, 'lampsLit');
    assert.equal(protagonistOf('lampsLit'), 'lamps');
    assert.equal(protagonistOf('threeLamps'), 'lamps');
    const end = playTo(['next', 'next', 'next'], lit);
    assert.equal(end.step, 'done');
    assert.equal(end.choice, kept.choice);
    assert.equal(advanceStory(end, 'keepBaker'), end);
    // Kept in settings, choice and all, so reopening finds them there.
    assert.deepEqual(parseSettings(JSON.stringify({ story: end })).story, end);
  }
});

test('grain and daylight only in the third act', () => {
  assert.equal(storyShowsFood('twoLamps'), false);
  assert.equal(storyShowsFood('morning'), true);
  assert.equal(storyShowsFood('done'), true);
  assert.equal(storyTimeOfDay('empty'), 'evening');
  assert.equal(storyTimeOfDay('twoLamps'), 'evening');
  for (const step of ['morning', 'wellPlot', 'well', 'digging', 'fetching', 'gateNews', 'families', 'chosen']) {
    assert.equal(storyTimeOfDay(step), 'morning', step);
  }
  assert.equal(storyTimeOfDay('threeLamps'), 'evening');
  assert.equal(protagonistOf('morning'), 'grandmother');
  assert.equal(protagonistOf('wellPlot'), 'wellPlot');
  assert.equal(protagonistOf('families'), 'families');
  assert.equal(protagonistOf('scarf'), 'scarf');
  assert.ok(STORY_STEPS.indexOf('morning') > STORY_STEPS.indexOf('twoLamps'));
});

test('a v0.3.9 story carries on into the third act', () => {
  // Played to the second lamp, or finished it: 70 denarii, three people.
  for (const step of ['twoLamps', 'done']) {
    const old = { step, denarii: 70, population: 3 };
    assert.equal(isStory(old), true);
    assert.equal(storyBegun(old), true); // the title offers to continue
    const carried = normalizeStory(old);
    assert.equal(carried.denarii, 90); // topped up by the well's 20
    assert.equal(carried.population, 3);
    if (step === 'done') assert.equal(carried.step, 'morning');
    // Digging the well leaves the same 70 a new player has.
    const dug = playTo(step === 'done'
      ? ['next', 'talk', 'dig'] : ['next', 'next', 'talk', 'dig'], carried);
    assert.equal(dug.step, 'digging');
    assert.equal(dug.denarii, 70);
    // Normalizing twice changes nothing more.
    assert.deepEqual(normalizeStory(carried), carried);
  }
  // Earlier still: 100 before the roof becomes the new 120.
  assert.equal(normalizeStory({ step: 'gate', denarii: 100, population: 1 }).denarii, 120);
  // A new story is never topped up, even holding 70 after the well.
  const fresh = playTo(TO_FAMILIES);
  assert.equal(fresh.denarii, 70);
  assert.deepEqual(normalizeStory(fresh), fresh);
  // A finished third act stays finished, and reopening continues it.
  const end = playTo([...TO_FAMILIES, 'keepMason', 'settled', 'next', 'next', 'next']);
  assert.equal(storyBegun(end), true);
  assert.deepEqual(normalizeStory(end), end);
  // Nonsense choices are not a story.
  assert.equal(isStory({ step: 'done', denarii: 70, population: 6, choice: 'poet' }), false);
  assert.equal(parseSettings(JSON.stringify({
    story: { step: 'done', denarii: 70, population: 6, choice: 'poet' }
  })).story, undefined);
});

test('coming back rebuilds the well, the third lamp, and the difference', () => {
  const homeAt = (city, [x, y]) => city.residences.find((home) => home.x === x && home.y === y);
  // Roof mended but nobody in yet: the window stays dark until 'lit'.
  const walking = storyTown(createGameState(), 'walking');
  assert.equal(homeAt(walking, STORY_TOWN.brokenHome).fire, undefined);
  assert.equal(homeAt(walking, STORY_TOWN.brokenHome).residents, 0);
  assert.equal(walking.population, 1);
  const lit = storyTown(createGameState(), 'lit');
  assert.equal(homeAt(lit, STORY_TOWN.brokenHome).residents, 2);
  // No well before it is dug; the well stands from 'fetching' on.
  assert.ok(!storyTown(createGameState(), 'digging').buildings.some((b) => b.kind === 'well'));
  const fetched = storyTown(createGameState(), 'fetching');
  assert.deepEqual(
    fetched.buildings.filter((b) => b.kind === 'well').map(({ x, y }) => [x, y]),
    [STORY_TOWN.wellPlot]);
  // While they walk in, the third house is still broken and empty.
  const chosen = storyTown(createGameState(), 'chosen', 'baker');
  assert.equal(homeAt(chosen, STORY_TOWN.thirdHome).fire, true);
  assert.equal(homeAt(chosen, STORY_TOWN.thirdHome).residents, 0);
  // Settled: the third lamp is lit, four bakers or three masons.
  const baker = storyTown(createGameState(), 'done', 'baker');
  assert.equal(homeAt(baker, STORY_TOWN.thirdHome).fire, undefined);
  assert.equal(homeAt(baker, STORY_TOWN.thirdHome).residents, 4);
  assert.equal(baker.population, 7);
  assert.ok(baker.buildings.some((b) => b.kind === 'well'));
  // The baker leaves the neighbour roof broken; the mason mends it.
  assert.equal(homeAt(baker, STORY_TOWN.masonMended).fire, true);
  const mason = storyTown(createGameState(), 'done', 'mason');
  assert.equal(homeAt(mason, STORY_TOWN.thirdHome).residents, 3);
  assert.equal(mason.population, 6);
  assert.equal(homeAt(mason, STORY_TOWN.masonMended).fire, undefined);
  assert.equal(homeAt(mason, STORY_TOWN.masonMended).residents, 0);
});

test('while the story is open, a save writes the player city put aside', () => {
  const player = createGameState();
  player.denarii = 2450;
  const aside = { state: serializeCity(player), population: player.population };
  // The town on screen is the story's, broken houses and all: saving it
  // would write a city restoreCity refuses.
  const town = storyTown(createGameState(), 'empty');
  assert.throws(() => restoreCity(serializeCity(town)), /invalid: fire/);
  const saved = saveSnapshot(town, aside);
  assert.equal(saved.state, aside.state);
  assert.deepEqual(saved.summary, { population: player.population, budget: 2450 });
  assert.equal(restoreCity(saved.state).denarii, 2450);
  // With no story open, the live city is saved as before.
  const live = saveSnapshot(player, null);
  assert.equal(live.state.denarii, 2450);
  assert.equal(live.summary.population, player.population);
  assert.equal(restoreCity(live.state).population, player.population);
});
