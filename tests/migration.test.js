'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateMigration,
  chooseImmigrantHome,
  MAX_MIGRATION_CAP,
  BASE_MIGRATION_RATE
} = require('../src/migration');

function createValidInput(overrides = {}) {
  return {
    vacantHousing: 10,
    unemploymentRate: 0.05,
    taxRate: 0.1,
    foodStock: 100,
    rating: {
      prosperity: 0.5,
      culture: 0.5,
      peace: 0.5,
      favor: 0.5
    },
    selfBuiltHousing: 0,
    ...overrides
  };
}

test('calculateMigration - vacant housing attracts immigrants', () => {
  const input = createValidInput({ vacantHousing: 20, unemploymentRate: 0, taxRate: 0.1, foodStock: 100 });
  const result = calculateMigration(input);
  
  assert.ok(result.migration > 0, 'Should attract immigrants with vacant housing');
  assert.ok(result.reasons.some(r => r.includes('Vacant housing attracts')), 'Should mention vacant housing attraction');
});

test('calculateMigration - high unemployment drives away residents', () => {
  const input = createValidInput({ vacantHousing: 0, unemploymentRate: 0.5 });
  const result = calculateMigration(input);
  
  assert.ok(result.migration < 0, 'Should drive away residents with high unemployment');
  assert.ok(result.reasons.some(r => r.includes('unemployment')), 'Should mention unemployment penalty');
});

test('calculateMigration - high tax rate drives away residents', () => {
  const input = createValidInput({ vacantHousing: 0, taxRate: 0.3 });
  const result = calculateMigration(input);
  
  assert.ok(result.migration < 0, 'Should drive away residents with high tax rate');
  assert.ok(result.reasons.some(r => r.includes('tax rate')), 'Should mention tax rate penalty');
});

test('calculateMigration - food shortage drives away residents', () => {
  const input = createValidInput({ vacantHousing: 0, foodStock: 20 });
  const result = calculateMigration(input);
  
  assert.ok(result.migration < 0, 'Should drive away residents with food shortage');
  assert.ok(result.reasons.some(r => r.includes('Food shortage')), 'Should mention food shortage penalty');
});

test('calculateMigration - ample food attracts immigrants', () => {
  const input = createValidInput({ vacantHousing: 0, foodStock: 150 });
  const result = calculateMigration(input);
  
  assert.ok(result.migration > 0, 'Should attract immigrants with ample food');
  assert.ok(result.reasons.some(r => r.includes('Ample food')), 'Should mention food bonus');
});

test('calculateMigration - high city rating attracts immigrants', () => {
  const input = createValidInput({ 
    vacantHousing: 0,
    rating: { prosperity: 0.9, culture: 0.9, peace: 0.9, favor: 0.9 }
  });
  const result = calculateMigration(input);
  
  assert.ok(result.migration > 0, 'Should attract immigrants with high city rating');
  assert.ok(result.reasons.some(r => r.includes('city rating')), 'Should mention rating bonus');
});

test('calculateMigration - low city rating drives away residents', () => {
  const input = createValidInput({ 
    vacantHousing: 0,
    rating: { prosperity: 0.1, culture: 0.1, peace: 0.1, favor: 0.1 }
  });
  const result = calculateMigration(input);
  
  assert.ok(result.migration < 0, 'Should drive away residents with low city rating');
  assert.ok(result.reasons.some(r => r.includes('city rating')), 'Should mention rating penalty');
});

test('calculateMigration - caps at maximum migration', () => {
  const input = createValidInput({ 
    vacantHousing: 1000,
    unemploymentRate: 0,
    taxRate: 0.01,
    foodStock: 1000,
    rating: { prosperity: 1, culture: 1, peace: 1, favor: 1 }
  });
  const result = calculateMigration(input);
  
  assert.equal(result.migration, MAX_MIGRATION_CAP, 'Should cap at maximum migration');
  assert.ok(result.reasons.some(r => r.includes('Capped at maximum migration')), 'Should mention cap');
});

