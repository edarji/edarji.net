/* MEM Monitor · Operación y fundamentos (edarji.net#18).
   Lector del contrato público «demanda v1» (rama datos-demanda de edarji/pml-explorer-web), con las mismas reglas
   que demanda.py del explorador. Sin DOM: lo usan monitor.js en el navegador y las pruebas con Node.

   - MW por hora CENACE 1–24, hora final (H7 = 06:00–07:00), día de operación de Ciudad de México.
   - Celda vacía = sin dato (null), nunca 0. estado_demanda describe solo demanda_mw.
   - Cada CSV es la última lectura del día: la demanda real se revisa durante el día. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MEMDemanda = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const URL_BASE = 'https://raw.githubusercontent.com/edarji/pml-explorer-web/datos-demanda/demanda';
  const CONTRATO = 'demanda v1';
  const COLUMNAS = ['fecha', 'gerencia', 'hora', 'demanda_mw', 'pronostico_mw', 'generacion_mw', 'enlace_mw',
    'estado_demanda', 'consultado_utc'];
  // no_acreditada (pml-explorer-web#32, 2026-12-24): H24 de un día cerrado observada pero no acreditada como medición
  // (repetía la H23); demanda vacía, se trata como sin dato.
  const ESTADOS = new Set(['ok', 'pendiente', 'sin_dato', 'no_acreditada']);
  const SISTEMAS = ['SIN', 'BCA', 'BCS'];
  const REGIONES = ['CENTRAL', 'NORESTE', 'NOROESTE', 'NORTE', 'OCCIDENTAL', 'ORIENTAL', 'PENINSULAR'];
  const GERENCIAS = [...SISTEMAS, ...REGIONES];
  const NOMBRES = {
    SIN: 'SIN', BCA: 'Baja California', BCS: 'Baja California Sur', CENTRAL: 'Central', NORESTE: 'Noreste',
    NOROESTE: 'Noroeste', NORTE: 'Norte', OCCIDENTAL: 'Occidental', ORIENTAL: 'Oriental', PENINSULAR: 'Peninsular',
  };
  const AL_DIA_MIN = 90; // mismo umbral editorial que la vista PML: lectura de más de 90 min = atrasada
  const ZONA = 'America/Mexico_City';

  class DemandaInvalida extends Error {
    constructor(message) { super(message); this.name = 'DemandaInvalida'; }
  }
  const falla = (message) => { throw new DemandaInvalida(message); };

  const esFecha = (texto) => typeof texto === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(texto)
    && new Date(`${texto}T00:00:00Z`).toISOString().slice(0, 10) === texto;
  const esSello = (texto) => typeof texto === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(texto) && Number.isFinite(Date.parse(texto));

  /** Celda numérica: vacía -> null (Number('') daría un 0 aparente); texto no numérico o infinito -> error. */
  function numero(celda, columna, linea) {
    if (celda === '') return null;
    if (!/^-?\d+(\.\d+)?([eE][-+]?\d+)?$/.test(celda)) falla(`${columna} no numérico en la línea ${linea}`);
    const valor = Number(celda);
    if (!Number.isFinite(valor)) falla(`${columna} no finito en la línea ${linea}`);
    return valor;
  }

  /** Valida metadata.json (objeto ya parseado o texto). */
  function leerMetadata(entrada) {
    let m = entrada;
    if (typeof entrada === 'string') {
      try { m = JSON.parse(entrada); } catch (error) { falla(`metadata.json no es JSON: ${error.message}`); }
    }
    if (!m || typeof m !== 'object') falla('metadata.json vacío');
    if (m.contrato !== CONTRATO) falla(`contrato inesperado: ${JSON.stringify(m.contrato)}`);
    if (!Array.isArray(m.dias) || !m.dias.length || !m.dias.every(esFecha)) falla('metadata.json sin días válidos');
    if (m.dias.some((d, i) => i && d <= m.dias[i - 1])) falla('los días de metadata.json no están en orden');
    if (!esSello(m.ultima_lectura)) falla('ultima_lectura inválida');
    if (m.generado_utc !== undefined && !esSello(m.generado_utc)) falla('generado_utc inválido');
    return m;
  }

  /** Valida un CSV del contrato para el día `fecha`. Devuelve filas ordenadas por gerencia y hora. */
  function leerCSV(texto, fecha) {
    if (typeof texto !== 'string') falla('CSV vacío');
    const lineas = texto.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l !== '');
    if (lineas.length < 2) falla('el CSV no trae filas');
    if (lineas[0] !== COLUMNAS.join(',')) falla(`columnas inesperadas: ${lineas[0]}`);
    const vistos = new Set();
    const filas = lineas.slice(1).map((linea, i) => {
      const n = i + 2;
      if (linea.includes('"')) falla(`comillas no previstas en la línea ${n}`);
      const c = linea.split(',');
      if (c.length !== COLUMNAS.length) falla(`la línea ${n} no tiene ${COLUMNAS.length} columnas`);
      const [dia, gerencia, horaTexto, dem, pron, gen, enl, estado, consultado] = c;
      if (dia !== fecha) falla(`la línea ${n} es del ${dia}, no del ${fecha}`);
      if (!GERENCIAS.includes(gerencia)) falla(`gerencia fuera del contrato: ${gerencia}`);
      if (!/^\d{1,2}$/.test(horaTexto) || +horaTexto < 1 || +horaTexto > 24) falla(`hora fuera de 1–24 en la línea ${n}`);
      if (!ESTADOS.has(estado)) falla(`estado fuera del contrato: ${estado}`);
      if (!esSello(consultado)) falla(`consultado_utc inválido en la línea ${n}`);
      const hora = +horaTexto;
      const clave = `${gerencia}|${hora}`;
      if (vistos.has(clave)) falla(`hora repetida: ${gerencia} H${hora}`);
      vistos.add(clave);
      const fila = {
        fecha: dia, gerencia, hora,
        demanda: numero(dem, 'demanda_mw', n), pronostico: numero(pron, 'pronostico_mw', n),
        generacion: numero(gen, 'generacion_mw', n), enlace: numero(enl, 'enlace_mw', n),
        estado, consultado,
      };
      if (fila.demanda !== null && fila.demanda <= 0) falla(`demanda no positiva en la línea ${n} (un 0 nunca es demanda)`);
      if ((fila.demanda !== null) !== (estado === 'ok')) falla(`la demanda y su estado no coinciden en la línea ${n}`);
      return fila;
    });
    return filas.sort((a, b) => GERENCIAS.indexOf(a.gerencia) - GERENCIAS.indexOf(b.gerencia) || a.hora - b.hora);
  }

  const fila = (filas, gerencia, hora) => filas.find((f) => f.gerencia === gerencia && f.hora === hora) || null;
  const desvio = (demanda, pronostico) => {
    if (demanda === null || pronostico === null) return { mw: null, pct: null };
    return { mw: demanda - pronostico, pct: pronostico === 0 ? null : 100 * (demanda - pronostico) / pronostico };
  };

  /** Última hora con demanda válida (estado ok) de una gerencia, o null. */
  function ultimaHoraValida(filas, gerencia) {
    const ok = filas.filter((f) => f.gerencia === gerencia && f.estado === 'ok');
    return ok.length ? Math.max(...ok.map((f) => f.hora)) : null;
  }

  /** Cifras de una gerencia en la hora de corte H. Nada se completa: lo que falta queda en null. */
  function cifras(filas, gerencia, hora) {
    const f = fila(filas, gerencia, hora);
    const hasta = filas.filter((x) => x.gerencia === gerencia && x.hora <= hora && x.estado === 'ok');
    let maximo = null;
    hasta.forEach((x) => { if (!maximo || x.demanda > maximo.valor) maximo = { valor: x.demanda, hora: x.hora }; });
    const demanda = f ? f.demanda : null;
    const pronostico = f ? f.pronostico : null;
    return {
      gerencia, hora, fila: f, demanda, pronostico, estado: f ? f.estado : 'sin_fila',
      consultado: f ? f.consultado : null, desvio: desvio(demanda, pronostico),
      maximo, cobertura: { con_dato: hasta.length, horas: hora },
    };
  }

  /** 24 horas de una gerencia: {hora, demanda, pronostico, estado}. */
  function serie(filas, gerencia) {
    return Array.from({ length: 24 }, (_, i) => {
      const f = fila(filas, gerencia, i + 1);
      return { hora: i + 1, demanda: f ? f.demanda : null, pronostico: f ? f.pronostico : null, estado: f ? f.estado : 'sin_fila' };
    });
  }

  /** Tramos de horas consecutivas con valor: solo se unen horas contiguas; los huecos se conservan. */
  function tramos(puntos, campo) {
    const salida = [];
    let actual = [];
    puntos.forEach((p) => {
      if (p[campo] === null) { if (actual.length) salida.push(actual); actual = []; return; }
      if (actual.length && p.hora !== actual[actual.length - 1].hora + 1) { salida.push(actual); actual = []; }
      actual.push({ hora: p.hora, valor: p[campo] });
    });
    if (actual.length) salida.push(actual);
    return salida;
  }

  const nivelDe = (gerencia) => (gerencia === 'BCA' || gerencia === 'BCS' ? 'sistemas' : 'regiones');
  const miembros = (nivel) => (nivel === 'sistemas' ? SISTEMAS : REGIONES);
  const perteneceA = (gerencia, nivel) => (nivel === 'sistemas' ? SISTEMAS.includes(gerencia) : gerencia === 'SIN' || REGIONES.includes(gerencia));

  /** Comparación a una única fecha y hora. En «regiones», SIN va aparte como referencia y nunca se suma. */
  function comparacion(filas, nivel, hora) {
    const fichas = miembros(nivel).map((g) => cifras(filas, g, hora));
    const completas = fichas.filter((x) => x.demanda !== null && x.pronostico !== null).length;
    return {
      nivel, hora, filas: fichas,
      referencia: nivel === 'regiones' ? cifras(filas, 'SIN', hora) : null,
      cobertura: { completas, total: fichas.length },
    };
  }

  /** Antigüedad en minutos de un sello respecto de `ahora` (ms). */
  const minutos = (sello, ahora) => Math.max(0, Math.floor((ahora - Date.parse(sello)) / 60000));
  const fechaCDMX = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));

  /** Estado de una lectura: «historico» si el día no es hoy en CDMX; si es hoy, «al_dia» o «atrasada» (>90 min). */
  function frescura(sello, fecha, ahora) {
    const min = minutos(sello, ahora);
    if (fecha !== fechaCDMX(ahora)) return { estado: 'historico', minutos: min };
    return { estado: min > AL_DIA_MIN ? 'atrasada' : 'al_dia', minutos: min };
  }

  const tramoHora = (h) => `${String(h - 1).padStart(2, '0')}:00–${String(h).padStart(2, '0')}:00`;

  /** Generación mensual del contrato actual de monitor.json, validada sola: un fallo de demanda no la afecta. */
  function leerGeneracion(data) {
    const g = data && data.generation;
    if (!data || data.schema_version !== 2) falla('monitor.json con esquema inesperado');
    if (!g || g.unit !== 'MWh' || g.system !== 'SEN' || !Array.isArray(g.items)) falla('bloque de generación inválido');
    if (!['official', 'stale', 'unavailable'].includes(g.status)) falla('estado de generación inválido');
    if ((g.status === 'unavailable') !== (g.items.length === 0)) falla('estado y filas de generación no coinciden');
    if (g.status !== 'unavailable') {
      if (typeof g.period !== 'string' || !/^\d{4}-\d{2}$/.test(g.period)) falla('mes de generación inválido');
      if (!esSello(g.fetched_at)) falla('descarga de generación sin fecha');
    }
    const url = new URL(g.source && g.source.url);
    if (url.protocol !== 'https:' || !/(^|\.)cenace\.gob\.mx$/.test(url.hostname)) falla('fuente de generación inesperada');
    const nombres = new Set();
    g.items.forEach((r) => {
      if (typeof r.technology !== 'string' || nombres.has(r.technology)) falla('tecnología repetida o sin nombre');
      if (typeof r.value !== 'number' || !Number.isFinite(r.value) || r.value < 0) falla(`valor inválido en ${r.technology}`);
      nombres.add(r.technology);
    });
    return g;
  }

  return {
    URL_BASE, CONTRATO, COLUMNAS, SISTEMAS, REGIONES, GERENCIAS, NOMBRES, AL_DIA_MIN, ZONA, DemandaInvalida,
    leerMetadata, leerCSV, ultimaHoraValida, cifras, serie, tramos, comparacion, nivelDe, perteneceA,
    frescura, minutos, fechaCDMX, tramoHora, leerGeneracion,
  };
});
