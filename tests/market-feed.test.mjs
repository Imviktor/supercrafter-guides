import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMarket, cheapestPrice, saveMarket, loadMarket } from '../currency/market.js';
import { snapshotPatch, fetchSnapshot } from '../currency/market-feed.js';
import { buildSnapshot } from '../scripts/update-market.mjs';
const date = '2026-12-16T07:00:00.000Z';
const now = Date.parse(date) + 3600000;
const fixture = {version:1,source:'PoE2Scout',league:'Conquerors of Wraeclast',asOf:date,divineEx:200,
  pricesEx:{chaos:5,annul:40,augmentation:0.15,greaterAug:0.5,perfectAug:35,greaterChaos:18,perfectChaos:200,perfectTransmutation:15}};
test('imports real reference rates and replaces old alternate quotes; retains manual Omen and unrelated fields', () => {
  const market = normalizeMarket({funding:2,offers:[['42','1'],['','1'],['','1']],
    prices:{annul:['30','2','0.1'],omen:['7','','']}});
  const patch = snapshotPatch(fixture,market,now);
  assert.deepEqual(patch.rates,[5,5,200,200,40,40]);
  assert.deepEqual(patch.prices.annul,['40','','']);
  assert.deepEqual(patch.prices.chaos,['','1','']);
  assert.deepEqual(patch.prices.omen,['7','','']);
  assert.equal(cheapestPrice(patch.prices.annul,patch.rates,2).cost,0.2);
  assert.deepEqual(patch.quote.missing,[]);
  const merged = normalizeMarket({...market,...patch});
  assert.equal(merged.funding,2);
  assert.deepEqual(merged.offers,market.offers);
  assert.equal(merged.quote.asOf,date);
});
test('keeps unavailable prices and lists them without inventing new values', () => {
  const market = normalizeMarket({prices:{perfectAug:['99','','']}});
  const patch = snapshotPatch({...fixture,pricesEx:{...fixture.pricesEx,perfectAug:null}},market,now);
  assert.deepEqual(patch.prices.perfectAug,['99','','']);
  assert.deepEqual(patch.quote.missing,['perfectAug']);
});
test('invalid, future or regressive snapshots are rejected without changing state', () => {
  const market=normalizeMarket({quote:{source:'PoE2Scout',league:fixture.league,asOf:date}});
  for (const invalid of [{...fixture,divineEx:0},{...fixture,asOf:'bad'}, {...fixture,asOf:'2026-12-16T06:00:00Z'}, {...fixture,asOf:'2030-01-01T00:00:00Z'}]) {
    assert.throws(()=>snapshotPatch(invalid,market,now));
  }
  assert.equal(market.quote.asOf,date);
});
test('source uses the latest common hourly log, not an earlier fallback or unrelated CurrentPrice', () => {
  const later='2026-12-16T08:00:00Z', old='2026-12-16T06:00:00Z';
  const log=(Price,Time=date)=>({Price,Time,Quantity:10});
  const item=(ApiId,PriceLogs)=>({ApiId,CurrentPrice:999,PriceLogs});
  const snap=buildSnapshot('Conquerors of Wraeclast',{Items:[
    item('exalted',[log(1,later),log(1)]),item('divine',[log(205,later),log(200)]),
    item('chaos',[null,log(5)]),item('annul',[log(95,later),log(40)]),
    item('perfect-chaos-orb',[log(180,old)])]});
  assert.equal(snap.asOf,date);
  assert.equal(snap.divineEx,200);
  assert.equal(snap.pricesEx.annul,40);
  assert.equal(snap.pricesEx['perfectChaos'],undefined);
});
test('fetch failure is explicit; success returns the JSON without rewriting it', async () => {
  await assert.rejects(fetchSnapshot(async()=>({ok:false,status:404})),/HTTP 404/);
  assert.deepEqual(await fetchSnapshot(async()=>({ok:true,json:async()=>fixture})),fixture);
});
test('metadata and prices survive save/load', () => {
  let stored;const storage={getItem:()=>stored??null,setItem:(_,s)=>{stored=s}};
  const patch=snapshotPatch(fixture,loadMarket(storage),now);
  saveMarket(patch,storage);
  assert.deepEqual(loadMarket(storage).quote,patch.quote);
  assert.deepEqual(loadMarket(storage).prices,patch.prices);
});