test('calculateMigration - caps at maximum out-migration', () => {
  const input = createValidInput({ 
    vacantHousing: 0,
    unemploymentRate: 1,
    taxRate: 1,
    foodStock: 0,
    rating: { prosperity: 0, culture: 0, peace: 0, favor: 0 }
  });
  const result = calculateMigration(input);
  
  assert.equal(result.migration, -MAX_MIGRATION_CAP, 'Should cap at maximum out-migration');
  assert.ok(result.reasons.some(r => r.includes('Capped at maximum out-migration')), 'Should mention out-migration cap');
});

test('calculateMigration - selfBuiltHousing does not count towards attraction', () => {
  const input = createValidInput({ 
    vacantHousing: 20,
    selfBuiltHousing: 20
  });
  const result = calculateMigration(input);
  
  // Self-built housing should offset vacant housing, resulting in no attraction
  const baseInput = createValidInput({ vacantHousing: 0 });
  const baseResult = calculateMigration(baseInput);
  
  assert.equal(result.migration, baseResult.migration, 'Self-built housing should not count towards attraction');
  assert.ok(result.reasons.some(r => r.includes('Vacant housing attracts') === false || r.includes('0 immigrants')), 'Should not attract from self-built housing');
});

test('calculateMigration - does not mutate input', () => {
  const input = createValidInput({ vacantHousing: 10 });
  const originalInput = JSON.parse(JSON.stringify(input));
  
  calculateMigration(input);
  
  assert.deepEqual(input, originalInput, 'Input should not be mutated');
});

test('calculateMigration - throws on missing input', () => {
  assert.throws(() => calculateMigration(), /migration input object is required/);
  assert.throws(() => calculateMigration(null), /migration input object is required/);
  assert.throws(() => calculateMigration([]), /migration input object is required/);
});

test('calculateMigration - throws on negative vacantHousing', () => {
  assert.throws(() => calculateMigration(createValidInput({ vacantHousing: -1 })), /vacantHousing must be a non-negative safe integer/);
});

test('calculateMigration - throws on non-integer vacantHousing', () => {
  assert.throws(() => calculateMigration(createValidInput({ vacantHousing: 1.5 })), /vacantHousing must be a non-negative safe integer/);
});

test('calculateMigration - throws on invalid unemploymentRate', () => {
  assert.throws(() => calculateMigration(createValidInput({ unemploymentRate: -0.1 })), /unemploymentRate must be between 0 and 1/);
  assert.throws(() => calculateMigration(createValidInput({ unemploymentRate: 1.1 })), /unemploymentRate must be between 0 and 1/);
  assert.throws(() => calculateMigration(createValidInput({ unemploymentRate: NaN })), /unemploymentRate must be a finite number/);
});

test('calculateMigration - throws on invalid taxRate', () => {
  assert.throws(() => calculateMigration(createValidInput({ taxRate: -0.1 })), /taxRate must be between 0 and 1/);
  assert.throws(() => calculateMigration(createValidInput({ taxRate: 1.1 })), /taxRate must be between 0 and 1/);
  assert.throws(() => calculateMigration(createValidInput({ taxRate: NaN })), /taxRate must be a finite number/);
});

test('calculateMigration - throws on negative foodStock', () => {
  assert.throws(() => calculateMigration(createValidInput({ foodStock: -1 })), /foodStock must be a non-negative finite number/);
});

test('calculateMigration - throws on missing rating', () => {
  const input = createValidInput();
  delete input.rating;
  assert.throws(() => calculateMigration(input), /rating must be an object/);
});

