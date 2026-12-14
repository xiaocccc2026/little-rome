'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { analyzeRoadNetwork } = require('../src/road-network');

function makeRoad(id, x, y) {
  return { id, x, y };
}

function makeBuilding(id, x, y) {
  return { id, x, y };
}

function makeEntry(id, x, y) {
  return { id, x, y };
}

test('straight line BFS distance from single entry point', () => {
  const roads = [
    makeRoad('r0', 0, 0),
    makeRoad('r1', 1, 0),
    makeRoad('r2', 2, 0),
    makeRoad('r3', 3, 0)
  ];
  const buildings = [makeBuilding('b0', 2, 0)];
  const entryPoints = [makeEntry('e0', 0, 0)];

  const result = analyzeRoadNetwork(roads, buildings, entryPoints);

  assert.equal(result.buildings[0].connected, true);
  assert.equal(result.buildings[0].roadDistance, 2);
  assert.equal(result.buildings[0].entryId, 'e0');
  assert.deepEqual(result.reachableRoadIds, ['r0', 'r1', 'r2', 'r3']);
  assert.deepEqual(result.unreachableRoadIds, []);
});

test('turning BFS distance with L-shaped road', () => {
  const roads = [
    makeRoad('r0', 0, 0),
    makeRoad('r1', 1, 0),
    makeRoad('r2', 2, 0),
    makeRoad('r3', 2, 1),
    makeRoad('r4', 2, 2)
  ];
  const buildings = [makeBuilding('b0', 2, 2)];
  const entryPoints = [makeEntry('e0', 0, 0)];

  const result = analyzeRoadNetwork(roads, buildings, entryPoints);

  assert.equal(result.buildings[0].connected, true);
  assert.equal(result.buildings[0].roadDistance, 4);
  assert.equal(result.buildings[0].entryId, 'e0');
  assert.deepEqual(result.reachableRoadIds, ['r0', 'r1', 'r2', 'r3', 'r4']);
});

test('building on same tile as reachable road is connected with distance 0', () => {
  const roads = [makeRoad('r0', 5, 5)];
  const buildings = [makeBuilding('b0', 5, 5)];
  const entryPoints = [makeEntry('e0', 5, 5)];

  const result = analyzeRoadNetwork(roads, buildings, entryPoints);

  assert.equal(result.buildings[0].connected, true);
  assert.equal(result.buildings[0].roadDistance, 0);
  assert.equal(result.buildings[0].entryId, 'e0');
});

test('building adjacent to reachable road is connected', () => {
  const roads = [makeRoad('r0', 5, 5)];
  const buildings = [
    makeBuilding('b0', 6, 5),
    makeBuilding('b1', 5, 6),
    makeBuilding('b2', 4, 5),
    makeBuilding('b3', 5, 4)
  ];
  const entryPoints = [makeEntry('e0', 5, 5)];

  const result = analyzeRoadNetwork(roads, buildings, entryPoints);

  for (const building of result.buildings) {
    assert.equal(building.connected, true);
    assert.equal(building.roadDistance, 0);
    assert.equal(building.entryId, 'e0');
  }
  assert.deepEqual(result.connectedBuildingIds, ['b0', 'b1', 'b2', 'b3']);
  assert.deepEqual(result.disconnectedBuildingIds, []);
});

test('broken road leaves islands unreachable', () => {
  const roads = [
    makeRoad('r0', 0, 0),
    makeRoad('r1', 1, 0),
    // gap at (2, 0)
    makeRoad('r2', 3, 0),
    makeRoad('r3', 4, 0)
  ];
  const buildings = [
    makeBuilding('b0', 0, 0),
    makeBuilding('b1', 4, 0)
  ];
  const entryPoints = [makeEntry('e0', 0, 0)];

  const result = analyzeRoadNetwork(roads, buildings, entryPoints);

  assert.equal(result.buildings[0].connected, true);
  assert.equal(result.buildings[0].roadDistance, 0);
  assert.equal(result.buildings[1].connected, false);
  assert.equal(result.buildings[1].roadDistance, null);
  assert.equal(result.buildings[1].entryId, null);

  assert.deepEqual(result.reachableRoadIds, ['r0', 'r1']);
  assert.deepEqual(result.unreachableRoadIds, ['r2', 'r3']);
  assert.deepEqual(result.connectedBuildingIds, ['b0']);
  assert.deepEqual(result.disconnectedBuildingIds, ['b1']);
});

test('multiple entry points - nearest entry id by input order for ties', () => {
  const roads = [
    makeRoad('r0', 0, 0),
    makeRoad('r1', 1, 0),
    makeRoad('r2', 2, 0),
    makeRoad('r3', 3, 0),
    makeRoad('r4', 4, 0)
  ];
  const buildings = [makeBuilding('b0', 2, 0)];
  const entryPoints = [
    makeEntry('e0', 0, 0),
    makeEntry('e1', 4, 0)
  ];

  const result = analyzeRoadNetwork(roads, buildings, entryPoints);

  // Distance from e0 is 2, from e1 is 2 - tie goes to first entry point (e0)
  assert.equal(result.buildings[0].connected, true);
  assert.equal(result.buildings[0].roadDistance, 2);
  assert.equal(result.buildings[0].entryId, 'e0');
});

test('multiple entry points - strictly closer entry wins', () => {
  const roads = [
    makeRoad('r0', 0, 0),
    makeRoad('r1', 1, 0),
    makeRoad('r2', 2, 0),
    makeRoad('r3', 3, 0)
  ];
  const buildings = [makeBuilding('b0', 1, 0)];
  const entryPoints = [
    makeEntry('e0', 0, 0),
    makeEntry('e1', 3, 0)
  ];

  const result = analyzeRoadNetwork(roads, buildings, entryPoints);

  // Distance from e0 is 1, from e1 is 2 - e0 wins
  assert.equal(result.buildings[0].entryId, 'e0');
});

