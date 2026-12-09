const {chromium}=require('playwright');const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({headless:true,channel:process.env.CHROME_CHANNEL||undefined});try{
const page=await browser.newPage({viewport:{width:1440,height:1100},reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
// Regresión del mapa tras la vista «Operación y fundamentos» (#18): se entra por la pestaña de la nueva vista.
await page.goto('http://127.0.0.1:8000/mem-monitor/');await page.locator('.ops-tabs').waitFor();
await page.locator('.ops-tabs a[href="mapa.html"]').click();await page.locator('#map-content').waitFor();
assert.equal(await page.locator('.monitor-tabs a[href="./"]').innerText(),'Operación');
assert.equal(await page.locator('#mexico-map path.state').count(),32);assert.match(await page.locator('#map-coverage').innerText(),/[\d,]+ nodos con PML .* 32\/32 entidades/); // sin cifras fijas: el JSON cambia cada día
await page.screenshot({path:'/tmp/mem-map-desktop.png',fullPage:true});
const before=await page.locator('#state-price').innerText();
const legend=await page.locator('#legend-min,#legend-max').allTextContents();
assert.match(await page.locator('#legend-caption').innerText(),/^Escala fija · 24 h · \d{4}-\d{2}-\d{2}$/);
await page.locator('#hour-filter').fill('1');assert.notEqual(await page.locator('#state-price').innerText(),before);
assert.deepEqual(await page.locator('#legend-min,#legend-max').allTextContents(),legend);
await page.selectOption('#voltage-filter','400');await page.locator('path[data-code="19"]').click();assert.equal(await page.locator('#selected-state').innerText(),'Nuevo León');
await page.locator('#node-search').fill('Escobedo');assert.match(await page.locator('#node-rows').innerText(),/06ESC-400/);
await page.locator('#clear-state').click();await page.locator('#node-search').fill('Valladolid');assert.match(await page.locator('#node-rows').innerText(),/08RMV-400/);
await page.locator('#node-search').fill('no-existe-123');assert.equal(await page.locator('#node-rows tr').count(),0);
await page.locator('#node-search').fill('');await page.selectOption('#voltage-filter','all');await page.selectOption('#system-filter','BCS');assert.match(await page.locator('#map-coverage').innerText(),/\d+ nodos/);
await page.selectOption('#system-filter','all');await page.locator('#next-page').click();
const directoryContext=()=>page.evaluate(()=>({filters:['system-filter','voltage-filter','hour-filter','node-search'].map(id=>document.getElementById(id).value),page:document.getElementById('page-label').textContent,scope:document.getElementById('map-scope').textContent,price:document.getElementById('state-price').textContent}));
const contextBefore=await directoryContext(),profileButton=page.locator('#node-rows .node-profile-open').first();
await profileButton.press('Enter');assert(await page.locator('#node-profile').isVisible());assert.equal(await profileButton.getAttribute('aria-expanded'),'true');
assert(await page.locator('#node-profile-title').evaluate(el=>el===document.activeElement));assert.deepEqual(await directoryContext(),contextBefore);
await page.locator('.node-profile-table summary').click();assert.equal(await page.locator('#node-profile-rows tr').count(),24);assert.match(await page.locator('#node-profile-rows tr[aria-current="true"]').innerText(),/^H1 · seleccionada/);
await page.locator('.node-profile-table summary').press('Escape');assert(await page.locator('#node-profile').isHidden());assert.deepEqual(await directoryContext(),contextBefore);assert(await profileButton.evaluate(el=>el===document.activeElement));
await profileButton.click();await page.locator('#node-search').fill('sin-coincidencias-perfil');assert.match(await page.locator('#node-profile-status').innerText(),/fuera de los filtros o la búsqueda/);assert(await page.locator('#node-profile-chart').isVisible());
await page.locator('#node-profile-close').click();assert.equal(await page.locator('#node-search').inputValue(),'sin-coincidencias-perfil');assert(await page.locator('#node-search').evaluate(el=>el===document.activeElement));
await page.locator('#node-search').fill('');await page.locator('#node-rows .node-profile-open').first().click();
for(const width of [390,320]){await page.setViewportSize({width,height:844});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));}
await page.setViewportSize({width:390,height:844});await page.screenshot({path:'/tmp/mem-map-mobile.png',fullPage:true});
await page.route('**/price-map.json',r=>r.fulfill({status:503,body:'Unavailable'}));await page.reload();await page.locator('#map-retry').waitFor();assert(await page.locator('#map-content').isHidden());
await page.unroute('**/price-map.json');await page.locator('#map-retry').click();await page.locator('#map-content').waitFor();assert.deepEqual(errors,[]);
console.log('PASS: 400kV nodes, logo, 32 states, hourly prices, state selection, voltage/system filters, search, nodal profile, preserved context/focus, mobile, failure/retry.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});
