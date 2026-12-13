'use strict';

const UNIT_TYPES = Object.freeze({
  infantry: Object.freeze({ cost: 10, power: 3 }),
  cavalry: Object.freeze({ cost: 20, power: 5 }),
  javelin: Object.freeze({ cost: 8, power: 2 })
});

const STRUCTURE_TYPES = Object.freeze({
  barracks: Object.freeze({ cost: 100, health: 100, defense: 0 }),
  fort: Object.freeze({ cost: 150, health: 150, defense: 0, legionCapacity: 100 }),
  wall: Object.freeze({ cost: 10, health: 50, defense: 4 }),
  tower: Object.freeze({ cost: 60, health: 100, defense: 20 }),
  gate: Object.freeze({ cost: 30, health: 80, defense: 2 })
});

const DEFENSE_ORDERS = Object.freeze(['defend', 'attack', 'hold']);

function assertCombat(combat) {
  if (!combat || !Array.isArray(combat.structures) ||
      !Array.isArray(combat.legions) || !Array.isArray(combat.invasions)) {
    throw new TypeError('A combat state is required');
  }
}

function assertNonNegativeInteger(value, name) {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative safe integer`);
  }
}

function getStructure(combat, structureId) {
  const structure = combat.structures.find((item) => item.id === structureId);
  if (!structure) throw new Error(`Unknown structure: ${structureId}`);
  return structure;
}

function getLegion(combat, legionId) {
  const legion = combat.legions.find((item) => item.id === legionId);
  if (!legion) throw new Error(`Unknown legion: ${legionId}`);
  return legion;
}

function getInvasion(combat, invasionId) {
  const invasion = combat.invasions.find((item) => item.id === invasionId);
  if (!invasion) throw new Error(`Unknown invasion: ${invasionId}`);
  return invasion;
}

function legionPower(legion) {
  return Object.entries(UNIT_TYPES).reduce((total, [unit, specification]) =>
    total + legion.units[unit] * specification.power, 0);
}

function defensePower(combat, invasionId) {
  const legions = combat.legions.reduce((total, legion) => {
    if (legion.order === 'hold' ||
        (legion.targetInvasionId && legion.targetInvasionId !== invasionId)) {
      return total;
    }
    return total + legionPower(legion) * (legion.order === 'attack' ? 1.25 : 1);
  }, 0);
  const structures = combat.structures.reduce((total, structure) => {
    const specification = STRUCTURE_TYPES[structure.type];
    return total + specification.defense * (structure.health / structure.maxHealth);
  }, 0);
  return Math.floor(legions + structures);
}

function refreshPeaceRating(combat) {
  const strength = combat.legions.reduce((total, legion) =>
    total + legionPower(legion), 0);
  const activeInvasions = combat.invasions.filter((item) => item.status === 'active').length;
  const fortificationCondition = combat.structures.reduce((total, structure) => {
    if (!['wall', 'tower', 'gate'].includes(structure.type)) return total;
    return total + structure.health / structure.maxHealth;
  }, 0);
  combat.peaceRating = Math.max(0, Math.min(100,
    50 + Math.floor(strength / 10) + Math.floor(fortificationCondition * 2) -
    activeInvasions * 25));
  return combat.peaceRating;
}

function createCombat({ funds = 1000 } = {}) {
  if (!Number.isFinite(funds) || funds < 0) {
    throw new RangeError('funds must be a non-negative finite number');
  }
  return {
    funds,
    structures: [],
    legions: [],
    invasions: [],
    peaceRating: 50,
    nextStructureId: 1,
    nextLegionId: 1,
    nextInvasionId: 1
  };
}

function buildStructure(combat, type) {
  assertCombat(combat);
  const specification = STRUCTURE_TYPES[type];
  if (!specification) throw new RangeError(`Unsupported structure type: ${type}`);
  if (combat.funds < specification.cost) {
    throw new RangeError(`Insufficient funds: need ${specification.cost}, have ${combat.funds}`);
  }

  combat.funds -= specification.cost;
  const structure = {
    id: `${type}-${combat.nextStructureId++}`,
    type,
    health: specification.health,
    maxHealth: specification.health,
    ...(specification.legionCapacity
      ? { legionCapacity: specification.legionCapacity }
      : {})
  };
  combat.structures.push(structure);
  refreshPeaceRating(combat);
  return structure;
}

function recruitLegion(combat, {
  fortId,
  infantry = 0,
  cavalry = 0,
  javelin = 0,
  name
} = {}) {
  assertCombat(combat);
  const fort = getStructure(combat, fortId);
  if (fort.type !== 'fort') throw new TypeError('Legions must be stationed at a fort');
  if (!combat.structures.some((structure) => structure.type === 'barracks')) {
    throw new Error('A barracks is required to recruit legions');
  }
  for (const [unit, count] of Object.entries({ infantry, cavalry, javelin })) {
    assertNonNegativeInteger(count, unit);
  }
  const totalUnits = infantry + cavalry + javelin;
  if (totalUnits === 0) throw new RangeError('A legion must contain at least one unit');
  const stationedUnits = combat.legions
    .filter((legion) => legion.fortId === fortId)
    .reduce((total, legion) => total + legion.size, 0);
  if (stationedUnits + totalUnits > fort.legionCapacity) {
    throw new RangeError('Fort legion capacity exceeded');
  }

  const cost = infantry * UNIT_TYPES.infantry.cost +
    cavalry * UNIT_TYPES.cavalry.cost +
    javelin * UNIT_TYPES.javelin.cost;
  if (combat.funds < cost) {
    throw new RangeError(`Insufficient funds: need ${cost}, have ${combat.funds}`);
  }

  combat.funds -= cost;
  const legion = {
    id: `legion-${combat.nextLegionId++}`,
    name: name || `Legion ${combat.nextLegionId - 1}`,
    fortId,
    units: { infantry, cavalry, javelin },
    size: totalUnits,
    order: 'defend',
    targetInvasionId: null
  };
  combat.legions.push(legion);
  refreshPeaceRating(combat);
  return legion;
}

function issueDefenseOrder(combat, legionId, order, targetInvasionId = null) {
  assertCombat(combat);
  if (!DEFENSE_ORDERS.includes(order)) {
    throw new RangeError(`Unsupported defense order: ${order}`);
  }
  const legion = getLegion(combat, legionId);
  if (targetInvasionId !== null) {
    const invasion = getInvasion(combat, targetInvasionId);
    if (invasion.status !== 'active') {
      throw new Error('Defense orders can only target an active invasion');
    }
  }
  legion.order = order;
  legion.targetInvasionId = targetInvasionId;
  refreshPeaceRating(combat);
  return legion;
}

function launchInvasion(combat, {
  infantry = 0,
  cavalry = 0,
  javelin = 0,
  arrivalDay = null
} = {}) {
  assertCombat(combat);
  for (const [unit, count] of Object.entries({ infantry, cavalry, javelin })) {
    assertNonNegativeInteger(count, unit);
  }
  if (arrivalDay !== null) assertNonNegativeInteger(arrivalDay, 'arrivalDay');
  const size = infantry + cavalry + javelin;
  if (size === 0) throw new RangeError('An invasion wave must contain at least one unit');
  const invasion = {
    id: `invasion-${combat.nextInvasionId++}`,
    wave: combat.invasions.length + 1,
    arrivalDay,
    units: { infantry, cavalry, javelin },
    size,
    strength: infantry * UNIT_TYPES.infantry.power +
      cavalry * UNIT_TYPES.cavalry.power +
      javelin * UNIT_TYPES.javelin.power,
    status: 'active',
    outcome: null
  };
  combat.invasions.push(invasion);
  refreshPeaceRating(combat);
  return invasion;
}

function getInvasionWarning(combat, currentDay) {
  assertCombat(combat);
  assertNonNegativeInteger(currentDay, 'currentDay');

  const invasion = combat.invasions
    .filter((item) => item.status === 'active' &&
      Number.isSafeInteger(item.arrivalDay) && item.arrivalDay >= currentDay)
    .reduce((nearest, item) =>
      !nearest || item.arrivalDay < nearest.arrivalDay ? item : nearest, null);
  if (!invasion) {
    return { daysRemaining: null, level: 'none', recommendedLegions: 0 };
  }

  const daysRemaining = invasion.arrivalDay - currentDay;
  const level = daysRemaining <= 2 ? 'imminent' :
    daysRemaining <= 6 ? 'alert' : 'watch';
  return {
    daysRemaining,
    level,
    recommendedLegions: Math.ceil(invasion.strength / 60)
  };
}

function resolveInvasion(combat, invasionId) {
  assertCombat(combat);
  const invasion = getInvasion(combat, invasionId);
  if (invasion.status !== 'active') {
    throw new Error(`Invasion ${invasionId} has already been resolved`);
  }

  const defenders = defensePower(combat, invasionId);
  const victory = defenders >= invasion.strength;
  const casualties = {};
  if (victory) {
    const lossRatio = invasion.strength === 0 ? 0 : Math.min(0.5, invasion.strength / (defenders * 4));
    for (const legion of combat.legions) {
      if (legion.order === 'hold' ||
          (legion.targetInvasionId && legion.targetInvasionId !== invasionId)) continue;
      const losses = Math.min(legion.size, Math.floor(legion.size * lossRatio));
      let remainingLosses = losses;
      for (const unit of ['infantry', 'javelin', 'cavalry']) {
        const lost = Math.min(legion.units[unit], remainingLosses);
        legion.units[unit] -= lost;
        legion.size -= lost;
        remainingLosses -= lost;
      }
      casualties[legion.id] = losses;
    }
  } else {
    const damage = Math.max(1, Math.ceil((invasion.strength - defenders) / 2));
    const target = combat.structures.find((structure) =>
      ['gate', 'wall', 'tower'].includes(structure.type) && structure.health > 0);
    if (target) target.health = Math.max(0, target.health - damage);
  }

  invasion.status = 'resolved';
  invasion.outcome = {
    result: victory ? 'defended' : 'breached',
    defenseStrength: defenders,
    casualties,
    damage: victory ? 0 : Math.max(1, Math.ceil((invasion.strength - defenders) / 2))
  };
  refreshPeaceRating(combat);
  return invasion.outcome;
}

function repairStructure(combat, structureId, amount) {
  assertCombat(combat);
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new RangeError('Repair amount must be a positive finite number');
  }
  const structure = getStructure(combat, structureId);
  const repaired = Math.min(amount, structure.maxHealth - structure.health);
  if (repaired === 0) return 0;
  const cost = Math.ceil(repaired * STRUCTURE_TYPES[structure.type].cost /
    structure.maxHealth);
  if (combat.funds < cost) {
    throw new RangeError(`Insufficient funds: need ${cost}, have ${combat.funds}`);
  }

  combat.funds -= cost;
  structure.health += repaired;
  refreshPeaceRating(combat);
  return repaired;
}

function getPeaceRating(combat) {
  assertCombat(combat);
  return refreshPeaceRating(combat);
}

module.exports = {
  UNIT_TYPES,
  STRUCTURE_TYPES,
  DEFENSE_ORDERS,
  createCombat,
  buildStructure,
  recruitLegion,
  issueDefenseOrder,
  launchInvasion,
  getInvasionWarning,
  resolveInvasion,
  repairStructure,
  getPeaceRating
};
