import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { SECONDS_PER_DAY, createGameState, foodPerMonth, populationOf, settleCityMonth } from '../src/game-state.js';
import { advanceEvents, answerCard, arrivalRate, cardOf, growSteps } from '../src/events.js';
import { translations } from '../src/i18n.js';
import { CHOICES, POLICIES, POLICY_IDS, choosePolicy, startingPolicies } from '../src/policies.js';
import {
  COMMISSION_IDS, COMMISSIONS, ESTEEM, FIRST_LETTER, LETTER_DAYS, PAUSE, TASK_DAYS,
  answerLetter, progressOf, rewardOf, sendGoods, settleTask, startingSenate
} from '../src/senate.js';
import { playCity } from './play-city.mjs';

const goTo = (city, day) => {
  city.gameDay = day;
  city.elapsedGameSeconds = (day - 1) * SECONDS_PER_DAY;
  return advanceEvents(city);
};
const holding = (id, choice, city = createGameState()) => {
  choosePolicy(city, id, choice);
  settleCityMonth(city);
  return city;
};
// A city with a commission of this kind in hand.
const working = (id, facts, city = createGameState()) => {
  city.senate.letter = { id, amount: 1, reward: 50, until: 99, ...facts };
  answerLetter(city, true);
  return city;
};

test('with everything as usual the city is the one it always was', () => {
  const [city, plain] = [createGameState(), createGameState()];
  delete plain.policies;
  assert.deepEqual(foodPerMonth(city), foodPerMonth(plain));
  assert.equal(growSteps(city), growSteps(plain));
  assert.equal(arrivalRate(city), arrivalRate(plain));
  settleCityMonth(city);
  assert.deepEqual([city.taxRatePercent, city.population], [7, 60]);
});

test('a choice starts with the next month, never in the middle of one', () => {
  const [city, plain] = [createGameState(), createGameState()];
  choosePolicy(city, 'tax', 'high');
  assert.equal(settleCityMonth(city).taxRevenue, settleCityMonth(plain).taxRevenue);
  assert.equal(city.policies.now.tax, 'high');
  const people = city.population;
  assert.ok(settleCityMonth(city).taxRevenue > settleCityMonth(plain).taxRevenue * 1.25);
  assert.equal(city.population, people - Math.floor(people * POLICIES.tax.high.leave));
  assert.equal(city.population, populationOf(city));
  assert.throws(() => choosePolicy(city, 'tax', 'double'), RangeError);
});

test('each choice has the gain and the price it speaks of', () => {
  const usual = createGameState();
  settleCityMonth(usual);
  assert.equal(arrivalRate(holding('tax', 'low')), arrivalRate(usual) * 1.25);
  const [small, large] = [holding('rations', 'low'), holding('rations', 'high')];
  assert.ok(Math.abs(foodPerMonth(small).eaten / foodPerMonth(usual).eaten - 0.8) < 1e-9);
  assert.ok(Math.abs(foodPerMonth(large).eaten / foodPerMonth(usual).eaten - 1.3) < 1e-9);
  assert.deepEqual([growSteps(small), growSteps(usual), growSteps(large)], [0, 1, 2]);
  small.foodStock = 0;
  assert.equal(growSteps(small), 1, 'hunger still makes a home worse');
});

test('festival money changes what a festival costs and how long it lasts', () => {
  const held = CHOICES.map((choice) => {
    const city = holding('festivals', choice);
    city.opening = null; // an old city: the first festival card comes as always (#164)
    goTo(city, 20);
    const { cost } = cardOf(city).options[0];
    answerCard(city, 'big');
    return [cost, city.events.festival.until - city.events.festival.from];
  });
  assert.deepEqual(held.map(([, days]) => days), [3, 6, 12]);
  assert.ok(held[0][0] < held[1][0] && held[1][0] < held[2][0]);
});

test('nobody with a job in a public building is counted out of town', () => {
  const city = holding('tax', 'high');
  city.residences.forEach((home) => { home.workersRecruited = Math.max(0, home.residents - 1); });
  settleCityMonth(city);
  assert.ok(city.residences.every(({ residents, workersRecruited }) => residents >= workersRecruited));
});

test('a letter comes, waits, and goes again without a price', () => {
  const city = createGameState();
  assert.ok(!goTo(city, FIRST_LETTER - 1).some(({ type }) => type === 'senateLetter'));
  assert.ok(goTo(city, FIRST_LETTER).some(({ type }) => type === 'senateLetter'));
  const { letter } = city.senate;
  assert.equal(letter.until, FIRST_LETTER + LETTER_DAYS);
  assert.ok(COMMISSION_IDS.includes(letter.id) && letter.amount > 0 && letter.reward > 0);
  const money = city.denarii;
  goTo(city, letter.until);
  assert.deepEqual([city.senate.letter, city.denarii], [null, money]);
  goTo(city, letter.until + PAUSE);
  assert.ok(city.senate.letter);
  assert.notEqual(city.senate.letter.id, letter.id, 'they take turns');
  assert.ok(answerLetter(city, false));
  assert.deepEqual([city.senate.letter, city.senate.task, city.denarii], [null, null, money]);
  assert.equal(answerLetter(city, true), null);
});

