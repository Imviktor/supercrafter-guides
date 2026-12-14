(() => {
  const names=['Exalted','Chaos','Divine'];
  const labels=['Exalted → Chaos · Ex por C','Chaos → Exalted · Ex por C','Exalted → Divine · Ex por D','Divine → Exalted · Ex por D','Chaos → Divine · C por D','Divine → Chaos · C por D'];
  const key='supercrafter-currency-v1';
  const defaults={rates:[5.81,6,115,116,21,21],funding:0,offers:[['','1'],['','1'],['','1']]};
  let state=structuredClone(defaults);
  try{const saved=JSON.parse(localStorage.getItem(key));if(saved?.rates?.length===6&&saved?.offers?.length===3&&[0,1,2].includes(saved.funding))state=saved;}catch{}
  const el=id=>document.getElementById(id);
  const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
  const save=()=>{try{localStorage.setItem(key,JSON.stringify(state));}catch{}};
  const number=(value,change,label)=>{const input=make('input');input.type='number';input.min='0';input.step='any';input.value=value;input.setAttribute('aria-label',label);input.oninput=()=>{change(input.value);save();calculate();};return input;};
  const fmt=n=>n.toLocaleString('es-ES',{maximumFractionDigits:4});
  const outputs=[];
  labels.forEach((label,i)=>{const l=make('label',label);l.append(number(state.rates[i],v=>state.rates[i]=v,label));el('rates').append(l);});
  names.forEach((name,i)=>{const div=make('div');div.className='currency-offer';div.append(make('h3',name));const p=make('label','Precio del lote');p.append(number(state.offers[i][0],v=>state.offers[i][0]=v,name+' precio'));const q=make('label','Cantidad de objetos');q.append(number(state.offers[i][1],v=>state.offers[i][1]=v,name+' cantidad'));const out=make('div');outputs.push(out);div.append(p,q,out);el('offers').append(div);});
  el('funding').selectedIndex=state.funding;el('funding').onchange=()=>{state.funding=el('funding').selectedIndex;save();calculate();};
  function calculate(){
    const r=state.rates.map(Number), result=el('result');result.replaceChildren();
    outputs.forEach(o=>o.textContent='');
    if(r.some(x=>!Number.isFinite(x)||x<=0)){result.textContent='Introduce seis ratios positivos.';return;}
    // Rows: currency held; columns: currency demanded. Direct exchange, cost per unit.
    const conversion=[[1,r[0],r[2]],[1/r[1],1,r[4]],[1/r[3],1/r[5],1]];
    const costs=state.offers.map(([p,q],i)=>{const price=Number(p),qty=Number(q);return p!==''&&Number.isFinite(price)&&price>0&&Number.isFinite(qty)&&qty>0?price/qty*conversion[state.funding][i]:Infinity;});
    const unit=names[state.funding], best=Math.min(...costs);
    costs.forEach((cost,i)=>{if(Number.isFinite(cost))outputs[i].textContent=fmt(cost)+' '+unit+' / objeto';});
    if(!Number.isFinite(best)){result.textContent='Introduce al menos una oferta válida.';return;}
    const winners=names.filter((_,i)=>Math.abs(costs[i]-best)<1e-9);
    const headline=make('p','Comprar en '+winners.join(' / ')+' · '+fmt(best)+' '+unit+' / objeto');headline.className='currency-result';result.append(headline);
    costs.forEach((cost,i)=>{if(Number.isFinite(cost)&&cost>best+1e-9)result.append(make('p','Ahorro frente a '+names[i]+': '+fmt(cost-best)+' '+unit+' / objeto ('+fmt((1-best/cost)*100)+'%)'));});
    result.append(make('p','Estimación por intercambio directo, sin redondeo a lotes enteros ni comisiones.'));
  }
  calculate();
})();