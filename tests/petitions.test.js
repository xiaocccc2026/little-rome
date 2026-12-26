import test from 'node:test';
import assert from 'node:assert/strict';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { startChronicle, writeIssue } from '../src/chronicle.js';
import { advanceEvents, answerCard, arrivalRate, cardOf } from '../src/events.js';
import { createGameState, populationOf } from '../src/game-state.js';
import { orderChoices, placeOrder, planOrder, completeProject } from '../src/orders.js';
import { APART, EXTRA_FESTIVAL_DAYS, LOAN, NEWCOMERS, PETITIONS, PETITION_DAYS, PETITION_IDS, PROMISE_DAYS, promiseOf, startingPetitions } from '../src/petitions.js';
import { homesReached } from '../src/services.js';
import { citizenOf, citizens } from '../src/townspeople.js';
import { translations } from '../src/i18n.js';
import { playCity } from './play-city.mjs';

const goTo = (city, day) => {
  city.gameDay = day;
  return advanceEvents(city);
};
const reopened = (city) => restoreCity(JSON.parse(JSON.stringify(serializeCity(city))));
const withSeed = (seed) => {
  const city = createGameState();
  city.events.seed = seed;
  return city;
};
// A city on day 500 where this wish is on the card, the way it would come.
function asked(id, change = () => {}) {
  const city = createGameState();
  city.opening = null; // a city on day 500 is no new opening (#164)
  Object.assign(city, { denarii: 2000, foodStock: 2000, lastSettlement: { taxRevenue: 60, netIncome: 10 } });
  Object.assign(city.events, { day: 500 });
  city.gameDay = 500;
  city.buildings.find(({ kind }) => kind === 'market').complete = true;
  change(city);
  for (const { index } of citizens()) {
    const { home } = citizenOf(city, index);
    const facts = PETITIONS[id].find(city, { person: index, home });
    if (!facts) continue;
    city.events.card = { type: 'petition', id, person: index, x: home.x, y: home.y, until: 500 + PETITION_DAYS, ...facts };
    return city;
  }
  throw new Error(`nobody can ask for ${id}`);
}
const finish = (city, plan) => {
  const project = placeOrder(city, plan);
  completeProject(city, city.projects.includes(project) ? project : city.projects.at(-1));
  city.buildings.forEach((building) => { if (building.workersRequired) building.workersAssigned = building.workersRequired; });
};

test('five years with fixed dice: one a season at most, none in the first half year, 30 days from everything, always possible', () => {
  const kinds = new Set();
  let petitions = 0;
  for (let seed = 1; seed <= 2; seed += 1) {
    const cards = [];
    let last = null;
    playCity({
      city: withSeed(seed), years: 5,
      answer(card, city) {
        if (last === card.until) return null;
        last = card.until;
        cards.push({ day: city.gameDay, type: card.type });
        if (card.type !== 'petition') return null;
        petitions += 1;
        kinds.add(card.id);
        // The wish is true, the one who asks is who a tap on them shows, and it can be paid.
        const { home } = citizenOf(city, card.person);
        assert.deepEqual([home.x, home.y], [card.x, card.y]);
        assert.ok(PETITIONS[card.id].find(city, { person: card.person, home }), `${card.id} on day ${city.gameDay}`);
        assert.ok(card.options.every(({ affordable }) => affordable));
        return null;
      }
    });
    // The bandits (#115) come between the feast of Vesta and the fires: one card after the other.
    const apart = (a, b) => ([a.type, b.type].includes('raid') ? PETITION_DAYS : APART);
    cards.slice(1).forEach(({ day, type }, index) => assert.ok(day - cards[index].day >= apart(cards[index], { type }), `seed ${seed}: ${JSON.stringify([cards[index], cards[index + 1]])}`));
    const asks = cards.filter(({ type }) => type === 'petition').map(({ day }) => day);
    assert.ok(asks.every((day) => day > 180));
    assert.equal(new Set(asks.map((day) => Math.floor((day - 1) / 90))).size, asks.length);
  }
  assert.ok(petitions / 2 >= 5, `${petitions / 2} in five years`);
  assert.ok(kinds.size >= 6, [...kinds].join());
});

test('ignoring everybody: money, people and work are the same as in a city where nobody asks', () => {
  for (const seed of [1, 2, 3]) {
    const run = (quiet) => {
      const days = [];
      playCity({
        city: withSeed(seed), years: 3,
        onDay(city, day) {
          if (quiet) Object.assign(city.petitions, startingPetitions(), { next: { day: Infinity, last: Infinity } });
          city.stories.families.next = Infinity; // who asks may put off a birth (#114)
          if (day % 10 === 0) days.push([city.denarii, city.population, city.events.fires.length, city.buildings.length]);
        }
      });
      return days;
    };
    assert.deepEqual(run(false), run(true));
  }
});

test('no answer, a no and a yes that is not kept cost nothing; the paper says so once', () => {
  for (const id of PETITION_IDS) {
    for (const answer of ['no', null]) {
      const city = asked(id);
      const { denarii, population } = city;
      if (answer) assert.equal(answerCard(city, answer).cost, 0);
      goTo(city, 500 + PETITION_DAYS);
      assert.equal(cardOf(city), null);
      assert.deepEqual([city.denarii, city.population, promiseOf(city)], [denarii, population, null]);
      assert.equal(city.petitions.report.key, 'petitionNo');
    }
  }
  const city = asked('well');
  startChronicle(city, 1);
  const { denarii } = city;
  answerCard(city, 'yes');
  assert.equal(promiseOf(city).days, PROMISE_DAYS);
  const news = goTo(city, 500 + PROMISE_DAYS);
  assert.equal(news.filter(({ type }) => type === 'petitionLate').length, 1);
  assert.equal(city.denarii, denarii);
  const told = () => writeIssue(city).lines.filter(({ key }) => key === 'petitionLate').length;
  assert.deepEqual([told(), told()], [1, 0]);
});

