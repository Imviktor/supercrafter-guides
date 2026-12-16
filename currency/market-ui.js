import { currencies, names, cheapestPrice, money, directRates } from './market.js?v=4';
import { fetchSnapshot, snapshotPatch } from './market-feed.js?v=1';

// Market snapshot (Ex per unit), 16 Dec 2026 06:00 UTC, PoE2 MultiTool.
// Hints only: do not populate market state or participate in calculations.
const priceExampleEx = { annul: 28.5, augmentation: 0.14, greaterAug: 0.67, perfectAug: 31, chaos: 5.7, greaterChaos: 16, perfectChaos: 87.5, perfectTransmutation: 15 };
export const el = id => document.getElementById(id);
export function make(tag, text, className) {
  const e = document.createElement(tag);
  if (text !== undefined) e.textContent = text;
  if (className) e.className = className;
  return e;
}
export function numberInput(value, change, label, options = {}) {
  const input = make('input');
  input.type = 'number';
  input.min = String(options.min ?? 0);
  input.step = options.step ?? 'any';
  if (options.max !== undefined) input.max = String(options.max);
  if (options.placeholder) input.placeholder = options.placeholder;
  input.value = value ?? '';
  input.setAttribute('aria-label', label);
  input.oninput = () => change(input.value);
  return input;
}
export function fundingSelect(select, state, onChange) {
  select.replaceChildren(...names.map(name => make('option', name)));
  select.selectedIndex = state.funding;
  select.onchange = () => onChange(select.selectedIndex);
}
// Both pages use exactly these persisted price quotes, not separate copies.
export function mountPrices(body, getMarket, onChange, formatCost = (cost, market) => money(cost, market.funding)) {
  const outputs = new Map(), inputs = new Map();
  for (const currency of currencies) {
    const tr = make('tr');
    const th = make('th', currency.name);
    th.scope = 'row';
    tr.append(th);
    const fields = getMarket().prices[currency.id].map((value, i) => {
      const td = make('td');
      const input = numberInput(value, v => onChange(currency.id, i, v),
        currency.name + ' · precio unitario en ' + names[i], { placeholder: i === 0 && priceExampleEx[currency.id] !== undefined ? String(priceExampleEx[currency.id]) : '—' });
      td.append(input); tr.append(td); return input;
    });
    inputs.set(currency.id, fields);
    const output = make('td', '—', 'price-best');
    outputs.set(currency.id, output);
    tr.append(output); body.append(tr);
  }
  return {
    refresh(syncInputs = false) {
      const market = getMarket();
      for (const { id } of currencies) {
        if (syncInputs) inputs.get(id).forEach((input, i) => { input.value = market.prices[id][i]; });
        const price = cheapestPrice(market.prices[id], market.rates, market.funding);
        const output = outputs.get(id);
        output.textContent = price
          ? formatCost(price.cost, market) + ' · comprar en ' + price.sources.map(i => names[i]).join(' / ')
          : directRates(market.rates) ? 'Sin precio' : 'Ratios no válidos';
      }
    }
  };
}


// The refresh button runs on both pages and imports the same snapshot into localStorage.
export function mountMarketRefresh(getMarket, onImport) {
  const button = el('refresh-prices'), status = el('feed-status');
  const describe = () => {
    const quote = getMarket().quote;
    if (!quote) { status.textContent = 'Sin cotización importada. Los precios siguen siendo manuales.'; return; }
    const age = Math.max(0, Math.floor((Date.now() - Date.parse(quote.asOf)) / 60000));
    const date = new Date(quote.asOf).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
    const ageText = age >= 60 ? Math.floor(age / 60) + ' h ' + age % 60 + ' min' : age + ' min';
    const missing = quote.missing.map(id => currencies.find(c => c.id === id)?.name ?? id);
    status.textContent = 'PoE2Scout · ' + quote.league + ' · datos de ' + date + ' (hace ' + ageText + ').' +
      (age >= 120 ? ' ⚠ Datos de más de 2 horas.' : '') +
      (missing.length ? ' Sin actualizar: ' + missing.join(', ') + '.' : '') +
      (quote.edited ? ' Con ajustes manuales posteriores.' : '');
  };
  let busy = false;
  button.onclick = async () => {
    if (busy) return;
    busy = true; button.disabled = true;
    button.textContent = 'Cargando precios…';
    status.textContent = 'Consultando el último snapshot disponible…';
    try {
      const snapshot = await fetchSnapshot();
      onImport(snapshotPatch(snapshot, getMarket()));
      describe();
    } catch (error) {
      describe();
      status.textContent = 'No se han modificado los precios. ' +
        (error instanceof Error ? error.message : 'Error al consultar el mercado.') + ' ' + status.textContent;
    } finally {
      busy = false; button.disabled = false; button.textContent = 'Actualizar precios';
    }
  };
  describe();
  return { refresh: () => { if (!busy) describe(); } };
}
