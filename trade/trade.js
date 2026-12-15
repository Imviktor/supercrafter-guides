
(() => {
  const root = document.getElementById('trade-crafting');
  const storageKey = 'supercrafter-ring-trade-v3';
  const damage = [
    ['Added Lightning Damage', 'explicit.stat_1754445556', 20, 1],
    ['Added Cold Damage', 'explicit.stat_4067062424', 18, 1.10],
    ['Added Fire Damage', 'explicit.stat_1573130764', 19, 1.08],
    ['Added Physical Damage', 'explicit.stat_3032590688', 12, 1.66]
  ];
  const resistance = [
    ['Cold Resistance', 'explicit.stat_4220027924', 25, 1],
    ['Fire Resistance', 'explicit.stat_3372524247', 25, 1],
    ['Lightning Resistance', 'explicit.stat_1671376347', 25, 1],
    ['All Elemental Resistances', 'explicit.stat_2901986750', 9, 3],
    ['Chaos Resistance', 'explicit.stat_2923486259', 25, 1]
  ];
  const bases = [
    resistance[1], resistance[0], resistance[2], resistance[3], resistance[4],
    ['Increased Rarity of Items Found', 'explicit.stat_3917489142']
  ].map(([label,id],i) => ({label,id:id.replace('explicit.','implicit.'),enabled:i!==4,min:i<3?20:null,max:null,weight:null}));
  const rows = (items,weighted) => items.map(([label,id,min,weight]) => ({label,id,enabled:true,min,max:null,weight:weighted?weight:null}));
  const group = (name,type,min,filters) => ({name,type,min,max:null,enabled:true,filters});
  const defaults = () => ({quality:100,perfect:false,league:'Conquerors of Wraeclast',ilvl:75,groups:[
    group('Base','count',1,structuredClone(bases)),
    group('Prefixes','weight2',50,rows([...damage,['Empty Prefix Modifiers','pseudo.pseudo_number_of_empty_prefix_mods',1,25]],true)),
    group('Suffixes','weight2',50,rows([...resistance,['Empty Suffix Modifiers','pseudo.pseudo_number_of_empty_suffix_mods',1,25]],true)),
    group('Real modifiers','weight2',75,rows([...damage,...resistance],true))
  ]});
  // Prefix endpoints are 68% and 92% of perfect average damage.
  // Suffix endpoints are the agreed individual ranges.
  const ranges=[[25.5,34.5,37.5],[20.74,28.06,30.5],[25.16,34.04,37],[17.34,23.46,25.5],[26,43,45],[26,43,45],[26,43,45],[9,14,16],[16,25,27]];
  const ids=[...damage,...resistance].map(x=>x[1]);
  function scale(c,quality,perfect=false){
    c.quality=quality;c.perfect=perfect;
    for(const g of c.groups.slice(1)) for(const f of g.filters){
      if(f.id.startsWith('pseudo.')){f.min=1;f.weight=25;continue;}
      const [lo,hi,max]=ranges[ids.indexOf(f.id)];
      const ref=perfect?max:lo+(hi-lo)*(quality-80)/40;
      f.min=Math.floor(ref);f.weight=25/ref;
    }
  }
  let config = defaults();
  scale(config,100);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (saved && Array.isArray(saved.groups) && saved.groups.length===4 &&
        saved.groups.every((g,i)=>g.type===config.groups[i].type && Array.isArray(g.filters) &&
          g.filters.length===config.groups[i].filters.length &&
          g.filters.every((f,j)=>f.id===config.groups[i].filters[j].id))) config=saved;
  } catch {}
  const status = root.querySelector('#ring-status');
  const save = () => { try {localStorage.setItem(storageKey,JSON.stringify(config));} catch {status.textContent='No se ha podido guardar la configuración local.';} };
  const make = (tag,text) => {const e=document.createElement(tag); if(text!==undefined)e.textContent=text; return e;};
  function number(value,change,label,step='any') {
    const input=make('input'); input.type='number'; input.step=step; input.value=value??'';
    input.setAttribute('aria-label',label); input.style.width='90px';
    input.addEventListener('input',()=>{change(input.value===''?null:input.valueAsNumber);save();updatePreview();});
    return input;
  }
  function check(value,change,label) {
    const input=make('input');input.type='checkbox';input.checked=value;input.setAttribute('aria-label',label);
    input.addEventListener('change',()=>{change(input.checked);save();});return input;
  }
  function updatePreview() {
    const quality = config.quality ?? 100;
    root.querySelector('#quality').value=quality;
    root.querySelector('#quality-value').textContent=config.perfect?'Perfect Max':quality+'%';
    const target=root.querySelector('#quality-preview'); target.replaceChildren();
    const entries=[['Prefix Weighted Sum',config.groups[1].min],['Suffix Weighted Sum',config.groups[2].min],['Real modifiers',config.groups[3].min],...config.groups[1].filters.filter(f=>!f.id.startsWith('pseudo.')).map(f=>[f.label,f.min]),...config.groups[2].filters.filter(f=>!f.id.startsWith('pseudo.')).map(f=>[f.label,f.min])];
    for(const [label,value] of entries){const line=make('div');line.className='spread';line.append(make('span',label),make('strong',value??'—'));target.append(line);}
  }
  function applyQuality(quality,perfect=false) {scale(config,quality,perfect);save();render();}
  root.querySelector('#quality').oninput=e=>applyQuality(Number(e.target.value));
  root.querySelector('#perfect-max').onclick=()=>applyQuality(config.quality,!config.perfect);
  function render() {
    updatePreview();
    const league=root.querySelector('#ring-league'), ilvl=root.querySelector('#ring-ilvl');
    league.value=config.league;ilvl.value=config.ilvl??'';
    league.oninput=()=>{config.league=league.value;save();};
    ilvl.oninput=()=>{config.ilvl=ilvl.value===''?null:ilvl.valueAsNumber;save();};
    const target=root.querySelector('#ring-groups');target.replaceChildren();
    config.groups.forEach((g,index)=>{
      const tile=make('div');tile.className='tile';tile.style.marginTop='12px';
      const header=make('div');header.className='row';
      const label=make('label');label.className='row';
      label.append(check(g.enabled,v=>g.enabled=v,'Activar '+g.name),make('strong',g.name+' — '+(g.type==='count'?'Count':'Weighted Sum v2')));
      header.append(label);
      for(const field of ['min','max']){
        const l=make('label',field==='min'?'Min ':'Max ');
        l.append(number(g[field],v=>g[field]=v,g.name+' '+field,g.type==='count'?'1':'any'));header.append(l);
      }
      tile.append(header);
      const scroll=make('div');scroll.className='scroll';const table=make('table');
      const head=make('thead'), tr=make('tr');
      for(const name of ['Active','Stat',...(g.type==='weight2'?['Weight']:[]),'Min','Max'])tr.append(make('th',name));
      head.append(tr);table.append(head);
      const body=make('tbody');
      g.filters.forEach(f=>{
        const row=make('tr'), active=make('td');active.append(check(f.enabled,v=>f.enabled=v,g.name+' '+f.label));
        row.append(active,make('td',f.label));
        for(const field of [...(g.type==='weight2'?['weight']:[]),'min','max']){
          const cell=make('td');cell.append(number(f[field],v=>f[field]=v,g.name+' '+f.label+' '+field));row.append(cell);
        }
        body.append(row);
      });
      table.append(body);scroll.append(table);tile.append(scroll);
      target.append(tile);
    });
  }
  function bounds(obj,weighted=false) {
    const value={};
    for(const key of ['min','max',...(weighted?['weight']:[])]) {
      if(obj[key]!=null){if(!Number.isFinite(obj[key]))throw Error('Valor numérico no válido.');value[key]=obj[key];}
    }
    if(value.min!=null&&value.max!=null&&value.min>value.max)throw Error('El mínimo supera al máximo.');
    return value;
  }
  function query() {
    const stats=config.groups.filter(g=>g.enabled).map(g=>{
      const filters=g.filters.filter(f=>f.enabled).map(f=>{
        const value=bounds(f,g.type==='weight2');
        if(g.type==='weight2'&&value.weight==null)throw Error('Falta el peso de '+f.label);
        return Object.keys(value).length?{id:f.id,value}:{id:f.id};
      });
      if(!filters.length)throw Error('El grupo '+g.name+' no tiene modificadores activos.');
      const value=bounds(g);
      if(g.type==='count'&&(value.min>filters.length||value.min<0||!Number.isInteger(value.min??0)||!Number.isInteger(value.max??0)))throw Error('Count no válido en '+g.name);
      return {type:g.type,filters,value};
    });
    const filters={category:{option:'accessory.ring'},rarity:{option:'rare'}};
    if(config.ilvl!=null){if(!Number.isInteger(config.ilvl)||config.ilvl<0||config.ilvl>100)throw Error('Item level no válido.');filters.ilvl={min:config.ilvl};}
    return {status:{option:'securable'},stats,filters:{type_filters:{filters}}};
  }
  async function url() {
    if(!config.league.trim())throw Error('Introduce la liga.');
    const data=new TextEncoder().encode(JSON.stringify(query()));
    const compressed=await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
    let binary='';for(const byte of new Uint8Array(compressed))binary+=String.fromCharCode(byte);
    const token=btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
    return 'https://www.pathofexile.com/trade2/search/poe2/'+encodeURIComponent(config.league.trim())+'/'+token;
  }
  root.querySelector('#ring-search').onclick=async()=>{
    status.textContent='';
    const tab=window.open('about:blank','_blank');
    if(tab)tab.opener=null;
    try {
      const link=await url();
      if(tab)tab.location.href=link;
      else {const a=make('a','Abrir búsqueda en Trade');a.href=link;a.target='_blank';a.rel='noopener';status.replaceChildren(a);}
    } catch(e){if(tab)tab.close();status.textContent=e.message;}
  };
  root.querySelector('#ring-reset').onclick=()=>{config=defaults();scale(config,100);save();render();status.textContent='Valores iniciales restaurados.';};
  const preset=new URLSearchParams(location.search).get('quality');
  if(['80','90','100','110','120','perfect'].includes(preset))scale(config,preset==='perfect'?120:Number(preset),preset==='perfect');
  render();
})();