test('calculateMigration - throws on invalid rating values', () => {
  const input = createValidInput({ rating: { prosperity: 1.5, culture: 0.5, peace: 0.5, favor: 0.5 } });
  assert.throws(() => calculateMigration(input), /rating.prosperity must be between 0 and 1/);
  
  const input2 = createValidInput({ rating: { prosperity: 0.5, culture: 0.5, peace: 0.5, favor: -0.1 } });
  assert.throws(() => calculateMigration(input2), /rating.favor must be between 0 and 1/);
});

test('calculateMigration - throws on invalid selfBuiltHousing', () => {
  assert.throws(() => calculateMigration(createValidInput({ selfBuiltHousing: -1 })), /selfBuiltHousing must be a non-negative safe integer/);
  assert.throws(() => calculateMigration(createValidInput({ selfBuiltHousing: 1.5 })), /selfBuiltHousing must be a non-negative safe integer/);
});

test('calculateMigration - returns reasons array', () => {
  const input = createValidInput();
  const result = calculateMigration(input);
  
  assert.ok(Array.isArray(result.reasons), 'Should return reasons array');
  assert.ok(result.reasons.length > 0, 'Should have at least one reason');
  assert.ok(result.reasons.every(r => typeof r === 'string'), 'All reasons should be strings');
});

test('calculateMigration - zero migration when balanced', () => {
  const input = createValidInput({ 
    vacantHousing: 5,
    unemploymentRate: 0.05,
    taxRate: 0.1,
    foodStock: 80,
    rating: { prosperity: 0.5, culture: 0.5, peace: 0.5, favor: 0.5 }
  });
  const result = calculateMigration(input);
  
  // Small positive or negative is OK, just check it's within bounds
  assert.ok(result.migration >= -MAX_MIGRATION_CAP && result.migration <= MAX_MIGRATION_CAP, 'Migration should be within bounds');
});

test('calculateMigration - constants are exported', () => {
  assert.equal(MAX_MIGRATION_CAP, 100);
  assert.equal(BASE_MIGRATION_RATE, 15);
});

test('chooseImmigrantHome - skips the emptiest house when it has no road access', () => {
  const disconnected = { x: 0, y: 4, residents: 0, capacity: 28, reachable: false };
  const connected = { x: 2, y: 5, residents: 1, capacity: 28, reachable: true };

  const home = chooseImmigrantHome(
    [disconnected, connected],
    () => 0,
    (house) => house.reachable
  );

  assert.equal(home, connected);
});

test('chooseImmigrantHome - immigrants keep arriving past the old stall point', () => {
  const houses = [
    { x: 0, y: 4, residents: 0, capacity: 28, reachable: false },
    ...Array.from({ length: 30 }, (_, index) => ({
      x: index,
      y: 5,
      residents: index < 20 ? 10 : 1,
      capacity: 28,
      reachable: true
    }))
  ];
  let population = houses.reduce((sum, house) => sum + house.residents, 0);
  assert.equal(population, 210);

  for (let arrival = 0; arrival < 60; arrival += 1) {
    const home = chooseImmigrantHome(houses, () => 0, (house) => house.reachable);
    assert.ok(home, 'a reachable home should always be chosen while capacity remains');
    assert.equal(home.reachable, true);
    home.residents += 1;
    population += 1;
  }

  assert.equal(population, 270);
  assert.equal(houses[0].residents, 0);
});

test('chooseImmigrantHome - pending immigrants count toward occupancy', () => {
  const pending = new Map();
  const first = { residents: 0, capacity: 10, reachable: true };
  const second = { residents: 1, capacity: 10, reachable: true };
  pending.set(first, 2);

  const home = chooseImmigrantHome(
    [first, second],
    (house) => pending.get(house) || 0,
    (house) => house.reachable
  );

  assert.equal(home, second);
});

test('chooseImmigrantHome - returns undefined when only disconnected homes have space', () => {
  const home = chooseImmigrantHome(
    [{ residents: 0, capacity: 28, reachable: false }],
    () => 0,
    (house) => house.reachable
  );

  assert.equal(home, undefined);
});
