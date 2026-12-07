(() => {
  'use strict';
  const $=id=>document.getElementById(id), ns='http://www.w3.org/2000/svg';
  const format=value=>value.toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
  let data,geo,selected=null,page=0,paths=new Map();
  const normalize=value=>String(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  let scaleCache=null;
  function voltageLevels(node) {
    const valid=value=>typeof value==='number'&&Number.isFinite(value)&&value>0;
    // Older schema-1 snapshots only have the scalar voltage field.
    if(node.voltage_levels===undefined&&node.voltage_raw===undefined){
      if(node.voltage===null||node.voltage===undefined)return [];
      if(!valid(node.voltage))throw Error('Tensión de nodo inválida');
      return [node.voltage];
    }
    const levels=node.voltage_levels;
    if(typeof node.voltage_raw!=='string'||!Array.isArray(levels)||levels.some(v=>!valid(v))
      ||new Set(levels).size!==levels.length||node.voltage!==(levels.length===1?levels[0]:null)
      ||(!node.voltage_raw.trim()&&levels.length))throw Error('Tensión de nodo inválida');
    return levels;
  }
  function matchesVoltage(node,filter){return filter==='all'||voltageLevels(node).includes(Number(filter));}
  function voltageLabel(node){
    const levels=voltageLevels(node);
    return node.voltage_raw?.trim()?node.voltage_raw:(levels.length?levels.join('/'):'—');
  }
  function dailyScale(nodes) {
    const key=`${$('system-filter').value}|${$('voltage-filter').value}`;
    if(!scaleCache||scaleCache.source!==data||scaleCache.key!==key)
      scaleCache={source:data,key,domain:MEMMapaEscala.domain24h(nodes)};
    return scaleCache.domain;
  }
  function renderScale(domain) {
    $('legend-caption').textContent=`Escala fija · 24 h · ${data.date}`;
    $('legend-min').textContent=domain.hasData?format(domain.min):'—';
    $('legend-max').textContent=domain.hasData?format(domain.max):'—';
    $('legend-gradient').style.background=MEMMapaEscala.gradient(domain);
    $('legend-zero').hidden=!domain.hasData;
    if(domain.hasData)$('legend-zero').style.left=`${MEMMapaEscala.zeroPosition(domain)}%`;
  }
  function filterNodes(nodes,system,voltage){return nodes.filter(n=>(system==='all'||n.system===system)&&matchesVoltage(n,voltage));}
  function reconcileFilters(nodes,system,voltage,state){
    const matching=filterNodes(nodes,system,voltage);
    const compatible=state&&matching.some(n=>n.state_code===state)?state:null;
    return {nodes:matching,selected:compatible,removedState:state!==compatible?state:null};
  }
  function emptyFilterRecovery(nodes,system,voltage){
    if(filterNodes(nodes,system,voltage).length)return null;
    if(voltage!=='all'&&filterNodes(nodes,system,'all').length)return {system,voltage:'all',label:'Ver todos los niveles de tensión'};
    if(system!=='all'&&filterNodes(nodes,'all',voltage).length)return {system:'all',voltage,label:'Ver todos los sistemas'};
    return nodes.length?{system:'all',voltage:'all',label:'Ver todos los sistemas y tensiones'}:null;
  }
  function directoryRows(nodes,state,query,hour){
    const search=normalize(query.trim());
    return nodes.filter(n=>(!state||n.state_code===state)&&normalize(`${n.id} ${n.name} ${n.municipality} ${n.state}`).includes(search)).sort((a,b)=>b.pml[hour-1]-a.pml[hour-1]||a.id.localeCompare(b.id));
  }
  function systemLabel(system){return {all:'Todos los sistemas · SIN + BCA + BCS',SIN:'SIN · Sistema Interconectado Nacional',BCA:'BCA · Baja California',BCS:'BCS · Baja California Sur'}[system];}
  function scopeLabel(){return `${systemLabel($('system-filter').value)} · ${$('voltage-filter').value==='all'?'todos los niveles de tensión':$('voltage-filter').value+' kV'}`;}
  function filtered(){return filterNodes(data.nodes,$('system-filter').value,$('voltage-filter').value);}
  function changeFilters(){
    if(!data)return;
    const next=reconcileFilters(data.nodes,$('system-filter').value,$('voltage-filter').value,selected);
    selected=next.selected;page=0;
    $('map-filter-message').textContent=next.removedState?`Se quitó ${paths.get(next.removedState).name}: no tiene nodos con los filtros actuales.`:next.nodes.length?'':'No hay nodos con estos filtros. Puedes ampliar el ámbito con la opción siguiente.';
    render();
  }
  function validate(d,g) {
    if(d.schema_version!==1||d.market!=='MDA'||d.unit!=='MXN/MWh'||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||!Number.isFinite(Date.parse(d.fetched_at))||!Array.isArray(d.nodes)||!d.nodes.length||g.features?.length!==32)throw Error('Formato incompatible');
    const ids=new Set();
    d.nodes.forEach(n=>{if(ids.has(n.id)||typeof n.id!=='string'||!['SIN','BCA','BCS'].includes(n.system)||!Array.isArray(n.pml)||n.pml.length!==24||n.pml.some(v=>typeof v!=='number'||!Number.isFinite(v))||!(n.state_code===null||/^(0[1-9]|[12]\d|3[0-2])$/.test(n.state_code)))throw Error('Nodo inválido');voltageLevels(n);ids.add(n.id);});
    if(!Array.isArray(d.reports)||d.reports.length!==3)throw Error('Cobertura no reconocida');
    g.features.forEach(f=>{if(f.geometry.type!=='MultiPolygon'||!f.properties.code)throw Error('Geometría inválida');});
  }
  function project([lon,lat]) {return [40+(lon+118.5)/32.5*920,35+(33.5-lat)/20*570];}
  function drawMap() {
    const svg=$('mexico-map');svg.replaceChildren();paths=new Map();
    geo.features.forEach(f=>{
      const path=document.createElementNS(ns,'path');
      path.setAttribute('d',f.geometry.coordinates.map(poly=>poly.map(ring=>ring.map((p,i)=>`${i?'L':'M'}${project(p).map(n=>n.toFixed(1)).join(',')}`).join(' ')+'Z').join(' ')).join(' '));
      path.setAttribute('fill-rule','evenodd');path.setAttribute('class','state');path.setAttribute('tabindex','0');path.setAttribute('role','button');path.dataset.code=f.properties.code;
      const title=document.createElementNS(ns,'title');path.append(title);
      const select=()=>{
        if(!filtered().some(n=>n.state_code===f.properties.code)){
          $('map-filter-message').textContent=`${f.properties.name} no tiene nodos con los filtros actuales.`;return;
        }
        selected=f.properties.code;page=0;$('map-filter-message').textContent='';render();
      };
      path.addEventListener('click',select);path.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select();}});
      svg.append(path);paths.set(f.properties.code,{path,title,name:f.properties.name});
    });
    for(const [label,x,y] of [['OCÉANO PACÍFICO',195,470],['GOLFO DE MÉXICO',720,300]]){
      const el=document.createElementNS(ns,'text');el.setAttribute('x',x);el.setAttribute('y',y);el.textContent=label;svg.append(el);
    }
  }
  function render(){
    const hour=Number($('hour-filter').value),nodes=filtered(),aggregates=new Map();
    nodes.forEach(n=>{if(n.state_code){const v=aggregates.get(n.state_code)||[];v.push(n.pml[hour-1]);aggregates.set(n.state_code,v);}});
    const means=new Map([...aggregates].map(([k,v])=>[k,v.reduce((a,b)=>a+b,0)/v.length]));
    const scale=dailyScale(nodes);
    $('hour-value').textContent=String(hour).padStart(2,'0');
    $('map-period').textContent=`MDA / DÍA DE OPERACIÓN ${data.date} / HORA ${hour} / MXN/MWh`;
    renderScale(scale);
    $('map-coverage').textContent=`${nodes.length.toLocaleString('es-MX')} nodos con PML · ${nodes.filter(n=>n.state_code).length.toLocaleString('es-MX')} ubicados por entidad · ${nodes.filter(n=>!n.state_code).length} sin ubicación verificable · ${means.size}/32 entidades con datos. Misma escala en las 24 horas para el sistema y la tensión elegidos.`;
    paths.forEach(({path,title,name},code)=>{const value=means.get(code)??null;path.setAttribute('fill',MEMMapaEscala.color(value,scale));path.classList.toggle('selected',code===selected);const label=`${name}: ${value===null?'sin datos':format(value)+' MXN/MWh; '+aggregates.get(code).length+' nodos'}`;title.textContent=label;path.setAttribute('aria-label',label);path.setAttribute('aria-pressed',String(code===selected));});
    const area=selected?nodes.filter(n=>n.state_code===selected):nodes.filter(n=>n.state_code);
    const mean=area.length?area.reduce((sum,n)=>sum+n.pml[hour-1],0)/area.length:null;
    $('map-scope').textContent=`Ámbito: ${scopeLabel()} · ${selected?paths.get(selected).name:'sin filtro de estado'}`;
    $('selected-state').textContent=selected?paths.get(selected).name:systemLabel($('system-filter').value);
    $('state-price').textContent=mean===null?'—':format(mean);
    $('state-summary').textContent=area.length?`${scopeLabel()} · MXN/MWh · promedio de ${area.length} nodos ubicados · hora ${hour}.`:`${scopeLabel()} · Sin nodos con ubicación para calcular un promedio.`;
    $('clear-state').disabled=!selected;
    const recovery=emptyFilterRecovery(data.nodes,$('system-filter').value,$('voltage-filter').value);
    $('map-empty').hidden=nodes.length>0;
    $('map-empty-text').textContent=nodes.length?'':`No hay nodos para ${scopeLabel()}.`;
    $('map-clear-filter').hidden=!recovery;
    if(recovery)$('map-clear-filter').textContent=recovery.label;
    const age=(Date.now()-Date.parse(data.fetched_at))/3600000;
    $('map-status').textContent=age>30?'DESCARGA SIN ACTUALIZAR · consulta la fecha y la fuente oficial.':`CENACE · última descarga disponible · ${data.date}`;
    renderTable(nodes,hour);
  }
  function renderTable(nodes,hour){
    const query=$('node-search').value.trim(),rows=directoryRows(nodes,selected,query,hour);
    const pages=Math.max(1,Math.ceil(rows.length/40));page=Math.min(page,pages-1);
    $('node-rows').replaceChildren();
    rows.slice(page*40,(page+1)*40).forEach(n=>{const tr=document.createElement('tr');
      for(const [main,sub] of [[n.id,n.name],[n.municipality||'Sin municipio',n.state||'Sin entidad'],[n.system,''],[voltageLabel(n),''],[format(n.pml[hour-1]),'']]){const td=document.createElement('td');td.textContent=main;if(sub){const small=document.createElement('small');small.textContent=sub;td.append(small);}tr.append(td);}
      $('node-rows').append(tr);
    });
    $('table-caption').textContent=`${rows.length} resultados · ${selected?paths.get(selected).name+' · ':''}${scopeLabel()} · ${data.date} · hora ${hour} · orden por PML descendente`;
    $('node-empty').hidden=rows.length>0;
    $('node-empty-text').textContent=rows.length?'':nodes.length&&query?`Sin coincidencias para «${query}» en el ámbito seleccionado. El mapa conserva sus valores.`:'No hay nodos con los filtros actuales. Usa la opción junto a los controles para ampliar el ámbito.';
    $('clear-search').hidden=rows.length>0||!query;
    $('node-count').textContent=`${rows.length} NODOS`;$('page-label').textContent=`${page+1} / ${pages}`;$('previous-page').disabled=page===0;$('next-page').disabled=page===pages-1;
  }
  async function load(){
    $('map-content').hidden=true;$('map-retry').hidden=true;$('map-status').textContent='Cargando mapa y precios oficiales…';
    try{
      const [d,g]=await Promise.all(['data/price-map.json','data/mexico-states.json'].map(async url=>{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(r.status);return r.json();}));
      validate(d,g);data=d;geo=g;selected=null;page=0;drawMap();
      $('map-sources').replaceChildren();
      for(const [label,url] of [['PML horarios CENACE',data.source_url],['Catálogo NodosP '+data.catalog_version,data.catalog_url],['Cartografía INEGI',geo.source]]){
        const parsed=new URL(url);if(parsed.protocol!=='https:'||!/(^|\.)(cenace|inegi)\.gob\.mx$/.test(parsed.hostname)&&!/(^|\.)inegi\.org\.mx$/.test(parsed.hostname))throw Error('Fuente inválida');
        const a=document.createElement('a');a.href=url;a.textContent=label;a.target='_blank';a.rel='noreferrer';$('map-sources').append(a,document.createElement('br'));
      }
      $('map-download').textContent='Descarga: '+new Intl.DateTimeFormat('es-MX',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Mexico_City'}).format(new Date(data.fetched_at))+' (CDMX).';
      $('report-details').replaceChildren(...data.reports.map(r=>{const li=document.createElement('li');li.textContent=`${r.system}: ${r.nodes} nodos. Fecha máxima publicada: ${r.latest_available_date}. ${r.published}`;return li;}));
      $('map-content').hidden=false;render();
    }catch(error){$('map-status').textContent='No se pudo cargar o validar el mapa. Reintenta; no se mostrarán precios ficticios.';$('map-retry').hidden=false;console.error('Mapa MEM',error);}
  }
  // Export the data rules without starting the DOM application in Node.
  if(typeof module==='object'&&module.exports){module.exports={voltageLevels,matchesVoltage,voltageLabel,validate,filterNodes,reconcileFilters,emptyFilterRecovery,directoryRows,systemLabel};return;}
  ['system-filter','voltage-filter'].forEach(id=>$(id).addEventListener('input',changeFilters));
  ['hour-filter','node-search'].forEach(id=>$(id).addEventListener('input',()=>{page=0;if(data)render();}));
  $('clear-state').addEventListener('click',()=>{selected=null;page=0;$('map-filter-message').textContent='Filtro de estado retirado. Se conservan el sistema, la tensión y la búsqueda.';render();});
  $('map-clear-filter').addEventListener('click',()=>{
    const recovery=emptyFilterRecovery(data.nodes,$('system-filter').value,$('voltage-filter').value);
    if(!recovery)return;
    const target=$('voltage-filter').value!==recovery.voltage?'voltage-filter':'system-filter';
    $('system-filter').value=recovery.system;$('voltage-filter').value=recovery.voltage;changeFilters();$(target).focus();
  });
  $('clear-search').addEventListener('click',()=>{$('node-search').value='';page=0;render();$('node-search').focus();});
  $('previous-page').addEventListener('click',()=>{page--;render();});$('next-page').addEventListener('click',()=>{page++;render();});$('map-retry').addEventListener('click',load);
  setInterval(()=>{if(data&&!$('map-content').hidden)render();},60000);
  load();
})();
