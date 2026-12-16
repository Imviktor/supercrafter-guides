// PoE2Scout's public API provides the GGG exchange aggregates, including hourly timestamps.
// https://api.poe2scout.com/swagger/index.html
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const API = 'https://api.poe2scout.com/poe2';
const ids = {
  annul: 'annul', augmentation: 'aug', greaterAug: 'greater-orb-of-augmentation',
  perfectAug: 'perfect-orb-of-augmentation', chaos: 'chaos',
  greaterChaos: 'greater-chaos-orb', perfectChaos: 'perfect-chaos-orb',
  perfectTransmutation: 'perfect-orb-of-transmutation'
};
const isPrice = value => typeof value === 'number' && Number.isFinite(value) && value > 0;
async function get(path) {
  const response = await fetch(API + path, {
    headers: { Accept: 'application/json', 'User-Agent': 'SuperCrafter Guides (https://github.com/Imviktor/supercrafter-guides)' },
    signal: AbortSignal.timeout(25000)
  });
  if (!response.ok) throw new Error('PoE2Scout: HTTP ' + response.status + ' on ' + path);
  return response.json();
}

export function buildSnapshot(league, category) {
  if (!Array.isArray(category?.Items) || typeof league !== 'string' || !league) throw new Error('Invalid data');
  const items = new Map(category.Items.map(item => [item.ApiId, item]));
  const logs = id => (items.get(id)?.PriceLogs ?? []).filter(log =>
    log && isPrice(log.Price) && Number.isFinite(Date.parse(log.Time)) && log.Quantity > 0);
  // Use the newest common hour that has all three reference currencies.
  const divine = logs('divine');
  const chaos = logs('chaos');
  const exalted = logs('exalted');
  const times = list => new Set(list.map(log => Date.parse(log.Time)));
  const chaosTimes = times(chaos), exaltedTimes = times(exalted);
  const asOf = Math.max(...divine.map(log => Date.parse(log.Time)).filter(t => chaosTimes.has(t) && exaltedTimes.has(t)));
  if (!Number.isFinite(asOf) || asOf > Date.now() + 300000) throw new Error('No consistent hourly price data');
  const price = id => logs(id).find(log => Date.parse(log.Time) === asOf)?.Price;
  if (price('exalted') !== 1) throw new Error('Unexpected base currency');
  const pricesEx = {};
  for (const [id, apiId] of Object.entries(ids)) {
    const value = price(apiId);
    if (isPrice(value)) pricesEx[id] = value;
  }
  return { version: 1, source: 'PoE2Scout', league, asOf: new Date(asOf).toISOString(),
    divineEx: price('divine'), pricesEx };
}

async function main() {
  const leagues = await get('/Leagues');
  // Select the current softcore challenge league rather than requiring a hard-coded league name.
  const league = leagues.find(l => l.IsCurrent && !/^(?:HC|Hardcore|SSF)\b/i.test(l.Value));
  if (!league?.Value) throw new Error('No current softcore league');
  const category = await get('/Leagues/' + encodeURIComponent(league.Value) +
    '/Currencies/ByCategory?category=currency&perPage=100&dataPoints=7&frequencyHours=1&referenceCurrency=exalted');
  const snapshot = buildSnapshot(league.Value, category);
  await writeFile(process.argv[2] ?? 'market-snapshot.json', JSON.stringify(snapshot, null, 2) + '\n');
  console.log(snapshot);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
