const ROAD_MONTHLY_MAINTENANCE = 0.1;

function assertObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
}

function assertFiniteNumber(value, name) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new TypeError(`${name} must be a finite number`);
  }
}

function assertNonNegative(value, name) {
  assertFiniteNumber(value, name);
  if (value < 0) {
    throw new RangeError(`${name} must be non-negative`);
  }
}

function sumAmounts(amounts, name) {
  if (!Array.isArray(amounts)) {
    throw new TypeError(`${name} must be an array`);
  }
  const total = amounts.reduce((sum, amount, index) => {
    assertNonNegative(amount, `${name}[${index}]`);
    return sum + amount;
  }, 0);
  assertFiniteNumber(total, `${name} total`);
  return total;
}

function settleMonth({
  balance,
  deficitMonths = 0,
  taxRate,
  residences = [],
  trade = {},
  maintenance = {}
} = {}) {
  assertFiniteNumber(balance, 'balance');
  if (!Number.isInteger(deficitMonths) || deficitMonths < 0) {
    throw new RangeError('deficitMonths must be a non-negative integer');
  }
  assertFiniteNumber(taxRate, 'taxRate');
  if (taxRate < 0 || taxRate > 25) {
    throw new RangeError('taxRate must be between 0 and 25 percent');
  }
  if (!Array.isArray(residences)) {
    throw new TypeError('residences must be an array');
  }
  assertObject(trade, 'trade');
  assertObject(maintenance, 'maintenance');

  const taxablePopulation = residences.reduce((total, residence, index) => {
    assertObject(residence, `residences[${index}]`);
    if (!Number.isInteger(residence.level) || residence.level < 1 || residence.level > 20) {
      throw new RangeError(`residences[${index}].level must be an integer from 1 to 20`);
    }
    if (!Number.isInteger(residence.population) || residence.population < 0) {
      throw new RangeError(`residences[${index}].population must be a non-negative integer`);
    }
    // A noble villa pays three tenths more (#175).
    const bonus = residence.taxBonus ?? 1;
    assertFiniteNumber(bonus, `residences[${index}].taxBonus`);
    if (bonus < 0) throw new RangeError(`residences[${index}].taxBonus must be non-negative`);
    return total + residence.level * residence.population * bonus;
  }, 0);
  assertFiniteNumber(taxablePopulation, 'taxablePopulation');
  const taxRevenue = taxablePopulation * taxRate / 100;
  assertFiniteNumber(taxRevenue, 'taxRevenue');

  const imports = sumAmounts(trade.imports ?? [], 'trade.imports');
  const exports = sumAmounts(trade.exports ?? [], 'trade.exports');
  const tradeBalance = exports - imports;
  const roadCount = maintenance.roadCount ?? 0;
  assertNonNegative(roadCount, 'maintenance.roadCount');
  const roadCost = roadCount * ROAD_MONTHLY_MAINTENANCE;
  const publicBuildingCosts = sumAmounts(
    (maintenance.publicBuildings ?? []).map((building, index) => {
      assertObject(building, `maintenance.publicBuildings[${index}]`);
      return building.monthlyMaintenance;
    }),
    'maintenance.publicBuildings'
  );
  const waterSupplyCost = maintenance.waterSupply ?? 0;
  assertNonNegative(waterSupplyCost, 'maintenance.waterSupply');
  const share = maintenance.share ?? 1; // an engineer about town saves some of it (#114)
  assertNonNegative(share, 'maintenance.share');
  const totalMaintenance = (roadCost + publicBuildingCosts + waterSupplyCost) * share;
  assertFiniteNumber(totalMaintenance, 'maintenance total');

  const netIncome = taxRevenue + tradeBalance - totalMaintenance;
  const nextBalance = balance + netIncome;
  assertFiniteNumber(netIncome, 'netIncome');
  assertFiniteNumber(nextBalance, 'balance after settlement');

  return {
    taxRevenue,
    imports,
    exports,
    tradeBalance,
    maintenance: totalMaintenance,
    netIncome,
    balance: nextBalance,
    deficitMonths: nextBalance < 0 ? deficitMonths + 1 : 0
  };
}

export { ROAD_MONTHLY_MAINTENANCE, settleMonth };
