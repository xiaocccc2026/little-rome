// Asking a god for a blessing (#151).
import test from 'node:test';
import assert from 'node:assert/strict';
import { GOD_IDS, askBlessing, blessedBy, blessingDays, blessingOf, offeringFor, startingBlessing, whyNoBlessing } from '../src/blessings.js';
import { restoreCity, serializeCity } from '../src/city-save.js';
import { advanceEvents, growSteps } from '../src/events.js';
import { createGameState, settleCityMonth } from '../src/game-state.js';
import { tradePlan } from '../src/harbour.js';
import { choosePolicy, turnPolicies } from '../src/policies.js';

const blessed = (god) => {
  const city = createGameState();
  assert.ok(askBlessing(city, god));
  return city;
};

test('a city that never asked is the city it always was', () => {
  const city = createGameState();
  assert.equal(blessedBy(city), null);
  assert.deepEqual(['harvest', 'sales', 'fire', 'grow'].map((what) => blessingOf(city, what)), [1, 0, 1, 0]);
});

test('once a year, for an offering, and again in the new year', () => {
  const city = createGameState();
  const [money, cost] = [city.denarii, offeringFor(city)];
  assert.equal(cost, 29); // 20 and 0.05 for each of 186 people
  assert.deepEqual(askBlessing(city, 'ceres'), { god: 'ceres', days: 90, cost });
  assert.equal(city.denarii, money - cost);
  assert.equal(whyNoBlessing(city), 'year');
  assert.equal(askBlessing(city, 'flora'), null);
  assert.equal(city.denarii, money - cost);
  city.gameDay = 90;
  assert.equal(blessedBy(city), 'ceres');
  city.gameDay = 91;
  assert.equal(blessedBy(city), null);
  city.gameDay = 361;
  assert.equal(whyNoBlessing(city), null);
  assert.throws(() => askBlessing(city, 'moon'), RangeError);
});

test('it needs a temple that stands and enough money', () => {
  const poor = createGameState();
  poor.denarii = offeringFor(poor) - 1;
  assert.equal(whyNoBlessing(poor), 'money');
  const city = createGameState();
  const temple = city.buildings.find(({ kind }) => kind === 'temple');
  temple.fire = { day: 0, until: 20 };
  assert.equal(whyNoBlessing(city), 'temple');
  city.buildings.push({ kind: 'small-temple', x: 9, y: 7 });
  assert.equal(whyNoBlessing(city), null);
});

test('more faith, a longer blessing', () => {
  const city = createGameState();
  for (const home of city.residences) home.residents = 0;
  assert.equal(blessingDays(city), 90);
  city.events.held = ['big', 'big', 'big', 'big'].map((size) => ({ day: city.events.day, size }));
  const near = createGameState();
  near.events.held = city.events.held;
  assert.ok(blessingDays(near) >= blessingDays(city));
});

test('each god gives one thing', () => {
  const [plain, ceres] = [createGameState(), blessed('ceres')];
  plain.foodStock = ceres.foodStock = 500;
  settleCityMonth(plain);
  settleCityMonth(ceres);
  assert.ok(ceres.foodStock > plain.foodStock);

  const [usual, neptune] = [createGameState(), blessed('neptune')];
  neptune.denarii = usual.denarii;
  for (const city of [usual, neptune]) {
    city.stock.pottery = 60;
    city.harbour.orders.pottery.amount = 20;
  }
  const [before, after] = [tradePlan(usual), tradePlan(neptune)];
  assert.ok(before.income > 0);
  assert.equal(after.income, before.income + Math.round(before.income * 0.15));
  assert.equal(after.net, after.income - after.spending);
  assert.equal(after.income, after.rows.reduce((sum, { way, value }) => sum + (way === 'sell' ? value : 0), 0));

  const flora = blessed('flora');
  assert.equal(growSteps(flora), growSteps(createGameState()) + 1);
  choosePolicy(flora, 'rations', 'high');
  turnPolicies(flora);
  flora.events.festival = { id: 'x', size: 'big', from: flora.gameDay, until: flora.gameDay + 5 };
  assert.equal(growSteps(flora), 3, 'never more than three');
  choosePolicy(flora, 'rations', 'low');
  turnPolicies(flora);
  assert.equal(growSteps(flora), 0, 'small rations still let none grow');
});

test('the god of the hearth keeps about half the fires away', () => {
  const burnt = (god) => {
    let fires = 0;
    for (let seed = 1; seed <= 200; seed += 1) {
      const city = god ? blessed(god) : createGameState();
      Object.assign(city.events, { seed: seed * 7919, fireDay: city.events.day + 1 });
      city.gameDay += 2;
      fires += advanceEvents(city).filter(({ type }) => type === 'fire').length;
    }
    return fires;
  };
  assert.equal(burnt(null), 200);
  const kept = burnt('vesta');
  assert.ok(kept > 70 && kept < 130, `${kept}`);
});

test('saved with the city; an old city has not asked yet', () => {
  const city = blessed('flora');
  const saved = serializeCity(city);
  assert.deepEqual(restoreCity(saved).blessing, city.blessing);
  const { blessing, ...old } = saved;
  assert.ok(blessing);
  assert.deepEqual(restoreCity(old).blessing, startingBlessing());
  for (const bad of [{ god: 'moon', until: 0, year: 0 }, { god: null, until: -1, year: 0 }, { god: null, until: 0, year: 1.5 }]) {
    assert.throws(() => restoreCity({ ...saved, blessing: bad }));
  }
  assert.equal(GOD_IDS.length, 4);
});
