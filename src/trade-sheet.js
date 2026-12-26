// The trade sheet (#42): one row a good, what the next ship would do with
// it, and what that comes to. Plain DOM; the rules are in src/harbour.js.
import { RATIONS_PER_SACK, shipAt, tradePlan } from './harbour.js';
import { ROUTES, ROUTE_IDS, routeCost, routePlan } from './neighbours.js';
import { createRouteMap } from './route-map.js';
import { GOODS } from './trade.js';
import { SHELVES } from './warehouse-stock.js';

export function createTradeSheet({ sheet, city, t, fill, onChange, onRoute, onPave }) {
  const element = (tag, className, parent) => {
    const made = document.createElement(tag);
    if (className) made.className = className;
    parent.append(made);
    return made;
  };
  const heading = element('div', 'panel-heading', sheet);
  const title = element('h2', '', heading);
  title.id = 'trade-title';
  const closeButton = element('button', '', heading);
  closeButton.type = 'button';
  closeButton.id = 'trade-close';
  closeButton.textContent = '×';
  const status = element('p', 'trade-status', sheet);

  const change = (good, changes) => {
    Object.assign(city.harbour.orders[good], changes);
    render();
    onChange();
  };
  const rows = Object.entries(GOODS).map(([good, { way, quota, step, keep }]) => {
    const row = element('div', 'trade-row', sheet);
    row.dataset.good = good;
    const name = element('strong', '', row);
    const facts = element('span', 'trade-facts', row);
    const choice = element('select', '', row);
    for (const value of ['off', way]) element('option', '', choice).value = value;
    choice.addEventListener('change', () => change(good, { on: choice.value !== 'off' }));
    const stepper = element('span', 'trade-stepper', row);
    const stepButton = (text, direction) => {
      const button = element('button', '', stepper);
      button.type = 'button';
      button.textContent = text;
      button.addEventListener('click', () => change(good, {
        amount: Math.max(step, Math.min(quota, city.harbour.orders[good].amount + direction * step))
      }));
      return button;
    };
    const less = stepButton('−', -1);
    const amount = element('output', '', stepper);
    const more = stepButton('+', 1);
    const result = element('span', 'trade-result', row);
    // How much the ship must leave for the houses (#53).
    const keeping = keep === undefined ? null : element('label', 'trade-keep', row);
    const keepWords = keeping && element('span', '', keeping);
    const keepChoice = keeping && element('select', '', keeping);
    for (let left = 0; keeping && left <= SHELVES[good]; left += 5) element('option', '', keepChoice).value = left;
    keepChoice?.addEventListener('change', () => change(good, { keep: Number(keepChoice.value) }));
    // Wheat alone: let the ship buy by itself when the food runs low
    // (#179). Off unless the player turns it on here or taps the warning.
    const auto = good === 'wheat' ? element('label', 'trade-auto', row) : null;
    const autoBox = auto && element('input', '', auto);
    if (autoBox) autoBox.type = 'checkbox';
    const autoWords = auto && element('span', '', auto);
    autoBox?.addEventListener('change', () => {
      city.harbour.autoWheat = autoBox.checked;
      render();
      onChange();
    });
    return { good, step, name, facts, choice, less, amount, more, result, keepWords, keepChoice, autoBox, autoWords };
  });
  const total = element('p', 'trade-total', sheet);
  const last = element('p', 'trade-last', sheet);

  // The towns down the road (#106).
  const townsTitle = element('h3', 'trade-towns', sheet);
  const map = createRouteMap({ parent: sheet, t });
  const towns = ROUTE_IDS.map((id) => {
    const row = element('div', 'trade-town', sheet);
    row.dataset.town = id;
    const name = element('strong', '', row);
    const result = element('span', 'trade-result', row);
    const facts = element('span', 'trade-facts', row);
    const button = element('button', '', row);
    button.type = 'button';
    button.addEventListener('click', () => { onRoute(id); render(); });
    const pave = element('button', 'trade-pave', row);
    pave.type = 'button';
    pave.addEventListener('click', () => { onPave(id); render(); });
    return { id, name, result, facts, button, pave };
  });

  const signed = (value) => (value > 0 ? `+${value}` : String(value));

  function render() {
    if (sheet.hidden) return;
    title.textContent = t('trade');
    closeButton.setAttribute('aria-label', t('close'));
    const { phase, days } = shipAt(city);
    status.textContent = fill(phase === 'docked' ? 'shipDocked' : 'shipComing', { days });
    const plan = tradePlan(city);
    rows.forEach(({ good, step, name, facts, choice, less, amount, more, result, keepWords, keepChoice, autoBox, autoWords }, index) => {
      const { way, price, quota, on, wanted, amount: moving, value, limit } = plan.rows[index];
      const order = city.harbour.orders[good];
      const label = t(`good_${good}`);
      name.textContent = label;
      const stock = good === 'wheat' ? Math.floor(city.foodStock / RATIONS_PER_SACK) : Math.floor(city.stock[good]);
      facts.textContent = fill('tradeFacts', { stock, price, quota })
        + (good === 'wheat' ? ` · ${fill('sackHolds', { rations: RATIONS_PER_SACK })}` : '');
      choice.setAttribute('aria-label', label);
      for (const option of choice.options) option.textContent = t(`trade_${option.value}`);
      choice.value = on ? way : 'off';
      amount.textContent = order.amount;
      less.setAttribute('aria-label', fill('tradeLess', { good: label }));
      more.setAttribute('aria-label', fill('tradeMore', { good: label }));
      less.disabled = !on || order.amount <= step;
      more.disabled = !on || order.amount >= quota;
      if (keepChoice) {
        keepWords.textContent = t('tradeKeep');
        for (const option of keepChoice.options) option.textContent = option.value;
        keepChoice.value = order.keep;
      }
      if (autoBox) {
        autoWords.textContent = t('tradeAutoWheat');
        autoBox.checked = Boolean(city.harbour.autoWheat);
      }
      result.classList.toggle('short', Boolean(limit));
      result.textContent = !wanted ? '—'
        : limit ? fill(`tradeLimit_${limit}`, { amount: moving })
          : signed(way === 'sell' ? value : -value);
    });
    total.textContent = fill('tradeTotal', { income: plan.income, spending: plan.spending, net: signed(plan.net) });
    last.textContent = city.harbour.last ? fill('tradeLast', { net: signed(city.harbour.last.net) }) : t('tradeNoLast');
    renderTowns();
  }

  function renderTowns() {
    townsTitle.textContent = t('towns');
    const plan = routePlan(city);
    map.render(city.routes.towns);
    for (const { id, name, result, facts, button, pave } of towns) {
      const { good, price } = ROUTES[id];
      const { way, open, on, quota, amount, value } = plan.find((row) => row.id === id);
      const { cost, left } = routeCost(city, id);
      name.textContent = t(`town_${id}`);
      facts.textContent = fill(`townFacts_${way}`, { good: t(`good_${good}`), price, quota });
      result.textContent = !open || !on ? '' : amount ? signed(value) : '—';
      button.textContent = open ? t(on ? 'townStop' : 'townStart') : fill('townOpen', { cost: cost.toLocaleString(document.documentElement.lang) });
      button.disabled = !open && left > 0;
      button.setAttribute('aria-label', `${t(`town_${id}`)}: ${button.textContent}`);
      pave.hidden = !open || city.routes.towns[id].paved;
      pave.textContent = fill('townPave', { cost: cost.toLocaleString(document.documentElement.lang) });
      pave.disabled = left > 0;
      pave.setAttribute('aria-label', `${t(`town_${id}`)}: ${pave.textContent}`);
    }
  }

  const close = () => { sheet.hidden = true; };
  closeButton.addEventListener('click', close);
  return {
    // `town` is the neighbour the advisor speaks of.
    open(town = null) {
      sheet.hidden = false;
      render();
      const row = towns.find(({ id }) => id === town);
      if (row) {
        townsTitle.scrollIntoView({ block: 'start' });
        row.button.focus({ preventScroll: true });
      }
    },
    close,
    render
  };
}
