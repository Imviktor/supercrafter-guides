import { MARKET_KEY, currencies, names, loadMarket, saveMarket, directRates, money, fmt } from '../currency/market.js?v=4';
import { el, make, numberInput, fundingSelect, mountPrices, mountMarketRefresh } from '../currency/market-ui.js?v=3';
import { CRAFT_KEY, methods, loadCraft, saveCraft, evaluateMethod } from './crafting-model.js';

let market = loadMarket();
let craft = loadCraft();
const labelName = id => currencies.find(c => c.id === id)?.name ?? id;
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
});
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
  name.append(note);
  rows.set(method.id, { tr, fields, outs, note });
  el('methods').append(tr);
}
const chance = p => p === null ? '—' : p * 100 < 0.0001 ? (p * 100).toExponential(2) + '%' : fmt(p * 100, 4) + '%';
const num = n => n === null ? '—' : fmt(n, 2);
function render() {
  feed.refresh();
  prices.refresh();
  el('market-status').textContent = directRates(market.rates)
    ? 'Se usan los ratios guardados y el precio de compra más bajo en ' + names[market.funding] + '.'
    : 'Ratios no válidos. Corrígelos en Currency Comparator.';
  const results = methods.map(method => ({ method, ...evaluateMethod(method, craft.target, craft.rows[method.id], market) }));
  const comparable = results.filter(r => r.expected !== null);
  const best = Math.min(...comparable.map(r => r.expected));
  const winners = comparable.filter(r => Math.abs(r.expected - best) <= Math.max(r.expected, best) * 1e-10);
  const isWinner = id => winners.some(r => r.method.id === id);
  for (const result of results) {
    const { tr, outs, note, fields } = rows.get(result.method.id);
    tr.classList.toggle('winner', isWinner(result.method.id));
    const alternative = Math.min(...comparable.filter(r => r.method.id !== result.method.id).map(r => r.expected));
    const breakEven = result.probability === null || !Number.isFinite(alternative) ? null : alternative * result.probability;
    const cells = [
      chance(result.probability), money(result.cost, market.funding), num(result.attempts),
      money(result.expected, market.funding), result.budget90 === null ? '—' : money(result.budget90, market.funding) + ' · ' + num(result.attempts90) + ' intentos',
      money(breakEven, market.funding)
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
  if (!winners.length) {
    summary.textContent = 'Introduce los pesos y precios para comparar métodos.';
    return;
  }
  summary.append(make('span', comparable.length === 1 ? 'Método calculado' : 'Menor coste medio', 'muted'));
  summary.append(make('strong', winners.map(r => r.method.label).join(' / ') + ' · ' + money(best, market.funding)));
  summary.append(make('span', comparable.length + ' de ' + methods.length + ' métodos calculables. Los que no tienen peso o precio válido quedan fuera.', 'muted'));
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

