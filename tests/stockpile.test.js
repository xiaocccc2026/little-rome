'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { PILE_LEVELS, analyzeStockpile } = require('../src/stockpile');

test('exports frozen pile levels in display order', () => {
  assert.deepEqual(PILE_LEVELS, ['empty', 'low', 'third', 'half', 'two-thirds', 'full']);
  assert.equal(Object.isFrozen(PILE_LEVELS), true);
});

test('empty stock reports empty goods and all slots empty', () => {
  const result = analyzeStockpile({});

  assert.equal(result.total, 0);
  assert.equal(result.fillRate, 0);
  assert.equal(result.level, 'empty');
  assert.deepEqual(result.visibleSlots, Array(8).fill(null));
  assert.deepEqual(result.summary, { goodsKinds: 0, filledSlots: 0, emptySlots: 8 });
});

test('classifies every fill-level boundary', () => {
  const cases = [
    [0, 'empty'],
    [20, 'low'],
    [20.1, 'third'],
    [40, 'third'],
    [40.1, 'half'],
    [60, 'half'],
    [60.1, 'two-thirds'],
    [85, 'two-thirds'],
    [85.1, 'full']
  ];

  for (const [quantity, level] of cases) {
    assert.equal(analyzeStockpile({ grain: quantity }, { capacity: 100 }).level, level);
  }
});

test('calculates custom capacity, display fill, overflow, and fully filled slots', () => {
  const result = analyzeStockpile({ wheat: 2000, fruit: 500 }, { capacity: 1000, slots: 5 });

  assert.equal(result.total, 2500);
  assert.equal(result.capacity, 1000);
  assert.equal(result.fillRate, 2.5);
  assert.equal(result.displayFillRate, 1);
  assert.equal(result.overflow, 1500);
  assert.equal(result.level, 'full');
  assert.deepEqual(result.visibleSlots, ['wheat', 'wheat', 'wheat', 'wheat', 'fruit']);
  assert.deepEqual(result.summary, { goodsKinds: 2, filledSlots: 5, emptySlots: 0 });
});

test('sorts goods by quantity then name and calculates shares', () => {
  const result = analyzeStockpile({ olives: 20, barley: 30, figs: 20 }, { capacity: 100 });

  assert.deepEqual(result.goods, [
    { name: 'barley', quantity: 30, share: 30 / 70 },
    { name: 'figs', quantity: 20, share: 20 / 70 },
    { name: 'olives', quantity: 20, share: 20 / 70 }
  ]);
});

test('allocates visible slots with the largest-remainder method', () => {
  const result = analyzeStockpile({ barley: 3, figs: 2, olives: 1 }, { capacity: 6, slots: 5 });

  assert.deepEqual(result.visibleSlots, ['barley', 'barley', 'figs', 'figs', 'olives']);
  assert.equal(result.visibleSlots.length, 5);
  assert.equal(result.summary.filledSlots, 5);
});

test('breaks equal remainders by goods sort order', () => {
  const result = analyzeStockpile({ c: 1, b: 1, a: 1 }, { capacity: 3, slots: 2 });

  assert.deepEqual(result.visibleSlots, ['a', 'b']);
});

test('rounds visible fill slots and pads remaining positions with null', () => {
  const result = analyzeStockpile({ grain: 25 }, { capacity: 100, slots: 6 });

  assert.deepEqual(result.visibleSlots, ['grain', 'grain', null, null, null, null]);
  assert.deepEqual(result.summary, { goodsKinds: 1, filledSlots: 2, emptySlots: 4 });
});

test('rejects invalid stock objects, names, and quantities', () => {
  for (const stock of [null, [], 'grain']) {
    assert.throws(() => analyzeStockpile(stock), TypeError);
  }
  assert.throws(() => analyzeStockpile({ '': 1 }), TypeError);
  for (const quantity of [-1, NaN, Infinity, '1']) {
    assert.throws(() => analyzeStockpile({ grain: quantity }), RangeError);
  }
});

test('rejects invalid capacities, slot counts, and options', () => {
  for (const capacity of [0, -1, Infinity, NaN, '100']) {
    assert.throws(() => analyzeStockpile({}, { capacity }), RangeError);
  }
  for (const slots of [0, -1, 1.5, Infinity, '8']) {
    assert.throws(() => analyzeStockpile({}, { slots }), RangeError);
  }
  assert.throws(() => analyzeStockpile({}, null), TypeError);
});

test('does not modify stock or options', () => {
  const stock = { wheat: 300, fruit: 100 };
  const options = { capacity: 1000, slots: 6 };
  const stockBefore = structuredClone(stock);
  const optionsBefore = structuredClone(options);

  analyzeStockpile(stock, options);

  assert.deepEqual(stock, stockBefore);
  assert.deepEqual(options, optionsBefore);
});
