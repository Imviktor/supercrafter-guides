import { currencies, validPositive } from './market.js?v=4';

export const SNAPSHOT_URL = 'https://raw.githubusercontent.com/Imviktor/supercrafter-guides/market-data/market-snapshot.json';
export const feedIds = currencies.filter(c => c.id !== 'omen').map(c => c.id);

export function snapshotPatch(snapshot, market, now = Date.now()) {
  const asOf = Date.parse(snapshot?.asOf);
  if (snapshot?.version !== 1 || snapshot.source !== 'PoE2Scout' ||
      typeof snapshot.league !== 'string' || !snapshot.league.trim() ||
      !Number.isFinite(asOf) || asOf > now + 5 * 60_000) {
    throw new Error('La fuente no ha devuelto una cotización válida.');
  }
  if (market.quote?.league === snapshot.league && Date.parse(market.quote.asOf) > asOf) {
    throw new Error('La cotización disponible es anterior a la que ya tienes.');
  }
  const chaos = validPositive(snapshot.pricesEx?.chaos);
  const divine = validPositive(snapshot.divineEx);
  if (chaos === null || divine === null) throw new Error('Faltan los ratios principales.');
  const prices = { ...market.prices };
  const missing = [];
  for (const id of feedIds) {
    const value = validPositive(snapshot.pricesEx?.[id]);
    if (value === null) { missing.push(id); continue; }
    // Reference estimates in Ex, not three separate purchase offers.
    // Replace old alternative quotes for updated currencies to avoid mixing dates.
    prices[id] = id === 'chaos' ? ['', '1', ''] : [String(value), '', ''];
  }
  const chaosPerDivine = divine / chaos;
  if (!Number.isFinite(chaosPerDivine)) throw new Error('Ratio Divine/Chaos no válido.');
  return {
    rates: [chaos, chaos, divine, divine, chaosPerDivine, chaosPerDivine],
    prices,
    quote: { source: snapshot.source, league: snapshot.league, asOf: new Date(asOf).toISOString(),
      missing, edited: false }
  };
}

export async function fetchSnapshot(fetcher = globalThis.fetch) {
  const response = await fetcher(SNAPSHOT_URL, {
    signal: AbortSignal.timeout(15000), headers: { Accept: 'application/json' }
  });
  if (!response.ok) throw new Error('No se pudo consultar la fuente (HTTP ' + response.status + ').');
  return response.json();
}
