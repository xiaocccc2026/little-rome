'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { ALERT_SEVERITIES, buildAdvisorAlerts } = require('../src/advisor');

test('exports frozen alert severities in ascending urgency', () => {
  assert.deepEqual(ALERT_SEVERITIES, ['watch', 'warning', 'critical']);
  assert.equal(Object.isFrozen(ALERT_SEVERITIES), true);
});

test('financial alerts use strict treasury and monthly balance thresholds', () => {
  const { alerts } = buildAdvisorAlerts({
    treasury: -1,
    monthlyBalance: -501
  });

  assert.deepEqual(alerts.map(({ id, severity, threshold }) => [id, severity, threshold]), [
    ['monthly-balance', 'critical', -500],
    ['treasury', 'critical', 0]
  ]);
  assert.deepEqual(buildAdvisorAlerts({
    treasury: 500,
    monthlyBalance: 0
  }).alerts, []);
  assert.deepEqual(buildAdvisorAlerts({
    treasury: 0,
    monthlyBalance: -500
  }).alerts.map(({ severity }) => severity), ['warning', 'warning']);
  assert.deepEqual(buildAdvisorAlerts({
    treasury: 499,
    monthlyBalance: -1
  }).alerts.map(({ severity }) => severity), ['warning', 'warning']);
});

test('unemployment and food shortage rates honor all strict boundaries', () => {
  assert.deepEqual(buildAdvisorAlerts({
    unemploymentRate: 0.05,
    foodShortageRate: 0
  }).alerts, []);
  assert.deepEqual(buildAdvisorAlerts({
    unemploymentRate: 0.051,
    foodShortageRate: 0.01
  }).alerts.map(({ severity }) => severity), ['watch', 'watch']);
  assert.deepEqual(buildAdvisorAlerts({
    unemploymentRate: 0.1,
    foodShortageRate: 0.25
  }).alerts.map(({ severity }) => severity), ['watch', 'watch']);
  assert.deepEqual(buildAdvisorAlerts({
    unemploymentRate: 0.101,
    foodShortageRate: 0.251
  }).alerts.map(({ severity }) => severity), ['warning', 'warning']);
  assert.deepEqual(buildAdvisorAlerts({
    unemploymentRate: 0.2,
    foodShortageRate: 0.5
  }).alerts.map(({ severity }) => severity), ['warning', 'warning']);
  assert.deepEqual(buildAdvisorAlerts({
    unemploymentRate: 0.201,
    foodShortageRate: 0.501
  }).alerts.map(({ severity }) => severity), ['critical', 'critical']);
});

test('coverage rates share thresholds across coverage categories', () => {
  const alerts = buildAdvisorAlerts({
    waterCoverageRate: 0.49,
    safetyCoverageRate: 0.5,
    healthCoverageRate: 0.74,
    marketCoverageRate: 0.75,
    educationCoverageRate: 0.89,
    religionCoverageRate: 0.9
  }).alerts;

  assert.deepEqual(alerts.map(({ category, severity }) => [category, severity]), [
    ['water', 'critical'],
    ['health', 'warning'],
    ['safety', 'warning'],
    ['education', 'watch'],
    ['market', 'watch']
  ]);
});

test('alerts include stable ids, category message keys, values, and thresholds', () => {
  assert.deepEqual(buildAdvisorAlerts({ unemploymentRate: 0.15 }).alerts, [{
    id: 'unemployment-rate',
    category: 'unemployment',
    severity: 'warning',
    messageKey: 'advisor.unemployment.warning',
    value: 0.15,
    threshold: 0.1
  }]);
});

test('alerts and summary sort by severity then category and id', () => {
  const { alerts, summary } = buildAdvisorAlerts({
    waterCoverageRate: 0.4,
    treasury: 100,
    monthlyBalance: -5,
    unemploymentRate: 0.06
  });

  assert.deepEqual(alerts.map(({ category, severity }) => [category, severity]), [
    ['water', 'critical'],
    ['monthly-balance', 'warning'],
    ['treasury', 'warning'],
    ['unemployment', 'watch']
  ]);
  assert.deepEqual(summary, {
    total: 4,
    watch: 1,
    warning: 2,
    critical: 1,
    highestSeverity: 'critical'
  });
});

test('healthy and absent metrics return no alerts with none as highest severity', () => {
  assert.deepEqual(buildAdvisorAlerts(), {
    alerts: [],
    summary: { total: 0, watch: 0, warning: 0, critical: 0, highestSeverity: 'none' }
  });
  assert.equal(buildAdvisorAlerts({
    treasury: 500,
    monthlyBalance: 0,
    unemploymentRate: 0.05,
    foodShortageRate: 0,
    waterCoverageRate: 1,
    safetyCoverageRate: 1,
    healthCoverageRate: 1,
    marketCoverageRate: 1,
    educationCoverageRate: 1,
    religionCoverageRate: 1
  }).summary.total, 0);
});

test('unknown metrics are ignored for forward compatibility', () => {
  assert.deepEqual(buildAdvisorAlerts({ futureMetric: NaN, treasury: 500 }).alerts, []);
});

test('known values must be finite numbers and rates must be between zero and one', () => {
  for (const invalid of [NaN, Infinity, -Infinity, '10', null]) {
    assert.throws(() => buildAdvisorAlerts({ treasury: invalid }), /finite number/);
    assert.throws(() => buildAdvisorAlerts({ waterCoverageRate: invalid }), /finite number/);
  }
  for (const invalid of [-0.01, 1.01]) {
    assert.throws(() => buildAdvisorAlerts({ unemploymentRate: invalid }), /between 0 and 1/);
    assert.throws(() => buildAdvisorAlerts({ foodShortageRate: invalid }), /between 0 and 1/);
    assert.throws(() => buildAdvisorAlerts({ marketCoverageRate: invalid }), /between 0 and 1/);
  }
});

test('requires metrics to be an object', () => {
  for (const invalid of [null, [], 1, 'metrics']) {
    assert.throws(() => buildAdvisorAlerts(invalid), /metrics must be an object/);
  }
});

test('does not mutate the metrics input', () => {
  const metrics = { treasury: -10, waterCoverageRate: 0.4, futureMetric: true };
  const before = structuredClone(metrics);

  buildAdvisorAlerts(metrics);

  assert.deepEqual(metrics, before);
});
