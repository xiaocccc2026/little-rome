'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createCombat,
  buildStructure,
  recruitLegion,
  issueDefenseOrder,
  launchInvasion,
  getInvasionWarning,
  resolveInvasion,
  repairStructure,
  getPeaceRating
} = require('../src/combat');

test('construction and recruitment charge funds and enforce legion requirements', () => {
  const combat = createCombat({ funds: 1000 });
  const barracks = buildStructure(combat, 'barracks');
  const fort = buildStructure(combat, 'fort');
  const legion = recruitLegion(combat, {
    fortId: fort.id,
    infantry: 10,
    cavalry: 2,
    javelin: 5
  });

  assert.equal(legion.size, 17);
  assert.deepEqual(legion.units, { infantry: 10, cavalry: 2, javelin: 5 });
  assert.equal(combat.funds, 1000 - 100 - 150 - 10 * 10 - 2 * 20 - 5 * 8);
  assert.throws(() => recruitLegion(combat, { fortId: barracks.id, infantry: 1 }),
    /stationed at a fort/);
});

test('defense orders select legions for invasion waves and resolved waves cannot be replayed', () => {
  const combat = createCombat();
  buildStructure(combat, 'barracks');
  const fort = buildStructure(combat, 'fort');
  const legion = recruitLegion(combat, { fortId: fort.id, infantry: 20 });
  const invasion = launchInvasion(combat, { cavalry: 8 });
  issueDefenseOrder(combat, legion.id, 'attack', invasion.id);

  const result = resolveInvasion(combat, invasion.id);
  assert.equal(result.result, 'defended');
  assert.ok(result.defenseStrength > 0);
  assert.throws(() => resolveInvasion(combat, invasion.id), /already been resolved/);
});

test('a breached wave damages fortifications and repairs restore health for a cost', () => {
  const combat = createCombat();
  const gate = buildStructure(combat, 'gate');
  const invasion = launchInvasion(combat, { cavalry: 30 });

  const result = resolveInvasion(combat, invasion.id);
  assert.equal(result.result, 'breached');
  assert.ok(gate.health < gate.maxHealth);
  const damagedHealth = gate.health;
  const repaired = repairStructure(combat, gate.id, gate.maxHealth);
  assert.equal(repaired, gate.maxHealth - damagedHealth);
  assert.equal(gate.health, gate.maxHealth);
  assert.equal(repairStructure(combat, gate.id, 1), 0);
  assert.throws(() => repairStructure(combat, gate.id, 0), /positive finite number/);
});

test('peace rating reacts to active invasions and defensive strength', () => {
  const combat = createCombat();
  const peacefulRating = getPeaceRating(combat);
  const invasion = launchInvasion(combat, { infantry: 1 });
  assert.equal(getPeaceRating(combat), peacefulRating - 25);

  buildStructure(combat, 'barracks');
  const fort = buildStructure(combat, 'fort');
  recruitLegion(combat, { fortId: fort.id, infantry: 10 });
  assert.ok(getPeaceRating(combat) > peacefulRating - 25);
  resolveInvasion(combat, invasion.id);
  assert.ok(getPeaceRating(combat) >= peacefulRating);
});

test('construction, recruitment, and invasion inputs reject invalid state changes', () => {
  const combat = createCombat({ funds: 5 });
  assert.throws(() => buildStructure(combat, 'tower'), /Insufficient funds/);
  assert.equal(combat.structures.length, 0);

  const fundedCombat = createCombat();
  const fort = buildStructure(fundedCombat, 'fort');
  assert.throws(() => recruitLegion(fundedCombat, { fortId: fort.id, infantry: 1 }),
    /barracks is required/);
  assert.throws(() => launchInvasion(fundedCombat, { infantry: -1 }),
    /non-negative safe integer/);
});

test('invasion warning reports none when there are no scheduled invasions', () => {
  const combat = createCombat();
  launchInvasion(combat, { infantry: 10 });
  launchInvasion(combat, { infantry: 10, arrivalDay: 2 });
  assert.deepEqual(getInvasionWarning(combat, 3), {
    daysRemaining: null,
    level: 'none',
    recommendedLegions: 0
  });
});

test('invasion warning reports the nearest scheduled wave and its readiness level', () => {
  const combat = createCombat();
  launchInvasion(combat, { infantry: 20, arrivalDay: 30 });
  launchInvasion(combat, { cavalry: 24, arrivalDay: 50 });
  assert.deepEqual(getInvasionWarning(combat, 10), {
    daysRemaining: 20,
    level: 'watch',
    recommendedLegions: 1
  });
  assert.equal(getInvasionWarning(combat, 25).level, 'alert');
  assert.equal(getInvasionWarning(combat, 30).daysRemaining, 0);
  assert.deepEqual(getInvasionWarning(combat, 29), {
    daysRemaining: 1,
    level: 'imminent',
    recommendedLegions: 1
  });
});

test('invasion warning validates combat and current day inputs', () => {
  const combat = createCombat();
  for (const currentDay of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => getInvasionWarning(combat, currentDay),
      /non-negative safe integer/);
  }
  assert.throws(() => getInvasionWarning(null, 0), /combat state is required/);
});

test('launchInvasion validates arrivalDay and defaults it to null', () => {
  const combat = createCombat();
  const unscheduled = launchInvasion(combat, { infantry: 1 });
  assert.equal(unscheduled.arrivalDay, null);

  for (const arrivalDay of [-1, 1.5, Number.MAX_SAFE_INTEGER + 1, '3']) {
    assert.throws(() => launchInvasion(combat, { infantry: 1, arrivalDay }),
      /non-negative safe integer/);
  }
  assert.equal(combat.invasions.length, 1);
});
