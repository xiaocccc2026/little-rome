'use strict';

const ALERT_SEVERITIES = Object.freeze(['watch', 'warning', 'critical']);
const SEVERITY_ORDER = { critical: 0, warning: 1, watch: 2 };

const METRIC_RULES = [
  { field: 'treasury', category: 'treasury', id: 'treasury', direction: 'below',
    thresholds: [{ severity: 'critical', value: 0 }, { severity: 'warning', value: 500 }] },
  { field: 'monthlyBalance', category: 'monthly-balance', id: 'monthly-balance',
    direction: 'below',
    thresholds: [{ severity: 'critical', value: -500 }, { severity: 'warning', value: 0 }] },
  { field: 'unemploymentRate', category: 'unemployment', id: 'unemployment-rate',
    direction: 'above',
    thresholds: [
      { severity: 'critical', value: 0.2 },
      { severity: 'warning', value: 0.1 },
      { severity: 'watch', value: 0.05 }
    ] },
  { field: 'foodShortageRate', category: 'food-shortage', id: 'food-shortage-rate',
    direction: 'above',
    thresholds: [
      { severity: 'critical', value: 0.5 },
      { severity: 'warning', value: 0.25 },
      { severity: 'watch', value: 0 }
    ] },
  ...['water', 'safety', 'health', 'market', 'education', 'religion'].map((category) => ({
    field: `${category}CoverageRate`,
    category,
    id: `${category}-coverage`,
    direction: 'below',
    thresholds: [
      { severity: 'critical', value: 0.5 },
      { severity: 'warning', value: 0.75 },
      { severity: 'watch', value: 0.9 }
    ]
  }))
];

function validateMetrics(metrics) {
  if (!metrics || typeof metrics !== 'object' || Array.isArray(metrics)) {
    throw new TypeError('metrics must be an object');
  }

  for (const { field, direction } of METRIC_RULES) {
    const value = metrics[field];
    if (value === undefined) continue;
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new RangeError(`${field} must be a finite number`);
    }
    if (direction === 'above' && (value < 0 || value > 1)) {
      throw new RangeError(`${field} must be between 0 and 1`);
    }
    if (direction === 'below' && field.endsWith('CoverageRate') &&
        (value < 0 || value > 1)) {
      throw new RangeError(`${field} must be between 0 and 1`);
    }
  }
}

function matchesThreshold(value, threshold, direction) {
  return direction === 'below' ? value < threshold.value : value > threshold.value;
}

function buildAdvisorAlerts(metrics = {}) {
  validateMetrics(metrics);

  const alerts = [];
  for (const rule of METRIC_RULES) {
    const value = metrics[rule.field];
    if (value === undefined) continue;

    const threshold = rule.thresholds.find((candidate) =>
      matchesThreshold(value, candidate, rule.direction)
    );
    if (!threshold) continue;

    alerts.push({
      id: rule.id,
      category: rule.category,
      severity: threshold.severity,
      messageKey: `advisor.${rule.category}.${threshold.severity}`,
      value,
      threshold: threshold.value
    });
  }

  alerts.sort((left, right) =>
    SEVERITY_ORDER[left.severity] - SEVERITY_ORDER[right.severity] ||
    (left.category < right.category ? -1 : left.category > right.category ? 1 : 0) ||
    (left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
  );

  const summary = {
    total: alerts.length,
    watch: 0,
    warning: 0,
    critical: 0,
    highestSeverity: alerts.length === 0 ? 'none' : alerts[0].severity
  };
  for (const { severity } of alerts) summary[severity] += 1;

  return { alerts, summary };
}

module.exports = { ALERT_SEVERITIES, buildAdvisorAlerts };
