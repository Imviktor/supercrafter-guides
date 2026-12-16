import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMarket, loadMarket, saveMarket, cheapestPrice, directRates, MARKET_KEY } from '../currency/market.js';
import { methods, evaluateMethod, loadCraft, saveCraft, rankMethods, chaosEquivalent } from '../crafting/crafting-model.js';
const mem = () => { const data = new Map(); return { getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) }; };
const base = () => normalizeMarket({ rates: [5, 6, 100, 120, 20, 21], funding: 0 });
const model = (id, target, row, market) => evaluateMethod(methods.find(m => m.id === id), target, { pool: '', factor: '100', omen: '0', ...row }, market);

test('legacy exchange rates, funding and offers survive adding price catalogue', () => {
  const storage = mem();
  storage.setItem(MARKET_KEY, JSON.stringify({rates:[5,6,100,120,20,21], funding:2, offers:[['10','2'],['3','1'],['','1']]}));
  let market = loadMarket(storage);
  assert.deepEqual(market.rates, [5,6,100,120,20,21]);
  assert.equal(market.funding, 2);
  assert.deepEqual(market.offers[0], ['10','2']);
  assert.deepEqual(market.prices.chaos, ['', '1', '']);
  market = saveMarket({ prices: { ...market.prices, annul: ['2','',''] } }, storage);
  assert.deepEqual(loadMarket(storage).prices.annul, ['2','','']);
  assert.equal(loadMarket(storage).funding, 2);
  saveMarket({funding: 0}, storage);
  assert.deepEqual(loadMarket(storage).prices.annul, ['2','','']);
});
test('direct exchange uses the original directional rates', () => {
  const r = base().rates;
  assert.deepEqual(directRates(r), [[1,5,100],[1/6,1,20],[1/120,1/21,1]]);
  assert.deepEqual(cheapestPrice(['12','2','0.2'], r, 0), {cost:10,sources:[1]});
  assert.deepEqual(cheapestPrice(['12','2','0.2'], r, 1), {cost:2,sources:[0,1]});
  assert.equal(cheapestPrice(['','',''],r,0),null);
  assert.equal(cheapestPrice(['1','',''],[0,6,100,120,20,21],0),null);
});
test('cost, expected attempts, and 90% budget for weighted Annul + Perfect Aug', () => {
  const m = base(); m.prices.annul=['2','','']; m.prices.perfectAug=['3','',''];
  const r=model('perfectAug',100,{pool:10000},m);
  assert.equal(r.probability,0.01); assert.equal(r.attempts,100); assert.equal(r.cost,5);
  assert.equal(r.expected,500); assert.equal(r.attempts90,230); assert.equal(r.budget90,1150);
  assert.ok(1-Math.pow(1-r.probability,r.attempts90)>=0.9);
  assert.ok(1-Math.pow(1-r.probability,r.attempts90-1)<0.9);
});
test('guaranteed success, factor, and omen charge', () => {
  const m=base(); m.prices.omen=['2','',''];
  const certain=model('chaos',100,{pool:100},m);
  assert.equal(certain.attempts,1); assert.equal(certain.attempts90,1); assert.equal(certain.expected,5);
  const conditional=model('chaos',100,{pool:1000,factor:'50',omen:'2'},m);
  assert.equal(conditional.probability,0.05); assert.equal(conditional.cost,9); assert.equal(conditional.expected,180);
});
test('invalid inputs or missing prices never rank as zero cost', () => {
  const m=base();
  assert.equal(model('perfectAug',100,{pool:1000},m).expected,null);
  assert.equal(model('chaos',100,{pool:99},m).invalidPool,true);
  assert.equal(model('chaos',100,{pool:1000,factor:'101'},m).probability,null);
  assert.equal(model('chaos',100,{pool:1000,omen:'-1'},m).expected,null);
  assert.equal(model('chaos',100,{pool:1000,omen:'1'},m).expected,null);
  assert.equal(model('chaos','',{pool:1000},m).expected,null);
});
test('manual draft persists without any catalogue', () => {
  const storage=mem(), draft=loadCraft(storage); draft.target='100'; draft.rows.chaos.pool='3000'; draft.label='+3 skills';
  saveCraft(draft,storage);
  assert.deepEqual(loadCraft(storage),draft);
});

test('ranking selects two cheapest calculable methods and excludes incomplete rows', () => {
  const values = [
    {method:{id:'invalid'},expected:null},
    {method:{id:'expensive'},expected:500},
    {method:{id:'second'},expected:250},
    {method:{id:'best'},expected:125},
    {method:{id:'infinite'},expected:Infinity}
  ];
  assert.deepEqual(rankMethods(values).slice(0,2).map(r=>r.method.id),['best','second']);
  assert.equal(values[0].method.id,'invalid');
  assert.deepEqual(rankMethods([{expected:null}]),[]);
  assert.deepEqual(rankMethods([{expected:10,id:1},{expected:10,id:2}]).map(r=>r.id),[1,2]);
});

test('Chaos normalization uses the directional rate without changing funding or ranking', () => {
  const market = base();
  assert.equal(chaosEquivalent(120, {...market,funding:0}),20);
  assert.equal(chaosEquivalent(120, {...market,funding:1}),120);
  assert.equal(chaosEquivalent(2, {...market,funding:2}),40);
  assert.equal(chaosEquivalent(null, market),null);
  assert.equal(chaosEquivalent(2, {...market,rates:[0,6,100,120,20,21]}),null);
  assert.equal(market.funding,0);
});
