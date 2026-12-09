// MEM Monitor · Operación y fundamentos (#18): prueba en navegador con la muestra fija (datos-demanda@c0878cd)
// y reloj fijo, para que el resultado no dependa del día de ejecución.
// Uso: python3 -m http.server 8000  (en la raíz)  y luego  node tests/monitor.cjs
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const BASE = process.env.MONITOR_URL || 'http://127.0.0.1:8000/mem-monitor/';
const FIX = path.join(__dirname, 'fixtures', 'demanda');
const SHOTS = process.env.SHOTS_DIR || '/tmp';
const AHORA = new Date('2026-12-05T13:20:00Z'); // 07:20 CDMX, 9 min 55 s después de la consulta global (07:10:05)
const csv5 = fs.readFileSync(path.join(FIX, '2026-12-05.csv'), 'utf8');

(async () => {
  const browser = await chromium.launch({ headless: true, channel: process.env.CHROME_CHANNEL || undefined });
  const errores = [];
  async function abrir(width, opciones = {}) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', hasTouch: Boolean(opciones.tactil) });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errores.push(e.message));
    await page.clock.setFixedTime(opciones.ahora || AHORA);
    page.feed = { ...opciones.archivos };
    await page.route('https://raw.githubusercontent.com/**', (route) => {
      const nombre = new URL(route.request().url()).pathname.split('/').pop();
      const propio = page.feed[nombre];
      if (propio === 500) return route.fulfill({ status: 500, body: 'error' });
      const cuerpo = propio ?? (fs.existsSync(path.join(FIX, nombre)) ? fs.readFileSync(path.join(FIX, nombre), 'utf8') : null);
      return cuerpo === null ? route.fulfill({ status: 404, body: 'no' }) : route.fulfill({ body: cuerpo, headers: { 'access-control-allow-origin': '*' } });
    });
    await page.route('**/data/generacion-semanal.json', (r) => r.fulfill(opciones.generacion || {
      body: fs.readFileSync(path.join(__dirname, 'fixtures', 'generacion-semanal.json'), 'utf8'), contentType: 'application/json',
    }));
    await page.goto(BASE);
    return { page, ctx };
  }
  const texto = (page, sel) => page.locator(sel).textContent(); // textContent: sin las mayúsculas de CSS
  const sinDesborde = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

  try {
    // ---- A2/A3 · muestra fija, SIN H7 por omisión ----
    let { page, ctx } = await abrir(1440);
    await page.locator('#d-contenido').waitFor();
    await page.locator('#g-contenido').waitFor();
    assert.equal(await page.locator('#f-hora').inputValue(), '7');
    assert.equal(await texto(page, '#k-demanda'), '33,057 MW');
    assert.equal(await texto(page, '#k-pronostico'), '33,368 MW');
    assert.equal(await texto(page, '#k-desvio'), '−311 MW');
    assert.match(await texto(page, '#k-desvio-nota'), /−0\.93 %/);
    assert.equal(await texto(page, '#k-maximo'), '36,483 MW');
    assert.match(await texto(page, '#k-maximo-nota'), /H1 · 7\/7 horas/);
    assert.match(await texto(page, '#d-estado'), /07:10 CDMX · hace 9 min · Al día/);
    assert.match(await texto(page, '#r-cobertura'), /H7 · 06:00–07:00 · 6 de 7 regiones con demanda y pronóstico/);
    assert.equal(await page.locator('#r-barras .ops-bar').count(), 7);
    assert.match(await texto(page, '#r-barras [data-gerencia="PENINSULAR"]'), /Pendiente en la última lectura · pronóstico 1,772 MW/);
    // Navegación nativa entre bloques: funciona por teclado y conserva la consulta.
    for (const id of ['demanda', 'comparacion', 'generacion']) {
      await page.locator(`.ops-section-nav a[href="#${id}"]`).focus();
      await page.keyboard.press('Enter');
      assert.equal(new URL(page.url()).hash, `#${id}`);
      assert.equal(await page.locator('#f-dia').inputValue(), '2026-12-05');
      assert.equal(await page.locator('#f-ambito').inputValue(), 'SIN');
      assert.equal(await page.locator('#f-hora').inputValue(), '7');
    }
    // El detalle regional empieza plegado; cifras, cobertura y pendientes siguen visibles.
    assert(await page.locator('#r-tabla').isHidden());
    assert.equal(await texto(page, '#r-detalle-titulo'), 'Ver detalle por región');
    assert.match(await texto(page, '#r-accion'), /Selecciona una región en las barras/);
    await page.locator('#r-detalle-titulo').focus();
    await page.keyboard.press('Enter');
    assert(await page.locator('#r-tabla').isVisible());
    const pen = await page.locator('#r-tabla tbody tr', { hasText: 'Peninsular' }).innerText();
    assert.match(pen, /—\s+1,772\s+—\s+—\s+Pendiente en la última lectura\s+06:10:06/);
    assert.match(await page.locator('#r-tabla tfoot').innerText(), /SIN · referencia\s+33,057/);
    assert.match(await texto(page, '#r-referencia'), /no se suma/i);
    await page.locator('#r-detalle-titulo').focus();
    await page.keyboard.press('Enter');
    assert(await page.locator('#r-tabla').isHidden());
    // A5 · la curva observada solo cubre H1–H7 y el pronóstico las 24 horas
    assert.equal(await page.locator('#c-curva circle.obs-pt').count(), 7);
    assert.equal(await page.locator('#c-curva circle.pron-pt').count(), 24);
    assert.equal(await page.locator('#c-curva polyline.pron').getAttribute('class'), 'pron');
    // A7 · generación semanal: muestra oficial S41–S43; S44 parcial fuera de la línea
    assert.match(await texto(page, '#g-ultima'), /S43/);
    assert.equal(await texto(page, '#g-anio'), '2026');
    assert.match(await texto(page, '#g-liquidacion'), /L0/);
    assert.equal(await texto(page, '#g-total'), '6,765.30 GWh');
    assert.match(await texto(page, '#g-corte'), /31.*oct.*2026/);
    assert.match(await texto(page, '#g-parcial'), /S44 · 6\/7 días · 144 registros observados/);
    assert.equal(await page.locator('#g-tabla tbody tr').count(), 53);
    assert.equal(await page.locator('#g-curva .gen-point').count(), 3);
    assert.equal(await page.locator('#g-curva .gen-band').count(), 0);
    assert.equal(await page.locator('#g-curva .gen-line').getAttribute('data-weeks'), '41,42,43');
    // Selección semanal independiente: gráfica, teclado, parciales, huecos y resize.
    assert.equal(await page.locator('#g-semana').inputValue(), '43');
    assert.equal(await texto(page, '#g-seleccion-energia'), '6,765.30 GWh');
    assert.match(await texto(page, '#g-seleccion-fechas'), /19.*oct.*2026.*25.*oct.*2026/);
    assert.match(await texto(page, '#g-seleccion-cobertura'), /Completa · 7\/7 días/);
    await page.locator('#g-curva .gen-hit[data-week="41"]').click();
    assert.equal(await page.locator('#g-semana').inputValue(), '41');
    assert.equal(await texto(page, '#g-seleccion-energia'), '7,260.63 GWh');
    await page.locator('#g-semana').focus();
    await page.keyboard.press('ArrowDown');
    assert.equal(await page.locator('#g-semana').inputValue(), '42');
    assert.equal(await page.locator('#g-curva .gen-selected-point').getAttribute('data-week'), '42');
    assert.equal(await page.locator('#f-dia').inputValue(), '2026-12-05');
    assert.equal(await page.locator('#f-ambito').inputValue(), 'SIN');
    assert.equal(await page.locator('#f-hora').inputValue(), '7');
    await page.selectOption('#g-semana', '44');
    assert.equal(await texto(page, '#g-seleccion-energia'), '5,773.34 GWh parciales');
    assert.match(await texto(page, '#g-seleccion-cobertura'), /Parcial · 6\/7 días · 144 registros. Fuera de la línea/);
    assert.equal(await page.locator('#g-curva .gen-selected-point').count(), 0);
    await page.selectOption('#g-semana', '1');
    assert.equal(await texto(page, '#g-seleccion-energia'), 'Sin dato');
    assert.equal(await texto(page, '#g-seleccion-banda'), 'Sin banda');
    assert.match(await texto(page, '#g-seleccion-anios'), /Sin años completos/);
    await page.setViewportSize({ width: 390, height: 900 });
    assert.equal(await page.locator('#g-semana').inputValue(), '1');
    assert.equal(await page.locator('#g-curva .gen-selected-line').getAttribute('data-week'), '1');
    assert.equal(await page.locator('#g-curva .gen-selected-point').count(), 0);
    assert(await sinDesborde(page), 'ficha de selección sin desborde al redimensionar');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.selectOption('#g-semana', '41');
    await page.screenshot({ path: `${SHOTS}/operacion-1440.png`, fullPage: true });

    // ---- Peninsular: H7 pendiente con su propio sello; H6 con dato solo al pedirlo ----
    await page.locator('#r-barras [data-gerencia="PENINSULAR"]').click();
    assert.equal(await page.locator('#f-ambito').inputValue(), 'PENINSULAR');
    assert.equal(await page.locator('#f-hora').inputValue(), '7', 'la hora se conserva al abrir la región');
    assert.equal(await texto(page, '#k-demanda'), '—');
    assert.match(await texto(page, '#k-demanda-nota'), /Pendiente en la última lectura · consulta 06:10:06 CDMX/);
    assert.equal(await texto(page, '#k-pronostico'), '1,772 MW');
    assert.equal(await texto(page, '#k-desvio'), '—');
    assert.equal(await page.locator('.ops-levels [aria-pressed="true"]').innerText(), 'Regiones del SIN');
    await page.locator('#b-ultima').click();
    assert.equal(await page.locator('#f-hora').inputValue(), '6');
    assert.equal(await texto(page, '#k-demanda'), '1,878 MW');
    assert.equal(await texto(page, '#k-pronostico'), '1,831 MW');
    assert.match(await texto(page, '#r-cobertura'), /H6 · .* 7 de 7 regiones/);

    // ---- Niveles: BCA activa «Sistemas»; volver a regiones devuelve SIN conservando fecha y hora ----
    await page.selectOption('#f-ambito', 'BCA');
    assert.equal(await page.locator('.ops-levels [aria-pressed="true"]').innerText(), 'Sistemas');
    assert.equal(await page.locator('#r-barras .ops-bar').count(), 3);
    assert.equal(await page.locator('#r-referencia button').count(), 0);
    assert.equal(await texto(page, '#r-detalle-titulo'), 'Ver detalle por sistema');
    assert.match(await texto(page, '#r-accion'), /Selecciona un sistema en las barras/);
    await page.locator('#r-barras [data-gerencia="SIN"]').click();
    assert.equal(await page.locator('.ops-levels [aria-pressed="true"]').innerText(), 'Sistemas', 'pulsar una fila conserva el nivel');
    await page.selectOption('#f-ambito', 'BCS');
    await page.locator('.ops-levels [data-nivel="regiones"]').click();
    assert.equal(await page.locator('#f-ambito').inputValue(), 'SIN');
    assert.equal(await page.locator('#f-hora').inputValue(), '6');
    assert.equal(await texto(page, '#r-detalle-titulo'), 'Ver detalle por región');

    // ---- Consulta histórica: otro día conserva la hora y no lleva alarma ----
    await page.selectOption('#f-dia', '2026-12-04');
    await page.locator('#d-contexto', { hasText: 'Consulta histórica' }).waitFor();
    assert.equal(await page.locator('#f-hora').inputValue(), '6');
    assert.match(await texto(page, '#d-estado'), /Última lectura guardada de ese día/);
    assert.doesNotMatch(await texto(page, '#d-estado'), /Atrasada/);
    assert.equal(await page.locator('#g-semana').inputValue(), '41', 'cambiar ámbito, hora y día en A/B conserva la semana de C');
    await page.selectOption('#f-dia', '2026-12-05');

    // ---- A6 · actualización fallida tras una lectura válida: se conserva con aviso ----
    page.feed['metadata.json'] = 500;
    await page.locator('#b-actualizar').click();
    await page.locator('#d-aviso:not([hidden])').waitFor();
    assert.match(await texto(page, '#d-aviso'), /No se pudo actualizar .* Se conserva la lectura válida/);
    assert.equal(await texto(page, '#k-demanda'), '32,882 MW', 'SIN H6 de la última lectura válida');
    // Un día no cargado que falla no hereda cifras de otro día
    page.feed['2026-12-03.csv'] = 500;
    await page.selectOption('#f-dia', '2026-12-03');
    await page.locator('#d-error:not([hidden])').waitFor();
    assert(await page.locator('#d-contenido').isHidden());
    assert(await page.locator('#r-detalle').isHidden(), 'un fallo no deja un detalle vacío o incompatible');
    assert(await page.locator('#g-contenido').isVisible(), 'la generación sigue visible');
    await ctx.close();

    // ---- Global reciente, filas con valor válido y lectura antigua: el aviso no depende de abrir la tabla ----
    const filasAntiguas = csv5.split('\n').map((l, i) => {
      if (!i || !l) return l;
      const c = l.split(',');
      if (['NORTE', 'SIN'].includes(c[1]) && c[2] === '7') c[8] = '2026-12-05T11:10:05Z';
      return c.join(',');
    }).join('\n');
    ({ page, ctx } = await abrir(390, { archivos: { '2026-12-05.csv': filasAntiguas } }));
    await page.locator('#d-contenido').waitFor();
    assert.match(await texto(page, '#d-estado'), /Al día/);
    assert(await page.locator('#r-tabla').isHidden());
    const avisoNorte = page.locator('#r-barras [data-gerencia="NORTE"] .ops-row-warn');
    assert(await avisoNorte.isVisible());
    assert.match(await avisoNorte.textContent(), /Consulta 05:10:05 CDMX · lectura retrasada, hace 2 h 09 min/);
    assert.match(await texto(page, '#r-barras [data-gerencia="NORTE"] .ops-bar-value'), /\+2\.73 % · \+73 MW/);
    assert.match(await page.locator('#r-barras [data-gerencia="NORTE"]').getAttribute('aria-label'), /lectura retrasada/);
    assert.match(await texto(page, '#r-referencia .ops-row-warn'), /05:10:05 CDMX · lectura retrasada/);
    assert(await sinDesborde(page), 'avisos por fila sin desborde a 390px');
    await page.selectOption('#f-dia', '2026-12-04');
    await page.locator('#d-contexto', { hasText: 'Consulta histórica' }).waitFor();
    assert.equal(await page.locator('#comparacion .ops-row-warn').count(), 0, 'consulta histórica sin alarma de datos actuales');
    await ctx.close();

    // ---- Fuente retrasada: 15:00Z = 09:00 CDMX, 1 h 49 min 55 s después de la consulta global (07:10:05) ----
    ({ page, ctx } = await abrir(1440, { ahora: new Date('2026-12-05T15:00:00Z') }));
    await page.locator('#d-contenido').waitFor();
    assert.match(await texto(page, '#d-estado'), /Atrasada/);
    assert.match(await texto(page, '#r-barras [data-gerencia="PENINSULAR"] .ops-row-warn'), /Consulta 06:10:06 CDMX · lectura retrasada, hace 2 h 49 min/);
    await ctx.close();

    // ---- Día siguiente sin abrir: «Último día disponible» ----
    ({ page, ctx } = await abrir(1440, { ahora: new Date('2026-12-06T18:00:00Z') }));
    await page.locator('#d-contenido').waitFor();
    assert.match(await texto(page, '#d-contexto'), /Último día disponible/);
    await ctx.close();

    // ---- Día sin observaciones: H1 de referencia, pronóstico sí, observado y desvío vacíos ----
    const vacio = csv5.split('\n').map((l, i) => {
      if (!i || !l) return l;
      const c = l.split(','); c[3] = ''; c[5] = ''; c[7] = 'pendiente'; return c.join(',');
    }).join('\n');
    ({ page, ctx } = await abrir(390, { archivos: { '2026-12-05.csv': vacio } }));
    await page.locator('#d-contenido').waitFor();
    assert.equal(await page.locator('#f-hora').inputValue(), '1');
    assert.match(await texto(page, '#d-nota-hora'), /Sin observaciones publicadas/);
    assert.equal(await texto(page, '#k-demanda'), '—');
    assert.equal(await texto(page, '#k-pronostico'), '36,012 MW');
    assert(await page.locator('#b-ultima').isDisabled());
    assert.match(await texto(page, '#r-cobertura'), /0 de 7 regiones/);
    await ctx.close();

    // ---- A6 · CSV inválido: error del módulo, generación visible; reintento recupera ----
    ({ page, ctx } = await abrir(1440, { archivos: { '2026-12-05.csv': csv5.replace('SIN,7,33057,', 'SIN,7,0,') } }));
    await page.locator('#d-error:not([hidden])').waitFor();
    assert.match(await texto(page, '#d-error'), /no cumple el contrato/);
    await page.locator('#g-contenido').waitFor();
    page.feed['2026-12-05.csv'] = undefined;
    await page.locator('#d-reintentar').click();
    await page.locator('#d-contenido').waitFor();
    assert.equal(await texto(page, '#k-demanda'), '33,057 MW');
    await ctx.close();

    // ---- A6 · generación caída: la demanda sigue ----
    ({ page, ctx } = await abrir(1440, { generacion: { status: 404, body: 'no' } }));
    await page.locator('#g-error:not([hidden])').waitFor();
    await page.locator('#d-contenido').waitFor();
    assert.equal(await texto(page, '#k-demanda'), '33,057 MW');
    await ctx.close();

    // ---- C · banda con años reales, cero válido y parcial sin total publicado ----
    const seleccion = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'generacion-semanal.json'), 'utf8'));
    seleccion.history.available_years = [2021, 2023];
    Object.assign(seleccion.weeks[0], { current_gwh: 0, historical_years: [2021, 2023], historical_min_gwh: 5000, historical_max_gwh: 8000 });
    seleccion.weeks[1].historical_years = [2021];
    seleccion.weeks[3].partial_gwh = null;
    ({ page, ctx } = await abrir(390, { generacion: { body: JSON.stringify(seleccion), contentType: 'application/json' } }));
    await page.locator('#g-contenido').waitFor();
    await page.selectOption('#g-semana', '41');
    assert.equal(await texto(page, '#g-seleccion-energia'), '0.00 GWh');
    assert.equal(await texto(page, '#g-seleccion-banda'), '5,000.00–8,000.00 GWh');
    assert.equal(await texto(page, '#g-seleccion-anios'), '2 años · 2021, 2023');
    assert.equal(await page.locator('#g-curva .gen-selected-point').count(), 1);
    await page.selectOption('#g-semana', '42');
    assert.equal(await texto(page, '#g-seleccion-banda'), 'Sin banda');
    assert.match(await texto(page, '#g-seleccion-anios'), /1 año \(2021\); se requieren al menos 2/);
    await page.selectOption('#g-semana', '44');
    assert.equal(await texto(page, '#g-seleccion-energia'), 'Total parcial no publicado');
    assert.equal(await page.locator('#g-curva .gen-selected-point').count(), 0);
    await ctx.close();

    // ---- A9 · 320/390/1440 sin desborde; capturas móviles; teclado ----
    for (const w of [390, 320]) {
      ({ page, ctx } = await abrir(w, { tactil: true }));
      await page.locator('#d-contenido').waitFor(); await page.locator('#g-contenido').waitFor();
      await page.locator('#g-curva .gen-hit[data-week="44"]').tap();
      assert.equal(await page.locator('#g-semana').inputValue(), '44');
      assert.match(await texto(page, '#g-seleccion-energia'), /GWh parciales/);
      assert(await sinDesborde(page), `sin desborde horizontal a ${w}px`);
      await page.screenshot({ path: `${SHOTS}/operacion-${w}.png`, fullPage: true });
      await page.locator('#r-detalle-titulo').focus();
      await page.keyboard.press('Enter');
      assert(await page.locator('#r-tabla').isVisible());
      assert(await sinDesborde(page), `detalle regional abierto sin desborde a ${w}px`);
      await page.locator('#metodologia summary').click();
      assert(await sinDesborde(page), `metodología abierta sin desborde a ${w}px`);
      await ctx.close();
    }
    ({ page, ctx } = await abrir(1440));
    await page.locator('#d-contenido').waitFor();
    await page.locator('#r-barras [data-gerencia="NORTE"]').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#f-ambito').inputValue(), 'NORTE');
    assert.equal(await page.locator('button[title]').count(), 0, 'sin ayudas largas en botones');

    // ---- A8 · recorrido Mercados → Operación → Precios / Mapa ----
    await page.goto(new URL('../mercados/', BASE).href);
    assert.match(await texto(page, '#mem-title'), /MEM Monitor/);
    assert.match(await page.locator('article', { has: page.locator('#mem-title') }).textContent(), /Operación y fundamentos/);
    await page.locator('a[href="../mem-monitor/"]').click();
    await page.locator('#d-contenido').waitFor();
    assert.equal(await page.locator('.ops-tabs a[aria-current="page"]').innerText(), 'Operación');
    assert.equal(await page.locator('.ops-tabs a').nth(1).getAttribute('href'), 'https://pml-explorer.streamlit.app/');
    await page.locator('.ops-tabs a[href="mapa.html"]').click();
    await page.locator('#map-content').waitFor();
    await page.locator('.monitor-tabs a[href="./"]').click();
    await page.locator('#d-contenido').waitFor();
    await page.locator('.ops-tabs a[href="../mercados/"]').click();
    await page.locator('#tools-title').waitFor();
    await ctx.close();

    assert.deepEqual(errores, []);
    console.log('PASS: A2/A3 muestra fija (SIN H7, máximo, 6/7, Peninsular H7/H6), navegación entre bloques, detalle regional plegable, avisos de filas antiguas con global reciente, niveles, histórico, actualización fallida, día que falla, fuente atrasada, último día, día sin observaciones, CSV inválido, generación caída, 320/390/1440, teclado, recorrido Mercados/Operación/Precios/Mapa.');
  } finally { await browser.close(); }
})().catch((error) => { console.error(error); process.exit(1); });
