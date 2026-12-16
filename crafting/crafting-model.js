import { validPositive, cheapestPrice, directRates } from '../currency/market.js';
// These are repeatable cost models, not simulations of in-game item states.
// Omen usage is optional and is charged only when the user enters a quantity.
export const methods = [
  { id: 'perfectAug', label: 'Annul + Perfect Aug', ingredients: ['annul', 'perfectAug'] },
  { id: 'greaterAug', label: 'Annul + Greater Aug', ingredients: ['annul', 'greaterAug'] },
  { id: 'augmentation', label: 'Annul + Aug', ingredients: ['annul', 'augmentation'] },
  { id: 'chaos', label: 'Chaos', ingredients: ['chaos'] },
  { id: 'greaterChaos', label: 'Greater Chaos', ingredients: ['greaterChaos'] },
  { id: 'perfectChaos', label: 'Perfect Chaos', ingredients: ['perfectChaos'] }
];
export const CRAFT_KEY = 'supercrafter-crafting-v1';
export function loadCraft(storage = globalThis.localStorage) {
  let saved = {};
  try { saved = JSON.parse(storage.getItem(CRAFT_KEY)) ?? {}; } catch {}
  return {
    target: saved.target ?? '',
    label: typeof saved.label === 'string' ? saved.label : '',
    rows: Object.fromEntries(methods.map(m => {
      const row = saved.rows?.[m.id] ?? {};
      return [m.id, { pool: row.pool ?? '', factor: row.factor ?? '100', omen: row.omen ?? '0' }];
    }))
  };
}
export function saveCraft(craft, storage = globalThis.localStorage) {
  try { storage.setItem(CRAFT_KEY, JSON.stringify(craft)); } catch {}
}
export function evaluateMethod(method, target, row, market) {
  const weight = validPositive(target), pool = validPositive(row.pool);
  const factor = validPositive(row.factor);
  const validPool = weight !== null && pool !== null && weight <= pool;
  const probability = validPool && factor !== null && factor <= 100 ? (weight / pool) * (factor / 100) : null;
  const p = probability !== null && probability > 0 ? probability : null;
  const attempts = p === null ? null : 1 / p;
  const attempts90 = p === null ? null : p === 1 ? 1 : Math.ceil(Math.log(0.1) / Math.log1p(-p));
  const omen = row.omen === '' ? 0 : Number(row.omen);
  const ingredients = method.ingredients.map(id => [id, 1]);
  if (Number.isFinite(omen) && omen > 0) ingredients.push(['omen', omen]);
  const missing = [];
  let cycle = 0;
  let cost = null;
  if (Number.isFinite(omen) && omen >= 0) {
    for (const [id, quantity] of ingredients) {
      const quote = cheapestPrice(market.prices[id], market.rates, market.funding);
      if (!quote) missing.push(id);
      else cycle += quote.cost * quantity;
    }
    if (!missing.length && Number.isFinite(cycle)) cost = cycle;
  }
  const finite = value => Number.isFinite(value) ? value : null;
  return {
    probability: p, attempts: finite(attempts), attempts90: finite(attempts90),
    cost, expected: cost === null || attempts === null ? null : finite(cost * attempts),
    budget90: cost === null || attempts90 === null ? null : finite(cost * attempts90),
    missing,
    invalidPool: weight !== null && pool !== null && weight > pool,
    invalidFactor: row.factor !== '' && (factor === null || factor > 100),
    invalidOmen: !Number.isFinite(omen) || omen < 0
  };
}

// Stable ordering also keeps tied methods in their original display order.
export function rankMethods(results) {
  return results.filter(r => Number.isFinite(r.expected) && r.expected >= 0)
    .sort((a, b) => a.expected - b.expected);
}

// Normalize the calculated funding-currency cost for presentation only.
// The Chaos -> funding rate expresses the equivalent cost in Chaos Orbs.
export function chaosEquivalent(cost, market) {
  if (!Number.isFinite(cost)) return null;
  const rate = directRates(market.rates)?.[1]?.[market.funding];
  const equivalent = cost * rate;
  return Number.isFinite(equivalent) ? equivalent : null;
}
