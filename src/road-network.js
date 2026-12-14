'use strict';

function assertCoordinate(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer`);
  }
}

function assertEntity(entity, kind, seenIds) {
  if (!entity || typeof entity !== 'object' || Array.isArray(entity)) {
    throw new TypeError(`Each ${kind} must be an object`);
  }
  if (typeof entity.id !== 'string' || entity.id === '') {
    throw new TypeError(`Each ${kind} must have a non-empty string id`);
  }
  if (seenIds.has(entity.id)) {
    throw new RangeError(`Duplicate ${kind.toLowerCase()} id: ${entity.id}`);
  }
  seenIds.add(entity.id);

  assertCoordinate(entity.x, `${kind}.x`);
  assertCoordinate(entity.y, `${kind}.y`);
}

function validateInput(roads, buildings, entryPoints) {
  if (!Array.isArray(roads)) {
    throw new TypeError('roads must be an array');
  }
  if (!Array.isArray(buildings)) {
    throw new TypeError('buildings must be an array');
  }
  if (!Array.isArray(entryPoints)) {
    throw new TypeError('entryPoints must be an array');
  }

  const seenRoadIds = new Set();
  const seenBuildingIds = new Set();
  const seenEntryIds = new Set();
  const seenRoadCoords = new Set();

  for (const road of roads) {
    assertEntity(road, 'Road', seenRoadIds);
    const coordKey = `${road.x},${road.y}`;
    if (seenRoadCoords.has(coordKey)) {
      throw new RangeError(`Duplicate road coordinates: ${coordKey}`);
    }
    seenRoadCoords.add(coordKey);
  }

  for (const building of buildings) {
    assertEntity(building, 'Building', seenBuildingIds);
  }

  for (const entry of entryPoints) {
    assertEntity(entry, 'EntryPoint', seenEntryIds);
  }
}

function getRoadKey(x, y) {
  return `${x},${y}`;
}

function analyzeRoadNetwork(roads, buildings, entryPoints) {
  validateInput(roads, buildings, entryPoints);

  // Build road map for O(1) lookup
  const roadMap = new Map();
  for (const road of roads) {
    roadMap.set(getRoadKey(road.x, road.y), road);
  }

  // Validate entry points are on roads
  for (const entry of entryPoints) {
    const key = getRoadKey(entry.x, entry.y);
    if (!roadMap.has(key)) {
      throw new RangeError(`Entry point ${entry.id} at (${entry.x},${entry.y}) is not on a road`);
    }
  }

  // BFS from all entry points
  const directions = [
    [1, 0], [-1, 0], [0, 1], [0, -1]
  ];

  const reachableRoads = new Map(); // roadKey -> { distance, entryId }
  const queue = [];
  let queueIndex = 0;

  // Initialize with entry points (distance 0)
  for (let i = 0; i < entryPoints.length; i++) {
    const entry = entryPoints[i];
    const key = getRoadKey(entry.x, entry.y);
    if (!reachableRoads.has(key)) {
      reachableRoads.set(key, { distance: 0, entryId: entry.id });
      queue.push({ x: entry.x, y: entry.y, distance: 0, entryId: entry.id });
    }
  }

  // BFS
  while (queueIndex < queue.length) {
    const current = queue[queueIndex++];

    for (const [dx, dy] of directions) {
      const nx = current.x + dx;
      const ny = current.y + dy;

      if (nx < 0 || ny < 0) continue; // coordinates are non-negative

      const neighborKey = getRoadKey(nx, ny);
      if (!roadMap.has(neighborKey)) continue;
      if (reachableRoads.has(neighborKey)) continue;

      reachableRoads.set(neighborKey, {
        distance: current.distance + 1,
        entryId: current.entryId
      });
      queue.push({ x: nx, y: ny, distance: current.distance + 1, entryId: current.entryId });
    }
  }

  // Determine reachable and unreachable road IDs (maintain input order)
  const reachableRoadIds = [];
  const unreachableRoadIds = [];
  for (const road of roads) {
    const key = getRoadKey(road.x, road.y);
    if (reachableRoads.has(key)) {
      reachableRoadIds.push(road.id);
    } else {
      unreachableRoadIds.push(road.id);
    }
  }

  // Analyze buildings
  const buildingResults = [];
  const connectedBuildingIds = [];
  const disconnectedBuildingIds = [];

  for (const building of buildings) {
    const buildingKey = getRoadKey(building.x, building.y);
    let connected = false;
    let roadDistance = null;
    let entryId = null;

    // Check if building is on a reachable road
    if (reachableRoads.has(buildingKey)) {
      connected = true;
      roadDistance = reachableRoads.get(buildingKey).distance;
      entryId = reachableRoads.get(buildingKey).entryId;
    } else {
      // Check 4-directional adjacent roads
      let minDistance = Infinity;
      let nearestEntryId = null;

      for (const [dx, dy] of directions) {
        const nx = building.x + dx;
        const ny = building.y + dy;

        if (nx < 0 || ny < 0) continue;

        const neighborKey = getRoadKey(nx, ny);
        if (reachableRoads.has(neighborKey)) {
          const roadInfo = reachableRoads.get(neighborKey);
          if (roadInfo.distance < minDistance) {
            minDistance = roadInfo.distance;
            nearestEntryId = roadInfo.entryId;
          }
        }
      }

      if (minDistance !== Infinity) {
        connected = true;
        roadDistance = minDistance;
        entryId = nearestEntryId;
      }
    }

    buildingResults.push({
      id: building.id,
      connected,
      roadDistance,
      entryId
    });

    if (connected) {
      connectedBuildingIds.push(building.id);
    } else {
      disconnectedBuildingIds.push(building.id);
    }
  }

  const connectivityRate = buildings.length === 0 ? 1 : connectedBuildingIds.length / buildings.length;

  return {
    buildings: buildingResults,
    reachableRoadIds,
    unreachableRoadIds,
    connectedBuildingIds,
    disconnectedBuildingIds,
    connectivityRate
  };
}

module.exports = {
  analyzeRoadNetwork
};