test('empty buildings returns connectivityRate 1', () => {
  const roads = [makeRoad('r0', 0, 0)];
  const buildings = [];
  const entryPoints = [makeEntry('e0', 0, 0)];

  const result = analyzeRoadNetwork(roads, buildings, entryPoints);

  assert.deepEqual(result.buildings, []);
  assert.equal(result.connectivityRate, 1);
  assert.deepEqual(result.connectedBuildingIds, []);
  assert.deepEqual(result.disconnectedBuildingIds, []);
});

test('entry point not on road throws RangeError', () => {
  const roads = [makeRoad('r0', 0, 0)];
  const buildings = [];
  const entryPoints = [makeEntry('e0', 1, 1)];

  assert.throws(
    () => analyzeRoadNetwork(roads, buildings, entryPoints),
    /Entry point e0 at \(1,1\) is not on a road/
  );
});

test('duplicate road id throws RangeError', () => {
  const roads = [
    makeRoad('r0', 0, 0),
    makeRoad('r0', 1, 0)
  ];
  const buildings = [];
  const entryPoints = [makeEntry('e0', 0, 0)];

  assert.throws(
    () => analyzeRoadNetwork(roads, buildings, entryPoints),
    /Duplicate road id: r0/
  );
});

test('duplicate road coordinates throws RangeError', () => {
  const roads = [
    makeRoad('r0', 0, 0),
    makeRoad('r1', 0, 0)
  ];
  const buildings = [];
  const entryPoints = [makeEntry('e0', 0, 0)];

  assert.throws(
    () => analyzeRoadNetwork(roads, buildings, entryPoints),
    /Duplicate road coordinates: 0,0/
  );
});

test('duplicate building id throws RangeError', () => {
  const roads = [makeRoad('r0', 0, 0)];
  const buildings = [
    makeBuilding('b0', 0, 0),
    makeBuilding('b0', 1, 0)
  ];
  const entryPoints = [makeEntry('e0', 0, 0)];

  assert.throws(
    () => analyzeRoadNetwork(roads, buildings, entryPoints),
    /Duplicate building id: b0/
  );
});

test('duplicate entry point id throws RangeError', () => {
  const roads = [makeRoad('r0', 0, 0)];
  const buildings = [];
  const entryPoints = [
    makeEntry('e0', 0, 0),
    makeEntry('e0', 1, 0)
  ];

  assert.throws(
    () => analyzeRoadNetwork(roads, buildings, entryPoints),
    /Duplicate entrypoint id: e0/
  );
});

test('invalid coordinates (negative) throws RangeError', () => {
  const roads = [makeRoad('r0', -1, 0)];
  const buildings = [];
  const entryPoints = [makeEntry('e0', 0, 0)];

  assert.throws(
    () => analyzeRoadNetwork(roads, buildings, entryPoints),
    /Road.x must be a non-negative integer/
  );
});

test('invalid coordinates (non-integer) throws RangeError', () => {
  const roads = [makeRoad('r0', 0, 0.5)];
  const buildings = [];
  const entryPoints = [makeEntry('e0', 0, 0)];

  assert.throws(
    () => analyzeRoadNetwork(roads, buildings, entryPoints),
    /Road.y must be a non-negative integer/
  );
});

test('non-array inputs throw TypeError', () => {
  assert.throws(
    () => analyzeRoadNetwork(null, [], []),
    /roads must be an array/
  );
  assert.throws(
    () => analyzeRoadNetwork([], null, []),
    /buildings must be an array/
  );
  assert.throws(
    () => analyzeRoadNetwork([], [], null),
    /entryPoints must be an array/
  );
});

test('non-object items throw TypeError', () => {
  const roads = [makeRoad('r0', 0, 0)];
  const entryPoints = [makeEntry('e0', 0, 0)];

  assert.throws(
    () => analyzeRoadNetwork(['not an object'], [], entryPoints),
    /Each Road must be an object/
  );
  assert.throws(
    () => analyzeRoadNetwork(roads, ['not an object'], entryPoints),
    /Each Building must be an object/
  );
  assert.throws(
    () => analyzeRoadNetwork(roads, [], ['not an object']),
    /Each EntryPoint must be an object/
  );
});

test('empty id throws TypeError', () => {
  const roads = [{ id: '', x: 0, y: 0 }];
  const entryPoints = [makeEntry('e0', 0, 0)];

  assert.throws(
    () => analyzeRoadNetwork(roads, [], entryPoints),
    /Each Road must have a non-empty string id/
  );
});

test('analysis does not mutate inputs', () => {
  const roads = [makeRoad('r0', 0, 0), makeRoad('r1', 1, 0)];
  const buildings = [makeBuilding('b0', 0, 0), makeBuilding('b1', 1, 0)];
  const entryPoints = [makeEntry('e0', 0, 0)];

  const roadsBefore = structuredClone(roads);
  const buildingsBefore = structuredClone(buildings);
  const entryPointsBefore = structuredClone(entryPoints);

  analyzeRoadNetwork(roads, buildings, entryPoints);

  assert.deepEqual(roads, roadsBefore);
  assert.deepEqual(buildings, buildingsBefore);
  assert.deepEqual(entryPoints, entryPointsBefore);
});
test('ids may repeat across roads, buildings, and entry points', () => {
  const result = analyzeRoadNetwork(
    [{ id: 'same', x: 0, y: 0 }],
    [{ id: 'same', x: 0, y: 1 }],
    [{ id: 'same', x: 0, y: 0 }]
  );
  assert.equal(result.buildings[0].connected, true);
  assert.equal(result.buildings[0].entryId, 'same');
});
