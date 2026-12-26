import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  STORY_REPAIR_COST, advanceStory, isStory, newStory, protagonistOf, storyShowsCounts
} from '../src/story.js';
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
  assert.equal(protagonistOf('repairing'), null);
  assert.equal(protagonistOf('walking'), null);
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
