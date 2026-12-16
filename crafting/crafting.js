import { MARKET_KEY, currencies, names, loadMarket, saveMarket, directRates, money, fmt } from '../currency/market.js?v=4';
import { el, make, numberInput, fundingSelect, mountPrices, mountMarketRefresh } from '../currency/market-ui.js?v=4';
import { CRAFT_KEY, methods, loadCraft, saveCraft, evaluateMethod, rankMethods, chaosEquivalent } from './crafting-model.js?v=3';

let market = loadMarket();
let craft = loadCraft();
const labelName = id => currencies.find(c => c.id === id)?.name ?? id;
const chaosMoney = (cost, state = market) => money(chaosEquivalent(cost, state), 1);
// Static placeholders only. Known-weight suffix pool for an ordinary amulet ilvl 75.
// LazyPoe2 PoE2 1.0.0.4.3, 2026-12-16; unknown weights are excluded.
const poolExample = {
  "perfectAug": {
    "min": 70,
    "weight": 8450,
    "unknown": 1
  },
  "greaterAug": {
    "min": 44,
    "weight": 36700,
    "unknown": 4
  },
  "augmentation": {
    "min": 0,
    "weight": 89800,
    "unknown": 9
  },
  "chaos": {
    "min": 0,
    "weight": 89800,
    "unknown": 9
  },
  "greaterChaos": {
    "min": 35,
    "weight": 44500,
    "unknown": 6
  },
  "perfectChaos": {
    "min": 50,
    "weight": 27650,
    "unknown": 4
  }
};
const rows = new Map();
const update = patch => {
  if ((patch.rates || patch.prices) && !patch.quote && market.quote) patch.quote = { ...market.quote, edited: true };
  market = saveMarket(patch); render();
};
const changeCraft = () => { saveCraft(craft); render(); };
el('target-label').value = craft.label;
el('target-label').oninput = () => { craft.label = el('target-label').value; saveCraft(craft); };
el('target-weight').value = craft.target;
el('target-weight').oninput = () => { craft.target = el('target-weight').value; changeCraft(); };
fundingSelect(el('funding'), market, funding => update({ funding }));
const prices = mountPrices(el('craft-prices'), () => market, (id, index, value) => {
  const quotes = [...market.prices[id]]; quotes[index] = value;
  update({ prices: { ...market.prices, [id]: quotes } });
}, chaosMoney);
const feed = mountMarketRefresh(() => market, patch => {
  update(patch); prices.refresh(true);
});
for (const method of methods) {
  const tr = make('tr');
  const name = make('th', method.label); name.scope = 'row'; tr.append(name);
  if (method.ingredients.length > 1) name.append(make('small', '1 Annul + 1 Aug', 'cycle-recipe'));
  const fields = ['pool', 'factor', 'omen'].map((field, i) => {
    const td = make('td');
    const label = ['Peso total elegible', 'Tirada válida (%)', 'Omens por intento'][i];
    const input = numberInput(craft.rows[method.id][field], value => {
      craft.rows[method.id][field] = value; changeCraft();
    }, method.label + ' · ' + label, i === 0 ? { placeholder: String(poolExample[method.id].weight) } : i === 1 ? { max: 100 } : {});
    if (i === 0) {
      const hint = poolExample[method.id];
      input.title = 'Amulet ilvl 75, sufijos, nivel mínimo ' + hint.min + ': suma conocida; faltan ' + hint.unknown + ' pesos.';
    }
    td.append(input); tr.append(td); return input;
  });
  const outs = Array.from({ length: 6 }, () => {
    const td = make('td', '—');
    tr.append(td); return td;
  });
  const note = make('small', undefined, 'method-note');
  const rank = make('span', undefined, 'method-rank');
  name.prepend(rank);
  name.append(note);
  rows.set(method.id, { tr, fields, outs, note, rank });
  el('methods').append(tr);
}
const chance = p => p === null ? '—' : p * 100 < 0.0001 ? (p * 100).toExponential(2) + '%' : fmt(p * 100, 4) + '%';
const num = n => n === null ? '—' : fmt(n, 2);
function render() {
  feed.refresh();
  prices.refresh();
  el('market-status').textContent = directRates(market.rates)
    ? 'Los costes se calculan con tu moneda disponible (' + names[market.funding] + ') y se muestran en Chaos Orb (C).'
    : 'Ratios no válidos. Corrígelos en Currency Comparator.';
  const results = methods.map(method => ({ method, ...evaluateMethod(method, craft.target, craft.rows[method.id], market) }));
  const comparable = rankMethods(results);
  const top = comparable.slice(0, 2);
  const sameCost = (a, b) => Math.abs(a - b) <= Math.max(a, b) * 1e-10;
  const rankOf = index => index === 1 && sameCost(top[0].expected, top[1].expected) ? 1 : index + 1;
  for (const result of results) {
    const { tr, outs, note, fields, rank } = rows.get(result.method.id);
    const position = top.findIndex(r => r.method.id === result.method.id);
    tr.classList.toggle('winner', position === 0);
    tr.classList.toggle('runner-up', position === 1);
    rank.textContent = position < 0 ? '' : rankOf(position) + 'º';
    const alternative = Math.min(...comparable.filter(r => r.method.id !== result.method.id).map(r => r.expected));
    const breakEven = result.probability === null || !Number.isFinite(alternative) ? null : alternative * result.probability;
    const cells = [
      chance(result.probability), chaosMoney(result.cost), num(result.attempts),
      chaosMoney(result.expected), result.budget90 === null ? '—' : chaosMoney(result.budget90) + ' · ' + num(result.attempts90) + ' intentos',
      chaosMoney(breakEven)
    ];
    outs.forEach((td, i) => td.textContent = cells[i]);
    fields[0].setAttribute('aria-invalid', String(result.invalidPool));
    fields[1].setAttribute('aria-invalid', String(result.invalidFactor));
    fields[2].setAttribute('aria-invalid', String(result.invalidOmen));
    const notes = [];
    if (result.invalidPool) notes.push('Peso total inferior al objetivo.');
    if (result.invalidFactor) notes.push('Tirada válida: entre 0 y 100, superior a 0.');
    if (result.invalidOmen) notes.push('Omens: cantidad no negativa.');
    if (result.missing.length && directRates(market.rates)) notes.push('Sin precio: ' + result.missing.map(labelName).join(', '));
    note.textContent = notes.join(' ');
  }
  const summary = el('best-method');
  summary.replaceChildren();
  if (!top.length) {
    summary.append(make('h3', 'Top 2 · Menor coste medio en Chaos Orb'));
    summary.append(make('p', 'Introduce el peso objetivo, el pool de cada método y sus precios para ver los resultados.', 'muted'));
    return;
  }
  summary.append(make('h3', 'Top 2 · Menor coste medio en Chaos Orb'));
  const grid = make('div', undefined, 'rank-grid');
  top.forEach((result, index) => {
    const card = make('article', undefined, 'rank-card rank-' + (index + 1));
    card.append(make('div', rankOf(index) + 'º · ' + (index === 0 ? 'Menor coste' : rankOf(index) === 1 ? 'Empate' : 'Segunda mejor opción'), 'rank-label'));
    card.append(make('h4', result.method.label));
    card.append(make('strong', chaosMoney(result.expected), 'rank-cost'));
    card.append(make('span', 'Coste medio para conseguir el modificador', 'muted'));
    const metrics = make('div', undefined, 'rank-metrics');
    for (const [label, value] of [
      ['Probabilidad', chance(result.probability)],
      ['Intentos medios', num(result.attempts)],
      ['Presupuesto al 90%', chaosMoney(result.budget90)]
    ]) {
      const item = make('div', undefined, 'rank-metric');
      item.append(make('span', label, 'muted'), make('b', value));
      metrics.append(item);
    }
    card.append(metrics);
    grid.append(card);
  });
  summary.append(grid);
  if (top.length === 2 && top[0].expected > 0) {
    const delta = top[1].expected - top[0].expected;
    summary.append(make('p', sameCost(top[0].expected, top[1].expected) ? 'Las dos opciones tienen el mismo coste medio.' :
      'La primera opción ahorra ' + chaosMoney(delta) + ' (' + fmt(delta / top[1].expected * 100, 2) + '%) frente a la segunda.', 'rank-saving'));
  }
  summary.append(make('span', comparable.length + ' de ' + methods.length + ' métodos calculables. ' +
    (top.length === 1 ? 'Faltan datos válidos para una segunda opción.' : 'Los métodos sin peso o precio válido quedan fuera.'), 'muted'));
}
window.addEventListener('storage', event => {
  if (event.key === MARKET_KEY || event.key === null) {
    market = loadMarket(); el('funding').selectedIndex = market.funding; prices.refresh(true);
  }
  if (event.key === CRAFT_KEY || event.key === null) {
    craft = loadCraft();
    el('target-label').value = craft.label; el('target-weight').value = craft.target;
    for (const [id, { fields }] of rows) ['pool', 'factor', 'omen'].forEach((field, i) => fields[i].value = craft.rows[id][field]);
  }
  render();
});
render();