test('a promise kept is thanked once, also when the city is saved and opened in between', () => {
  for (const [id, kind] of [['well', 'well'], ['school', 'school'], ['market', 'road'], ['path', 'road']]) {
    let city = asked(id);
    const { x, y } = city.events.card;
    city = reopened(city);
    assert.equal(cardOf(city).id, id);
    answerCard(city, 'yes');
    city = reopened(city);
    goTo(city, 510);
    assert.equal(promiseOf(city).days, PROMISE_DAYS - 10);
    const spot = id === 'market' ? city.buildings.find((item) => item.kind === 'market') : { x, y };
    const plan = orderChoices(city, kind).find(({ tiles }) => (kind === 'road'
      ? tiles.filter(([a, b]) => Math.abs(a - spot.x) + Math.abs(b - spot.y) <= 6).length >= 2 : homesReached([{ x, y }], kind, tiles).length));
    finish(city, plan);
    const { denarii } = city;
    const news = goTo(city, 511);
    assert.deepEqual(news.map(({ type }) => type), ['petitionThanks'], id);
    assert.equal(city.denarii, denarii + PETITIONS[id].thanks);
    assert.equal(city.petitions.report.key, 'petitionKept');
    city = reopened(city);
    goTo(city, 590);
    assert.equal(city.denarii, denarii + PETITIONS[id].thanks);
  }
});

test('what is done at once: the tax, the newcomers and the loan, which comes back once', () => {
  const taxed = asked('tax');
  const usual = arrivalRate(taxed);
  answerCard(taxed, 'yes');
  assert.equal(taxed.denarii, 2000 - 30);
  assert.equal(arrivalRate(taxed), usual * 1.25);
  taxed.gameDay = 530;
  assert.equal(arrivalRate(taxed), arrivalRate(Object.assign(taxed, { petitions: startingPetitions() })));

  const grown = asked('newcomers', (city) => { city.residences.forEach((home) => { if (home.residents) home.residents = 14; }); city.population = populationOf(city); });
  const { population } = grown;
  answerCard(grown, 'yes');
  assert.equal(grown.population, population + NEWCOMERS);
  assert.equal(populationOf(grown), grown.population);
  assert.ok(grown.residences.every(({ residents, capacity }) => residents <= capacity));

  let lender = asked('loan');
  answerCard(lender, 'yes');
  assert.equal(lender.denarii, 2000 - LOAN.lent);
  lender = reopened(lender);
  goTo(lender, 500 + LOAN.days - 1);
  assert.equal(lender.denarii, 2000 - LOAN.lent);
  goTo(lender, 500 + LOAN.days);
  lender = reopened(lender);
  goTo(lender, 700);
  assert.equal(lender.denarii, 2000 - LOAN.lent + LOAN.back);
});

test('a longer festival: three more days if it is held, nothing if it is not', () => {
  for (const [size, extra] of [['small', EXTRA_FESTIVAL_DAYS], ['none', 0]]) {
    const city = asked('festival');
    answerCard(city, 'yes');
    while (cardOf(city)?.type !== 'festival') goTo(city, city.gameDay + 1);
    const { until } = cardOf(city);
    answerCard(city, size);
    const planned = city.events.festival?.until;
    goTo(city, until);
    assert.equal(city.events.festival?.until, size === 'none' ? undefined : planned + extra);
    goTo(city, until + 2);
    assert.equal(promiseOf(city), null);
  }
});

test('when the home is taken down, the card and the promise go quietly', () => {
  const gone = (city, { x, y }) => { city.residences = city.residences.filter((home) => home.x !== x || home.y !== y); };
  const open = asked('path');
  gone(open, open.events.card);
  assert.equal(cardOf(open), null);
  open.senate.next = 999; // no letter from Rome meanwhile (#116)
  assert.deepEqual(goTo(open, 501), []);
  const promised = asked('path');
  answerCard(promised, 'yes');
  gone(promised, promised.petitions.promise);
  promised.senate.next = 999;
  assert.deepEqual(goTo(promised, 501), []);
  assert.equal(promiseOf(promised), null);
  assert.equal(promised.petitions.report, null);
});

test('saves from before the petitions open, broken ones do not', () => {
  const old = serializeCity(createGameState());
  delete old.petitions;
  assert.deepEqual(restoreCity(old).petitions, startingPetitions());
  for (const petitions of [{}, { ...startingPetitions(), asked: ['gold'] }, { ...startingPetitions(), promise: { id: 'tax', person: 0, x: 1, y: 1, until: 9 } }]) {
    assert.throws(() => restoreCity({ ...serializeCity(createGameState()), petitions }));
  }
});

test('at least eight wishes, each with all its words', () => {
  assert.ok(PETITION_IDS.length >= 8);
  for (const id of PETITION_IDS) {
    const keys = [`petition_${id}`, ...['answer', 'effect'].map((part) => `${part}_petition_yes_${id}`), `effect_petition_no_${id}`];
    if (PETITIONS[id].done) keys.push(`promise_${id}`);
    for (const key of keys) for (const words of Object.values(translations)) assert.ok(words[key], key);
  }
});
