import { MARKET_KEY, names, rateLabels, loadMarket, saveMarket, directRates, validPositive, fmt } from './market.js?v=4';
import { el, make, numberInput, fundingSelect, mountPrices, mountMarketRefresh } from './market-ui.js?v=3';

let state = loadMarket();
const rateInputs = [], offerInputs = [], outputs = [];
function update(patch) {
  if ((patch.rates || patch.prices) && !patch.quote && state.quote) patch.quote = { ...state.quote, edited: true };
  state = saveMarket(patch);
  calculate();
}
rateLabels.forEach((label, i) => {
  const l = make('label', label);
  const input = numberInput(state.rates[i], v => {
    const rates = [...state.rates]; rates[i] = v; update({ rates });
  }, label);
  rateInputs.push(input); l.append(input); el('rates').append(l);
});
names.forEach((name, i) => {
  const div = make('div', undefined, 'currency-offer');
  div.append(make('h3', name));
  const price = make('label', 'Precio del lote'), qty = make('label', 'Cantidad de objetos');
  const inputs = [price, qty].map((label, field) => {
    const input = numberInput(state.offers[i][field], v => {
      const offers = state.offers.map(o => [...o]); offers[i][field] = v; update({ offers });
    }, name + ' ' + (field === 0 ? 'precio' : 'cantidad'));
    label.append(input); return input;
  });
  offerInputs.push(inputs);
  const out = make('div'); outputs.push(out);
  div.append(price, qty, out); el('offers').append(div);
});
fundingSelect(el('funding'), state, funding => update({ funding }));
const prices = mountPrices(el('craft-prices'), () => state, (id, index, value) => {
  const quotes = [...state.prices[id]]; quotes[index] = value;
  update({ prices: { ...state.prices, [id]: quotes } });
});
const feed = mountMarketRefresh(() => state, patch => {
  update(patch);
  rateInputs.forEach((input, i) => { input.value = state.rates[i]; });
  prices.refresh(true);
});
function calculate() {
  feed.refresh();
  const conversion = directRates(state.rates), result = el('result');
  result.replaceChildren();
  outputs.forEach(o => o.textContent = '');
  prices.refresh();
  if (!conversion) { result.textContent = 'Introduce seis ratios positivos.'; return; }
  const costs = state.offers.map(([p, q], i) => {
    const price = validPositive(p), qty = validPositive(q);
    return price !== null && qty !== null ? price / qty * conversion[state.funding][i] : Infinity;
  });
  const unit = names[state.funding], best = Math.min(...costs);
  costs.forEach((cost, i) => {
    if (Number.isFinite(cost)) outputs[i].textContent = fmt(cost) + ' ' + unit + ' / objeto';
  });
  if (!Number.isFinite(best)) { result.textContent = 'Introduce al menos una oferta válida.'; return; }
  const winners = names.filter((_, i) => Math.abs(costs[i] - best) < 1e-9);
  result.append(make('p', 'Comprar en ' + winners.join(' / ') + ' · ' + fmt(best) + ' ' + unit + ' / objeto', 'currency-result'));
  costs.forEach((cost, i) => {
    if (Number.isFinite(cost) && cost > best + 1e-9)
      result.append(make('p', 'Ahorro frente a ' + names[i] + ': ' + fmt(cost - best) + ' ' + unit + ' (' + fmt((1 - best / cost) * 100) + '%)'));
  });
  result.append(make('p', 'Estimación por intercambio directo, sin redondeo a lotes enteros ni comisiones.'));
}
window.addEventListener('storage', event => {
  if (event.key !== MARKET_KEY && event.key !== null) return;
  state = loadMarket();
  rateInputs.forEach((input, i) => input.value = state.rates[i]);
  offerInputs.forEach((inputs, i) => inputs.forEach((input, j) => input.value = state.offers[i][j]));
  el('funding').selectedIndex = state.funding;
  prices.refresh(true);
  calculate();
});
calculate();

