export const MARKET_KEY = 'supercrafter-currency-v1';
export const names = ['Exalted', 'Chaos', 'Divine'];
export const symbols = ['Ex', 'C', 'D'];
export const rateLabels = [
  'Exalted → Chaos · Ex por C', 'Chaos → Exalted · Ex por C',
  'Exalted → Divine · Ex por D', 'Divine → Exalted · Ex por D',
  'Chaos → Divine · C por D', 'Divine → Chaos · C por D'
];
export const currencies = [
  { id: 'annul', name: 'Orb of Annulment' },
  { id: 'augmentation', name: 'Orb of Augmentation' },
  { id: 'greaterAug', name: 'Greater Orb of Augmentation' },
  { id: 'perfectAug', name: 'Perfect Orb of Augmentation' },
  { id: 'chaos', name: 'Chaos Orb', initial: ['', '1', ''] },
  { id: 'greaterChaos', name: 'Greater Chaos Orb' },
  { id: 'perfectChaos', name: 'Perfect Chaos Orb' },
  { id: 'perfectTransmutation', name: 'Perfect Orb of Transmutation' },
  { id: 'omen', name: 'Omen (opcional)' }
];

const defaults = {
  rates: [5.81, 6, 115, 116, 21, 21],
  funding: 0,
  offers: [['', '1'], ['', '1'], ['', '1']]
};
const triple = x => Array.isArray(x) && x.length === 3;
export function defaultPrices() {
  return Object.fromEntries(currencies.map(c => [c.id, [...(c.initial ?? ['', '', ''])]]));
}
export function normalizeMarket(saved) {
  const values = saved && typeof saved === 'object' ? saved : {};
  const prices = defaultPrices();
  for (const { id } of currencies) {
    if (triple(values.prices?.[id])) prices[id] = [...values.prices[id]];
  }
  return {
    rates: Array.isArray(values.rates) && values.rates.length === 6 ? [...values.rates] : [...defaults.rates],
    funding: [0, 1, 2].includes(values.funding) ? values.funding : defaults.funding,
    offers: Array.isArray(values.offers) && values.offers.length === 3 && values.offers.every(x => Array.isArray(x) && x.length === 2)
      ? values.offers.map(x => [...x]) : defaults.offers.map(x => [...x]),
    prices,
    quote: values.quote?.source === 'PoE2Scout' && typeof values.quote.league === 'string' &&
      Number.isFinite(Date.parse(values.quote.asOf))
      ? { source: values.quote.source, league: values.quote.league, asOf: values.quote.asOf,
          missing: Array.isArray(values.quote.missing) ? values.quote.missing.filter(id => currencies.some(c => c.id === id)) : [],
          edited: values.quote.edited === true }
      : null
  };
}
export function loadMarket(storage = globalThis.localStorage) {
  try { return normalizeMarket(JSON.parse(storage.getItem(MARKET_KEY))); }
  catch { return normalizeMarket(); }
}
export function saveMarket(patch, storage = globalThis.localStorage) {
  const next = normalizeMarket({ ...loadMarket(storage), ...patch });
  try { storage.setItem(MARKET_KEY, JSON.stringify(next)); } catch {}
  return next;
}
export function validPositive(value) {
  if (value === '' || value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}
export function directRates(rates) {
  const r = rates.map(validPositive);
  if (r.length !== 6 || r.some(x => x === null)) return null;
  return [[1, r[0], r[2]], [1 / r[1], 1, r[4]], [1 / r[3], 1 / r[5], 1]];
}
export function cheapestPrice(quotes, rates, funding) {
  const conversion = directRates(rates);
  if (!conversion || !quotes || !conversion[funding]) return null;
  const costs = quotes.map((quote, index) => {
    const n = validPositive(quote);
    return n === null ? Infinity : n * conversion[funding][index];
  });
  const cost = Math.min(...costs);
  if (!Number.isFinite(cost)) return null;
  const sources = costs.flatMap((v, i) => Math.abs(v - cost) <= Math.max(v, cost) * 1e-10 && Number.isFinite(v) ? [i] : []);
  return { cost, sources };
}
export const fmt = (n, digits = 4) => Number.isFinite(n)
  ? n.toLocaleString('es-ES', { maximumFractionDigits: digits })
  : '—';
export function money(n, funding) {
  if (!Number.isFinite(n)) return '—';
  return (n > 0 && n < 0.0001 ? n.toExponential(2) : fmt(n)) + ' ' + symbols[funding];
}