test('grain and goods go off in parts, never the last food of the city', () => {
  const city = working('grain', { amount: 300, reward: 180 });
  city.foodStock = foodPerMonth(city).eaten * 2 + 120.5;
  assert.equal(progressOf(city).ready, 120);
  assert.equal(sendGoods(city), 120);
  assert.equal(sendGoods(city), 0);
  assert.equal(settleTask(city), null);
  city.foodStock += 500;
  assert.equal(sendGoods(city), 180);
  const money = city.denarii;
  assert.deepEqual(settleTask(city), { type: 'senateKept', count: 180 });
  assert.equal(city.denarii, money + 180);
  assert.equal(settleTask(city), null, 'paid once');
  const jars = working('goods', { good: 'pottery', amount: 20 });
  assert.equal(sendGoods(jars), 20);
  assert.equal(jars.stock.pottery, 10);
});

test('a building, a festival and new people are counted from the day it was accepted', () => {
  const building = createGameState();
  building.built.school = 2;
  working('building', { kind: 'school' }, building);
  assert.equal(settleTask(building), null);
  building.built.school += 1;
  assert.ok(settleTask(building));
  const festival = working('festival');
  festival.events.held = [{ day: 0, size: 'big' }, { day: 5, size: 'small' }];
  assert.equal(settleTask(festival), null);
  festival.events.held.push({ day: 6, size: 'big' });
  assert.ok(settleTask(festival));
  const people = working('people', { amount: 40 });
  people.population -= 10;
  assert.equal(progressOf(people).now, 0);
  people.population += 50;
  assert.ok(settleTask(people));
});

test('late costs nothing, and every third commission pays twice', () => {
  const city = working('building', { kind: 'school' });
  const money = city.denarii;
  assert.ok(goTo(city, 1 + TASK_DAYS).some(({ type }) => type === 'senateLate'));
  assert.deepEqual([city.senate.task, city.senate.kept, city.denarii], [null, 0, money]);
  city.senate.kept = ESTEEM - 1;
  assert.equal(rewardOf(city, { reward: 50 }), 100);
});

test('whoever takes every letter can do them, and the arch does not come too soon', () => {
  const asked = new Set();
  let arch = null;
  const { city } = playCity({ years: 5, onDay: (now, day) => {
    if (now.senate.letter) asked.add(answerLetter(now, true).id);
    if (now.senate.task) sendGoods(now);
    assert.ok(now.foodStock > 0);
    if (now.built.arch) arch ??= day;
  } });
  assert.deepEqual([...asked].sort(), [...COMMISSION_IDS].sort());
  assert.ok(city.senate.kept >= 6, `${city.senate.kept} kept`);
  assert.ok(arch / 30 >= 50 && arch / 30 <= 60, `arch after ${arch / 30} minutes`);
});

test('no single policy ruins a city that follows the advisor', () => {
  for (const [id, choice] of [['tax', 'high'], ['tax', 'low'], ['rations', 'low'], ['rations', 'high']]) {
    const city = createGameState();
    choosePolicy(city, id, choice);
    playCity({ city, years: 2, onDay: (now) => assert.ok(now.denarii >= 0 && now.foodStock > 0, `${id} ${choice}`) });
    assert.ok(city.population > 400, `${id} ${choice}: ${city.population}`);
  }
});

test('the city hall is in the save; an older save has everything as usual', () => {
  const city = working('goods', { good: 'oil', amount: 10 });
  choosePolicy(city, 'rations', 'high');
  const saved = serializeCity(city);
  assert.deepEqual(restoreCity(saved), city);
  const { policies, senate, ...old } = serializeCity(createGameState());
  assert.deepEqual([restoreCity(old).policies, restoreCity(old).senate], [startingPolicies(), startingSenate()]);
  for (const bad of [
    { policies: { now: {}, next: {} } }, { senate: { ...saved.senate, kept: -1 } }, { senate: { ...saved.senate, task: { id: 'moon' } } },
    { senate: { ...saved.senate, task: { ...saved.senate.task, good: 'marble' } } }
  ]) assert.throws(() => restoreCity({ ...saved, ...bad }), /city hall/);
});

test('every choice and commission has its words', () => {
  for (const [locale, words] of Object.entries(translations)) {
    for (const id of POLICY_IDS) for (const choice of CHOICES) assert.ok(words[`policy_${id}_${choice}`] && words[`policyText_${id}_${choice}`], `${locale} ${id}`);
    for (const id of Object.keys(COMMISSIONS)) assert.ok(words[`senateAsk_${id}`], `${locale} ${id}`);
  }
});
