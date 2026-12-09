(() => {
  'use strict';
  const $=id=>document.getElementById(id), ns='http://www.w3.org/2000/svg';
  const format=value=>value.toLocaleString('es-MX',{minimumFractionDigits:2,maximumFractionDigits:2});
  let data,geo,selected=null,page=0,paths=new Map();
  let profileSelection=null,profileView=null,profileButtons=new Map();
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
  // A profile is identified separately from the directory filters and pagination.
  function nodeProfile(packet,selection,rows,hour){
    if(!selection)return null;
    const node=packet.nodes.find(n=>n.id===selection.id)||null;
    const result={id:selection.id,node,date:packet.date,hour,
      updated:selection.date!==packet.date||selection.fetchedAt!==packet.fetched_at,
      outside:!!node&&!rows.some(n=>n.id===selection.id),hours:[],segments:[],price:null,min:0,max:0};
    if(!node)return result;
    result.hours=Array.from({length:24},(_,i)=>({hour:i+1,
      price:typeof node.pml[i]==='number'&&Number.isFinite(node.pml[i])?node.pml[i]:null}));
    let segment=[];
    for(const point of result.hours){
      if(point.price===null){segment=[];continue;}
      if(!segment.length)result.segments.push(segment);
      segment.push(point);result.min=Math.min(result.min,point.price);result.max=Math.max(result.max,point.price);
    }
    result.price=result.hours[hour-1]?.price??null;
    return result;
  }
  function profileGeometry(profile,width=760){
    const w=Math.max(200,width),height=240,left=78,right=w-18,top=20,bottom=202;
    const min=profile.min===profile.max?-1:profile.min,max=profile.min===profile.max?1:profile.max;
    const x=hour=>left+(hour-1)*(right-left)/23,y=price=>bottom-(price-min)*(bottom-top)/(max-min);
    return {width:w,height,left,right,top,bottom,zero:y(0),selectedX:x(profile.hour),
      selectedY:profile.price===null?null:y(profile.price),
      paths:profile.segments.map(segment=>segment.map((p,i)=>`${i?'L':'M'}${x(p.hour).toFixed(2)},${y(p.price).toFixed(2)}`).join(' ')),
      singles:profile.segments.filter(s=>s.length===1).map(([p])=>({x:x(p.hour),y:y(p.price)})),
      priceTicks:[...new Set([profile.min,0,profile.max])].map(price=>({price,y:y(price)})),
      hourTicks:[1,6,12,18,24].map(hour=>({hour,x:x(hour)}))};
  }
  function markProfileButtons(){
    profileButtons.forEach((button,id)=>button.setAttribute('aria-expanded',String(id===profileSelection?.id)));
  }
  function openNodeProfile(id){
    profileSelection={id,date:data.date,fetchedAt:data.fetched_at};
    renderNodeProfile(directoryRows(filtered(),selected,$('node-search').value,Number($('hour-filter').value)),Number($('hour-filter').value));
    markProfileButtons();$('node-profile-title').focus();
  }
  function closeNodeProfile(){
    const id=profileSelection?.id;profileSelection=null;profileView=null;$('node-profile').hidden=true;
    markProfileButtons();(profileButtons.get(id)||$('node-search')).focus();
  }
  function drawNodeProfile(){
    const svg=$('node-profile-chart');svg.replaceChildren();
    if(!profileView?.node)return;
    const view=profileView,g=profileGeometry(view,$('node-profile-plot').clientWidth||760);
    svg.setAttribute('viewBox',`0 0 ${g.width} ${g.height}`);
    const add=(tag,attrs,text)=>{const el=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value);if(text!==undefined)el.textContent=text;svg.append(el);return el;};
    add('title',{id:'node-profile-chart-title'},`PML horario de ${view.id} · ${view.date}`);
    add('desc',{id:'node-profile-chart-desc'},`Horas CENACE H1 a H24, en MXN/MWh. H${view.hour} seleccionada: ${view.price===null?'sin dato':format(view.price)}. Los valores están en la tabla de 24 horas.`);
    for(const tick of g.priceTicks){
      add('line',{x1:g.left,x2:g.right,y1:tick.y,y2:tick.y,class:tick.price===0?'node-profile-zero':'node-profile-grid'});
      add('text',{x:g.left-9,y:tick.y+4,'text-anchor':'end'},format(tick.price));
    }
    for(const tick of g.hourTicks)add('text',{x:tick.x,y:g.bottom+24,'text-anchor':'middle'},`H${tick.hour}`);
    add('line',{x1:g.selectedX,x2:g.selectedX,y1:g.top,y2:g.bottom,class:'node-profile-hour'});
    for(const d of g.paths)add('path',{d,class:'node-profile-line'});
    for(const p of g.singles)add('circle',{cx:p.x,cy:p.y,r:3,class:'node-profile-point'});
    if(g.selectedY!==null)add('circle',{cx:g.selectedX,cy:g.selectedY,r:5,class:'node-profile-point'});
  }
  function renderNodeProfile(rows,hour){
    profileView=nodeProfile(data,profileSelection,rows,hour);
    $('node-profile').hidden=!profileView;if(!profileView)return;
    const view=profileView,node=view.node,messages=[];
    $('node-profile-title').textContent=node?`${node.id} · ${node.name}`:view.id;
    $('node-profile-context').textContent=`Día de operación ${view.date} · MDA${node?' · '+node.system:''} · MXN/MWh`;
    if(!node)messages.push('Este nodo ya no aparece en la descarga actual. No se conserva la curva de la descarga anterior.');
    else {
      if(view.updated)messages.push('La descarga cambió. La ficha muestra los datos de la fecha indicada.');
      if(view.outside)messages.push('Este nodo queda fuera de los filtros o la búsqueda actuales. La ficha sigue abierta y el directorio conserva su ámbito.');
      if(!view.segments.length)messages.push('No hay precios horarios disponibles para este nodo.');
    }
    $('node-profile-status').textContent=messages.join(' ');
    $('node-profile-content').hidden=!node;
    $('node-profile-rows').replaceChildren();drawNodeProfile();
    if(!node)return;
    $('node-profile-price').textContent=`H${hour} seleccionada · ${view.price===null?'Sin dato':format(view.price)+' MXN/MWh'}`;
    $('node-profile-table-caption').textContent=`${node.id} · ${view.date} · precios nodales en MXN/MWh`;
    for(const point of view.hours){
      const tr=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');
      th.scope='row';th.textContent=`H${point.hour}${point.hour===hour?' · seleccionada':''}`;
      td.textContent=point.price===null?'Sin dato':format(point.price);
      if(point.hour===hour)tr.setAttribute('aria-current','true');
      tr.append(th,td);$('node-profile-rows').append(tr);
    }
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
    $('node-rows').replaceChildren();profileButtons=new Map();
    rows.slice(page*40,(page+1)*40).forEach(n=>{const tr=document.createElement('tr');
      for(const [main,sub] of [[n.id,n.name],[n.municipality||'Sin municipio',n.state||'Sin entidad'],[n.system,''],[voltageLabel(n),''],[format(n.pml[hour-1]),'']]){const td=document.createElement('td');td.textContent=main;if(sub){const small=document.createElement('small');small.textContent=sub;td.append(small);}tr.append(td);}
      const button=document.createElement('button');
      button.type='button';button.className='node-profile-open';button.textContent='Ver 24 h';
      button.setAttribute('aria-label',`Ver perfil de 24 horas de ${n.id}`);button.setAttribute('aria-controls','node-profile');
      button.addEventListener('click',()=>openNodeProfile(n.id));profileButtons.set(n.id,button);tr.firstElementChild.append(button);
      $('node-rows').append(tr);
    });
    $('table-caption').textContent=`${rows.length} resultados · ${selected?paths.get(selected).name+' · ':''}${scopeLabel()} · ${data.date} · hora ${hour} · orden por PML descendente`;
    $('node-empty').hidden=rows.length>0;
    $('node-empty-text').textContent=rows.length?'':nodes.length&&query?`Sin coincidencias para «${query}» en el ámbito seleccionado. El mapa conserva sus valores.`:'No hay nodos con los filtros actuales. Usa la opción junto a los controles para ampliar el ámbito.';
    $('clear-search').hidden=rows.length>0||!query;
    $('node-count').textContent=`${rows.length} NODOS`;$('page-label').textContent=`${page+1} / ${pages}`;$('previous-page').disabled=page===0;$('next-page').disabled=page===pages-1;
    markProfileButtons();renderNodeProfile(rows,hour);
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
  if(typeof module==='object'&&module.exports){module.exports={voltageLevels,matchesVoltage,voltageLabel,validate,filterNodes,reconcileFilters,emptyFilterRecovery,directoryRows,systemLabel,nodeProfile,profileGeometry};return;}
  $('node-profile-close').addEventListener('click',closeNodeProfile);
  $('node-profile').addEventListener('keydown',event=>{if(event.key==='Escape'){event.preventDefault();closeNodeProfile();}});
  if(typeof ResizeObserver==='function')new ResizeObserver(()=>{if(profileView?.node)drawNodeProfile();}).observe($('node-profile-plot'));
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
