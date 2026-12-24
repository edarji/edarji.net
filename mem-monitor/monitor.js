/* MEM Monitor · México · Operación y fundamentos (edarji.net#18).
   A · Demanda del día frente a pronóstico (feed público «demanda v1»), B · comparación a una misma hora,
   C · generación semanal y banda histórica (data/generacion-semanal.json).
   Demanda y generación cargan y fallan por separado; cada contrato tiene su propio módulo. */
(() => {
  'use strict';
  const D = window.MEMDemanda;
  const G = window.MEMGeneracionSemanal;
  const $ = (id) => document.getElementById(id);
  const ZONA = D.ZONA;
  const MENOS = '−';

  // ---------- formato ----------
  const entero = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 0 });
  const dos = new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const mw = (v) => (v === null ? '—' : `${v < 0 ? MENOS : ''}${entero.format(Math.abs(v))}`);
  const conSigno = (v, f) => (v === null ? '—' : `${v > 0 ? '+' : v < 0 ? MENOS : ''}${f.format(Math.abs(v))}`);
  const horaCDMX = (sello, segundos = false) => new Intl.DateTimeFormat('es-MX', {
    timeZone: ZONA, hour: '2-digit', minute: '2-digit', ...(segundos ? { second: '2-digit' } : {}), hourCycle: 'h23',
  }).format(new Date(sello));
  const fechaHoraCDMX = (sello) => new Intl.DateTimeFormat('es-MX', { timeZone: ZONA, day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(sello));
  const fechaLarga = (dia) => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${dia}T12:00:00Z`));
  const hace = (min) => {
    if (min < 60) return `hace ${min} min`;
    const h = Math.floor(min / 60); const r = min % 60;
    if (h < 48) return r ? `hace ${h} h ${String(r).padStart(2, '0')} min` : `hace ${h} h`;
    return `hace ${Math.floor(h / 24)} días`;
  };
  const nombre = (g) => (g === 'SIN' ? 'SIN' : D.NOMBRES[g]);
  const el = (tag, attrs = {}, ...hijos) => {
    const n = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => { if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v); });
    hijos.forEach((h) => n.append(h));
    return n;
  };
  function tabla(destino, encabezados, filas, caption, pie) {
    const t = el('table');
    t.createCaption().textContent = caption;
    const head = t.createTHead().insertRow();
    encabezados.forEach((txt) => head.append(el('th', { scope: 'col', text: txt })));
    const body = t.createTBody();
    filas.forEach((fila) => { const tr = body.insertRow(); fila.forEach((c, i) => { const td = i === 0 ? el('th', { scope: 'row' }) : tr.insertCell(); if (c instanceof Node) td.append(c); else td.textContent = c; if (i === 0) tr.append(td); }); });
    if (pie) { const tr = t.createTFoot().insertRow(); pie.forEach((c, i) => { const td = i === 0 ? el('th', { scope: 'row' }) : tr.insertCell(); if (c instanceof Node) td.append(c); else td.textContent = c; if (i === 0) tr.append(td); }); }
    $(destino).replaceChildren(t);
  }
  const ahora = () => Date.now();
  const hoy = () => D.fechaCDMX(ahora());

  async function texto(url, recargar) {
    const final = recargar ? `${url}?v=${ahora()}` : url;
    const r = await fetch(final, { cache: recargar ? 'reload' : 'default', signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`HTTP ${r.status} en ${url.split('/').pop()}`);
    return r.text();
  }

  // ---------- A · Demanda ----------
  const estado = {
    meta: null, dia: null, ambito: 'SIN', hora: 1, nivel: 'regiones',
    dias: new Map(), // dia -> {filas, leido (ms)}: última lectura válida de cada consulta
    aviso: null, error: null,
  };

  function lecturaDelDia(filas) {
    return filas.reduce((m, f) => (Date.parse(f.consultado) > Date.parse(m) ? f.consultado : m), filas[0].consultado);
  }

  async function cargarDia(dia, recargar) {
    const csv = await texto(`${D.URL_BASE}/${dia}.csv`, recargar);
    const filas = D.leerCSV(csv, dia);
    estado.dias.set(dia, { filas, leido: ahora() });
    return filas;
  }

  function mostrarError(error) {
    estado.error = error;
    $('d-contenido').hidden = true;
    $('d-error').hidden = false;
    const invalido = error instanceof D.DemandaInvalida;
    $('d-error').querySelector('p').textContent = invalido
      ? `La demanda publicada no cumple el contrato «demanda v1» (${error.message}). No se muestra ninguna cifra.`
      : `No se pudo leer la demanda publicada (${error.message}). La generación semanal sigue disponible más abajo.`;
    $('d-estado').textContent = 'Demanda no disponible.';
    ['r-cobertura', 'r-referencia', 'r-barras', 'r-tabla'].forEach((id) => $(id).replaceChildren());
    $('r-detalle').hidden = true;
    $('r-accion').hidden = true;
    $('r-cobertura').textContent = 'Sin datos de demanda para comparar.';
    console.error('MEM Monitor · demanda:', error);
  }

  async function iniciarDemanda() {
    $('d-error').hidden = true;
    $('d-estado').textContent = 'Cargando la demanda publicada…';
    try {
      const meta = D.leerMetadata(await texto(`${D.URL_BASE}/metadata.json`));
      estado.meta = meta;
      const dia = estado.dia && meta.dias.includes(estado.dia) ? estado.dia : meta.dias.at(-1);
      const filas = await cargarDia(dia);
      estado.dia = dia;
      if (!estado.iniciado) {
        estado.hora = D.ultimaHoraValida(filas, 'SIN') ?? 1;
        estado.iniciado = true;
      }
      estado.error = null; estado.aviso = null;
      llenarDias();
      renderDemanda();
    } catch (error) { mostrarError(error); }
  }

  async function actualizar() {
    const boton = $('b-actualizar');
    boton.disabled = true; boton.textContent = 'Actualizando…';
    const previo = estado.dias.get(estado.dia);
    const estabaEnUltima = previo && estado.hora === D.ultimaHoraValida(previo.filas, estado.ambito);
    try {
      const meta = D.leerMetadata(await texto(`${D.URL_BASE}/metadata.json`, true));
      const filas = await cargarDia(estado.dia, true);
      estado.meta = meta; estado.aviso = null;
      if (estabaEnUltima) estado.hora = D.ultimaHoraValida(filas, estado.ambito) ?? estado.hora;
      llenarDias();
    } catch (error) {
      // Se conserva la última lectura válida de ESTA consulta, con su fecha y un aviso.
      estado.aviso = { error, cuando: ahora() };
      console.error('MEM Monitor · actualización:', error);
    }
    boton.disabled = false; boton.textContent = 'Actualizar';
    renderDemanda();
  }

  async function cambiarDia(dia) {
    estado.dia = dia; estado.aviso = null;
    if (!estado.dias.has(dia)) {
      $('d-estado').textContent = `Cargando ${fechaLarga(dia)}…`;
      try { await cargarDia(dia); } catch (error) { mostrarError(error); return; }
    }
    estado.error = null;
    $('d-error').hidden = true;
    renderDemanda();
  }

  function llenarDias() {
    const sel = $('f-dia');
    const dias = [...estado.meta.dias].reverse();
    sel.replaceChildren(...dias.map((d, i) => el('option', { value: d, text: `${fechaLarga(d)}${i === 0 ? ' · último publicado' : ''}` })));
    sel.value = estado.dia;
    const horas = $('f-hora');
    if (!horas.options.length) horas.replaceChildren(...Array.from({ length: 24 }, (_, i) => el('option', { value: String(i + 1), text: `H${i + 1} · ${D.tramoHora(i + 1)}` })));
    ['f-dia', 'f-ambito', 'f-hora', 'b-actualizar'].forEach((id) => { $(id).disabled = false; });
  }

  function retrasoFila(c, diaEsHoy) {
    if (!diaEsHoy || !c.consultado) return null;
    const f = D.frescura(c.consultado, estado.dia, ahora());
    return f.estado === 'atrasada' ? f : null;
  }

  function avisoRetraso(c, diaEsHoy) {
    const retraso = retrasoFila(c, diaEsHoy);
    return retraso ? `Consulta ${horaCDMX(c.consultado, true)} CDMX · lectura retrasada, ${hace(retraso.minutos)}` : '';
  }

  function notaFila(c, diaEsHoy) {
    if (!c.fila) return 'Sin fila publicada para esta hora';
    const partes = [];
    if (c.estado === 'pendiente') partes.push('Pendiente en la última lectura');
    else if (c.estado === 'sin_dato') partes.push('Sin dato en la última lectura');
    else if (c.estado === 'no_acreditada') partes.push('H24 no acreditada: se observó un valor que repetía la H23');
    partes.push(`consulta ${horaCDMX(c.consultado, true)} CDMX`);
    const retraso = retrasoFila(c, diaEsHoy);
    if (retraso) partes.push(`lectura retrasada, ${hace(retraso.minutos)}`);
    return partes.join(' · ');
  }

  function renderDemanda() {
    const entrada = estado.dias.get(estado.dia);
    if (!entrada || !estado.meta) return;
    const { filas } = entrada;
    const ultimo = estado.meta.dias.at(-1);
    const esHoy = estado.dia === hoy();
    $('d-contenido').hidden = false; $('d-error').hidden = true;
    $('f-dia').value = estado.dia; $('f-ambito').value = estado.ambito; $('f-hora').value = String(estado.hora);

    // contexto y estado de actualización
    if (estado.dia !== ultimo) $('d-contexto').textContent = `Consulta histórica · ${fechaLarga(estado.dia)}`;
    else if (ultimo < hoy()) $('d-contexto').textContent = `Último día disponible: ${fechaLarga(ultimo)}`;
    else $('d-contexto').textContent = `Hoy · ${fechaLarga(estado.dia)}`;
    if (estado.dia === ultimo) {
      const f = D.frescura(estado.meta.ultima_lectura, estado.dia, ahora());
      const etiqueta = f.estado === 'al_dia' ? 'Al día' : f.estado === 'atrasada' ? 'Atrasada: más de 90 min sin una lectura nueva' : 'Día anterior a hoy';
      $('d-estado').textContent = `Consulta global a CENACE: ${fechaHoraCDMX(estado.meta.ultima_lectura)} CDMX · ${hace(f.minutos)} · ${etiqueta}`;
      $('d-estado').dataset.estado = f.estado;
    } else {
      $('d-estado').textContent = `Última lectura guardada de ese día: ${fechaHoraCDMX(lecturaDelDia(filas))} CDMX`;
      $('d-estado').dataset.estado = 'historico';
    }
    $('m-generado').textContent = estado.meta.generado_utc ? `${fechaHoraCDMX(estado.meta.generado_utc)} CDMX` : 'no declarado';
    const aviso = $('d-aviso');
    aviso.hidden = !estado.aviso;
    if (estado.aviso) aviso.textContent = `No se pudo actualizar (${horaCDMX(estado.aviso.cuando)} CDMX: ${estado.aviso.error.message}). Se conserva la lectura válida cargada a las ${horaCDMX(entrada.leido)} CDMX (${hace(D.minutos(new Date(entrada.leido).toISOString(), ahora()))}).`;

    // hora de corte
    const ultimaValida = D.ultimaHoraValida(filas, estado.ambito);
    $('b-ultima').disabled = ultimaValida === null;
    const notaHora = $('d-nota-hora');
    if (ultimaValida === null) {
      notaHora.hidden = false;
      notaHora.textContent = `Sin observaciones publicadas de ${nombre(estado.ambito)} en este día. H${estado.hora} queda como referencia de consulta: el pronóstico sigue disponible, observado y desvío quedan vacíos.`;
    } else { notaHora.hidden = true; }

    // 3 · cuatro cifras
    const c = D.cifras(filas, estado.ambito, estado.hora);
    const corte = `H${estado.hora} · ${D.tramoHora(estado.hora)}`;
    $('k-demanda').textContent = c.demanda === null ? '—' : `${mw(c.demanda)} MW`;
    $('k-demanda-nota').textContent = `${corte} · ${notaFila(c, esHoy)}`;
    $('k-pronostico').textContent = c.pronostico === null ? '—' : `${mw(c.pronostico)} MW`;
    $('k-pronostico-nota').textContent = c.pronostico === null ? `${corte} · sin pronóstico publicado` : `${corte} · disponible en la última lectura`;
    $('k-desvio').textContent = c.desvio.mw === null ? '—' : `${conSigno(c.desvio.mw, entero)} MW`;
    $('k-desvio').dataset.signo = c.desvio.mw === null ? '' : c.desvio.mw > 0 ? 'pos' : c.desvio.mw < 0 ? 'neg' : '';
    $('k-desvio-nota').textContent = c.desvio.mw === null ? 'Sin desvío: falta la demanda o el pronóstico'
      : `${c.desvio.pct === null ? 'sin %' : `${conSigno(c.desvio.pct, dos)} %`} · demanda − pronóstico`;
    $('k-maximo').textContent = c.maximo ? `${mw(c.maximo.valor)} MW` : '—';
    $('k-maximo-nota').textContent = `${c.maximo ? `H${c.maximo.hora} · ` : ''}${c.cobertura.con_dato}/${c.cobertura.horas} horas con dato entre H1 y H${estado.hora}`;

    // 4 · curva
    $('c-titulo').textContent = `${nombre(estado.ambito)} · ${fechaLarga(estado.dia)} · corte ${corte}`;
    const puntos = D.serie(filas, estado.ambito);
    dibujarCurva(puntos);
    tabla('c-tabla', ['Hora', 'Tramo CDMX', 'Demanda MW', 'Pronóstico MW', 'Desvío MW', 'Estado', 'Consulta CDMX'],
      puntos.map((p) => {
        const x = D.cifras(filas, estado.ambito, p.hora);
        const est = { ok: 'ok', pendiente: 'Pendiente en la última lectura', sin_dato: 'Sin dato', no_acreditada: 'No acreditada', sin_fila: 'Sin fila' }[x.estado];
        return [`H${p.hora}`, D.tramoHora(p.hora), mw(p.demanda), mw(p.pronostico), x.desvio.mw === null ? '—' : conSigno(x.desvio.mw, entero), est, x.consultado ? horaCDMX(x.consultado) : '—'];
      }), `${nombre(estado.ambito)} · ${estado.dia} · MW por hora CENACE`);
    const csvUrl = `${D.URL_BASE}/${estado.dia}.csv`;
    $('m-csv').href = csvUrl; $('m-csv').textContent = `CSV de demanda · ${estado.dia} ↓`;
    $('m-meta').href = `${D.URL_BASE}/metadata.json`;

    renderComparacion(filas, esHoy);
  }

  function dibujarCurva(puntos) {
    const host = $('c-curva');
    const W = Math.max(280, Math.round(host.clientWidth || 720));
    const H = W < 560 ? 230 : 300;
    const m = { l: W < 560 ? 46 : 62, r: 12, t: 14, b: 30 };
    const valores = puntos.flatMap((p) => [p.demanda, p.pronostico]).filter((v) => v !== null);
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
    svg.setAttribute('role', 'img');
    const add = (tag, attrs, contenido, padre = svg) => { const n = document.createElementNS(ns, tag); Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v)); if (contenido !== undefined) n.textContent = contenido; padre.append(n); return n; };
    if (!valores.length) { host.replaceChildren(el('p', { class: 'ops-note', text: 'Sin demanda ni pronóstico publicados para este ámbito y día.' })); return; }
    let lo = Math.min(...valores); let hi = Math.max(...valores);
    const pad = Math.max((hi - lo) * 0.08, hi * 0.01, 1); lo -= pad; hi += pad;
    const paso = (() => { const crudo = (hi - lo) / 4; const p = 10 ** Math.floor(Math.log10(crudo)); return [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= crudo); })();
    lo = Math.floor(lo / paso) * paso; hi = Math.ceil(hi / paso) * paso;
    const x = (h) => m.l + (h - 1) / 23 * (W - m.l - m.r);
    const y = (v) => m.t + (hi - v) / (hi - lo) * (H - m.t - m.b);
    for (let v = lo; v <= hi + paso / 2; v += paso) {
      add('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: 'grid' });
      add('text', { x: m.l - 8, y: y(v) + 4, 'text-anchor': 'end' }, entero.format(v));
    }
    const marcas = W < 560 ? [1, 6, 12, 18, 24] : [1, 3, 6, 9, 12, 15, 18, 21, 24];
    marcas.forEach((h) => add('text', { x: x(h), y: H - 8, 'text-anchor': 'middle' }, `H${h}`));
    // corte
    add('line', { x1: x(estado.hora), x2: x(estado.hora), y1: m.t, y2: H - m.b, class: 'cut' });
    add('text', { x: Math.min(x(estado.hora) + 6, W - m.r - 30), y: m.t + 12, class: 'cut-label' }, `H${estado.hora}`);
    const linea = (campo, clase, etiqueta) => D.tramos(puntos, campo).forEach((t) => {
      if (t.length > 1) add('polyline', { points: t.map((p) => `${x(p.hora)},${y(p.valor)}`).join(' '), class: clase });
      t.forEach((p) => { const c = add('circle', { cx: x(p.hora), cy: y(p.valor), r: campo === 'demanda' ? 3 : 2, class: `${clase}-pt` }); add('title', {}, `${etiqueta} H${p.hora}: ${entero.format(p.valor)} MW`, c); });
    });
    linea('pronostico', 'pron', 'Pronóstico');
    linea('demanda', 'obs', 'Demanda observada');
    const obs = puntos.filter((p) => p.demanda !== null).length;
    svg.setAttribute('aria-label', `Demanda observada (línea continua, ${obs} horas con dato) y pronóstico (línea discontinua) de ${nombre(estado.ambito)} el ${estado.dia}, corte en H${estado.hora}. Valores completos en «Ver valores por hora».`);
    host.replaceChildren(svg);
  }

  // ---------- B · Comparación a la misma hora ----------
  function renderComparacion(filas, esHoy) {
    const r = D.comparacion(filas, estado.nivel, estado.hora);
    document.querySelectorAll('.ops-levels button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.nivel === estado.nivel)));
    $('r-nivel-titulo').textContent = estado.nivel === 'regiones' ? 'región del SIN' : 'sistema';
    const unidad = estado.nivel === 'regiones' ? 'regiones' : 'sistemas';
    $('r-detalle-titulo').textContent = `Ver detalle por ${estado.nivel === 'regiones' ? 'región' : 'sistema'}`;
    $('r-accion').textContent = `Selecciona ${estado.nivel === 'regiones' ? 'una región' : 'un sistema'} en las barras para consultar su curva con el mismo día y hora.`;
    $('r-detalle').hidden = false;
    $('r-accion').hidden = false;
    $('r-cobertura').textContent = `${fechaLarga(estado.dia)} · H${estado.hora} · ${D.tramoHora(estado.hora)} · ${r.cobertura.completas} de ${r.cobertura.total} ${unidad} con demanda y pronóstico`;

    const ref = $('r-referencia');
    ref.replaceChildren();
    if (r.referencia) {
      const s = r.referencia;
      const b = el('button', { type: 'button', class: 'ops-ref-btn', 'data-gerencia': 'SIN' });
      b.append(el('span', { class: 'ops-ref-kicker', text: 'Referencia agregada · no se suma a las regiones' }),
        el('span', { text: `SIN · ${s.demanda === null ? notaFila(s, esHoy) : `${mw(s.demanda)} MW`} · pronóstico ${mw(s.pronostico)} MW · desvío ${s.desvio.mw === null ? '—' : `${conSigno(s.desvio.mw, entero)} MW (${s.desvio.pct === null ? 'sin %' : `${conSigno(s.desvio.pct, dos)} %`})`}` }));
      const aviso = avisoRetraso(s, esHoy);
      if (aviso && s.demanda !== null) b.append(el('span', { class: 'ops-row-warn', text: aviso }));
      if (estado.ambito === 'SIN') b.setAttribute('aria-current', 'true');
      ref.append(b);
    }

    const escala = Math.max(1, ...r.filas.map((x) => Math.abs(x.desvio.pct ?? 0)));
    $('r-barras').replaceChildren(...r.filas.map((x) => {
      const b = el('button', { type: 'button', class: 'ops-bar', 'data-gerencia': x.gerencia });
      if (x.gerencia === estado.ambito) b.setAttribute('aria-current', 'true');
      const pista = el('span', { class: 'ops-bar-track', 'aria-hidden': 'true' });
      if (x.desvio.pct !== null) {
        const ancho = Math.abs(x.desvio.pct) / escala * 50;
        const relleno = el('span', { class: `ops-bar-fill ${x.desvio.pct < 0 ? 'neg' : 'pos'}` });
        relleno.style.width = `${ancho}%`;
        relleno.style[x.desvio.pct < 0 ? 'right' : 'left'] = '50%';
        pista.append(relleno);
      }
      const valor = x.desvio.mw === null
        ? (x.estado === 'pendiente' ? `Pendiente en la última lectura · pronóstico ${mw(x.pronostico)} MW` : `Sin demanda · pronóstico ${mw(x.pronostico)} MW`)
        : `${x.desvio.pct === null ? 'sin %' : `${conSigno(x.desvio.pct, dos)} %`} · ${conSigno(x.desvio.mw, entero)} MW`;
      b.append(el('span', { class: 'ops-bar-name', text: nombre(x.gerencia) }), pista, el('span', { class: `ops-bar-value${x.desvio.mw === null ? ' vacio' : ''}`, text: valor }));
      const aviso = avisoRetraso(x, esHoy);
      if (aviso) b.append(el('span', { class: 'ops-row-warn', text: aviso }));
      b.setAttribute('aria-label', `${nombre(x.gerencia)}: ${valor}.${aviso ? ` ${aviso}.` : ''} Ver su curva.`);
      return b;
    }));

    const fila = (x) => {
      const consulta = x.consultado ? `${horaCDMX(x.consultado, true)}${retrasoFila(x, esHoy) ? ' · retrasada' : ''}` : '—';
      const est = x.estado === 'pendiente' ? 'Pendiente en la última lectura' : x.estado === 'sin_dato' ? 'Sin dato' : x.estado === 'no_acreditada' ? 'No acreditada' : x.estado === 'sin_fila' ? 'Sin fila' : 'ok';
      return [nombre(x.gerencia), mw(x.demanda), mw(x.pronostico), x.desvio.mw === null ? '—' : conSigno(x.desvio.mw, entero), x.desvio.pct === null ? '—' : conSigno(x.desvio.pct, dos), est, consulta];
    };
    tabla('r-tabla', ['Ámbito', 'Demanda MW', 'Pronóstico MW', 'Desvío MW', 'Desvío %', 'Estado', 'Consulta CDMX'],
      r.filas.map(fila), `${unidad === 'regiones' ? 'Regiones del SIN' : 'Sistemas'} · ${estado.dia} · H${estado.hora} (todas las filas a la misma hora)`,
      r.referencia ? [`SIN · referencia`, ...fila(r.referencia).slice(1)] : null);
  }

  // ---------- C · Generación semanal ----------
  let generacion = null;
  let anchoGeneracion = 0;
  let semanaGeneracion = null;
  const fechaCorta = (dia) => new Intl.DateTimeFormat('es-MX', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(`${dia}T12:00:00Z`));
  const rangoSemana = (r) => `${fechaCorta(r.start_date)} – ${fechaCorta(r.end_date)}`;

  async function cargarGeneracion() {
    $('g-error').hidden = true;
    $('g-estado').textContent = 'Cargando la generación semanal…';
    try {
      const r = await fetch('data/generacion-semanal.json', { cache: 'no-cache', signal: AbortSignal.timeout(10000) });
      if (!r.ok) throw new Error(`HTTP ${r.status} en generacion-semanal.json`);
      renderGeneracion(G.leer(await r.json()));
    } catch (error) {
      generacion = null;
      $('g-contenido').hidden = true; $('g-error').hidden = false;
      $('g-error').querySelector('p').textContent = `No se pudo leer la generación semanal (${error.message}). La demanda del día no depende de este bloque.`;
      $('g-estado').textContent = 'Generación no disponible.';
      console.error('MEM Monitor · generación:', error);
    }
  }

  function renderGeneracion(g) {
    const conservarSemana = generacion?.current_year === g.current_year && g.weeks.some((r) => r.week === semanaGeneracion);
    generacion = g;
    if (g.status === 'unavailable') {
      $('g-contenido').hidden = true;
      $('g-estado').textContent = `Generación semanal no disponible. Archivo generado: ${fechaHoraCDMX(g.generated_at)} CDMX.`;
      return;
    }
    const ultima = g.weeks.filter((r) => r.current_status === 'complete').at(-1);
    const parciales = g.weeks.filter((r) => r.current_status === 'partial');
    const parcial = parciales.at(-1);
    if (!conservarSemana) semanaGeneracion = ultima?.week ?? parcial?.week ?? 1;
    $('g-semana').replaceChildren(...g.weeks.map((r) => el('option', {
      value: r.week,
      text: `S${r.week} · ${r.current_status === 'complete' ? 'Completa' : r.current_status === 'partial' ? 'Parcial' : 'Sin dato'}`,
    })));
    $('g-total').textContent = ultima ? `${dos.format(ultima.current_gwh)} GWh` : '—';
    $('g-ultima').textContent = ultima ? `S${ultima.week} · ${rangoSemana(ultima)}` : 'Sin semanas completas publicadas';
    $('g-anio').textContent = String(g.current_year);
    $('g-liquidacion').textContent = g.source.liquidation || g.source.liquidation_policy;
    $('g-corte').textContent = g.source.last_observed_date ? fechaCorta(g.source.last_observed_date) : 'Sin registros';
    $('g-estado').textContent = `Descarga de la fuente: ${fechaHoraCDMX(g.fetched_at)} CDMX${g.status === 'stale' ? ' · descarga sin actualizar: consulta la fuente' : ''}. La línea termina en la última semana completa publicada.`;
    $('g-leyenda-anio').textContent = `${g.current_year} · semanas completas`;
    $('g-leyenda-historico').textContent = g.weeks.some((r) => r.historical_years.length >= 2)
      ? `Mín–máx ${G.aniosTexto(g.history.available_years)} · ≥2 años por semana`
      : `Sin banda histórica disponible (${g.history.from_year}–${g.history.to_year})`;
    $('g-parcial').hidden = !parcial;
    $('g-parcial').textContent = parcial
      ? `Última semana parcial: S${parcial.week} · ${parcial.days_observed}/7 días · ${parcial.hours_observed} registros observados${parcial.partial_gwh === null || parcial.partial_gwh === undefined ? '' : ` · ${dos.format(parcial.partial_gwh)} GWh publicados`}. Queda fuera de la línea.`
      : '';
    tabla('g-tabla', ['Semana', 'Fechas (lunes–domingo)', `${g.current_year} · GWh`, 'Cobertura del año', 'Mín · GWh', 'Máx · GWh', 'Años históricos'],
      g.weeks.map((r) => {
        const cobertura = r.current_status === 'complete' ? `Completa · 7/7 días · ${r.hours_observed} registros`
          : r.current_status === 'partial' ? `Parcial · ${r.days_observed}/7 días · ${r.hours_observed} registros${r.partial_gwh === null || r.partial_gwh === undefined ? '' : ` · ${dos.format(r.partial_gwh)} GWh parciales`}` : 'Sin dato';
        return [`S${r.week}`, rangoSemana(r), r.current_gwh === null ? '—' : dos.format(r.current_gwh), cobertura,
          r.historical_min_gwh === null ? '—' : dos.format(r.historical_min_gwh), r.historical_max_gwh === null ? '—' : dos.format(r.historical_max_gwh),
          r.historical_years.length ? `${r.historical_years.length} · ${G.aniosTexto(r.historical_years)}` : '0'];
      }), `Generación liquidada · SEN · año ISO ${g.current_year}. Cada fila es energía de esa semana; los parciales no entran en la línea. Mínimo y máximo requieren al menos dos años.`);
    $('g-contenido').hidden = false;
    seleccionarSemanaGeneracion(semanaGeneracion);
  }

  function seleccionarSemanaGeneracion(semana) {
    const r = generacion?.weeks.find((r) => r.week === semana);
    if (!r) return;
    semanaGeneracion = r.week;
    $('g-semana').value = String(r.week);
    $('g-seleccion-titulo').textContent = `Semana ${r.week} · ${generacion.current_year}`;
    $('g-seleccion-fechas').textContent = rangoSemana(r);
    $('g-seleccion-energia-label').textContent = `Generación · ${generacion.current_year}`;
    const completa = r.current_status === 'complete', parcial = r.current_status === 'partial';
    $('g-seleccion-energia').textContent = completa ? `${dos.format(r.current_gwh)} GWh`
      : parcial ? (r.partial_gwh == null ? 'Total parcial no publicado' : `${dos.format(r.partial_gwh)} GWh parciales`) : 'Sin dato';
    $('g-seleccion-cobertura').textContent = completa ? `Completa · 7/7 días · ${r.hours_observed} registros`
      : parcial ? `Parcial · ${r.days_observed}/7 días · ${r.hours_observed} registros. Fuera de la línea.` : 'Sin registros publicados para esta semana.';
    const anios = r.historical_years;
    $('g-seleccion-banda').textContent = anios.length >= 2
      ? `${dos.format(r.historical_min_gwh)}–${dos.format(r.historical_max_gwh)} GWh` : 'Sin banda';
    $('g-seleccion-anios').textContent = anios.length >= 2 ? `${anios.length} años · ${G.aniosTexto(anios)}`
      : anios.length === 1 ? `1 año (${anios[0]}); se requieren al menos 2.` : 'Sin años completos; se requieren al menos 2.';
    dibujarGeneracion();
  }

  function dibujarGeneracion() {
    if (!generacion || $('g-contenido').hidden) return;
    anchoGeneracion = $('g-curva').clientWidth || 960;
    $('g-curva').innerHTML = G.svg(generacion, anchoGeneracion, semanaGeneracion);
    const escala = G.dominio(generacion.weeks);
    $('g-nota').textContent = escala
      ? `Semanas ISO · lunes–domingo. Los huecos y las semanas parciales no se unen.${escala.lo > 0 ? ' Escala vertical ajustada; no inicia en cero.' : ''}`
      : 'Sin semanas completas ni banda histórica para dibujar. Los registros parciales, si existen, están en la tabla.';
  }

  // ---------- eventos ----------
  $('f-dia').addEventListener('change', (e) => cambiarDia(e.target.value));
  $('f-ambito').addEventListener('change', (e) => { estado.ambito = e.target.value; estado.nivel = D.nivelDe(estado.ambito); renderDemanda(); });
  $('f-hora').addEventListener('change', (e) => { estado.hora = Number(e.target.value); renderDemanda(); });
  $('b-ultima').addEventListener('click', () => {
    const h = D.ultimaHoraValida(estado.dias.get(estado.dia).filas, estado.ambito);
    if (h !== null) { estado.hora = h; renderDemanda(); }
  });
  $('b-actualizar').addEventListener('click', actualizar);
  $('d-reintentar').addEventListener('click', () => { if (estado.meta && estado.dia && !estado.dias.has(estado.dia)) cambiarDia(estado.dia); else iniciarDemanda(); });
  $('g-reintentar').addEventListener('click', cargarGeneracion);
  $('g-semana').addEventListener('change', (e) => seleccionarSemanaGeneracion(Number(e.target.value)));
  $('g-curva').addEventListener('click', (e) => {
    const semana = e.target.closest('.gen-hit[data-week]');
    if (semana) seleccionarSemanaGeneracion(Number(semana.dataset.week));
  });
  document.querySelector('.ops-levels').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-nivel]');
    if (!b || !estado.dias.has(estado.dia)) return;
    estado.nivel = b.dataset.nivel;
    if (!D.perteneceA(estado.ambito, estado.nivel)) estado.ambito = 'SIN';
    renderDemanda();
  });
  const abrirCurva = (e) => {
    const b = e.target.closest('button[data-gerencia]');
    if (!b) return;
    estado.ambito = b.dataset.gerencia; // conserva nivel, fecha y hora
    renderDemanda();
    document.getElementById('demanda').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  };
  $('r-barras').addEventListener('click', abrirCurva);
  $('r-referencia').addEventListener('click', abrirCurva);
  let ancho = 0;
  window.addEventListener('resize', () => {
    const w = $('c-curva').clientWidth;
    if (w && w !== ancho) { ancho = w; renderDemanda(); }
    const wg = $('g-curva').clientWidth;
    if (wg && wg !== anchoGeneracion) dibujarGeneracion();
  });
  setInterval(() => { if (!estado.error) renderDemanda(); }, 60000); // antigüedad recalculada cada minuto

  iniciarDemanda();
  cargarGeneracion();
})();
