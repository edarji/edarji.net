/* Escala de PML: promedios por entidad de las 24 horas del mismo día. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MEMMapaEscala = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const palette = Object.freeze({ negative: '#4c94b5', zero: '#f2f2f7', positive: '#c45b55', missing: '#4b4b4e' });
  const finite = (v) => typeof v === 'number' && Number.isFinite(v);

  // The caller passes the system/voltage subset, before territory or search selection.
  function domain24h(nodes) {
    const states = new Map();
    for (const node of nodes) {
      if (!node.state_code) continue;
      if (!states.has(node.state_code)) states.set(node.state_code, Array.from({ length: 24 }, () => ({ sum: 0, count: 0 })));
      const hours = states.get(node.state_code);
      for (let hour = 0; hour < 24; hour++) {
        const price = node.pml[hour];
        if (finite(price)) { hours[hour].sum += price; hours[hour].count++; }
      }
    }
    let min = 0, max = 0, hasData = false;
    for (const hours of states.values()) for (const { sum, count } of hours) {
      if (!count) continue;
      const mean = sum / count;
      min = Math.min(min, mean); max = Math.max(max, mean); hasData = true;
    }
    return { min, max, hasData };
  }

  function mix(from, to, amount) {
    const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const a = rgb(from), b = rgb(to), t = Math.max(0, Math.min(1, amount));
    return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
  }

  function color(value, domain) {
    if (!finite(value) || !domain.hasData) return palette.missing;
    if (value === 0) return palette.zero;
    if (value < 0) return mix(palette.zero, palette.negative, domain.min < 0 ? value / domain.min : 1);
    return mix(palette.zero, palette.positive, domain.max > 0 ? value / domain.max : 1);
  }

  function zeroPosition(domain) {
    if (!domain.hasData) return null;
    return domain.max === domain.min ? 50 : 100 * (0 - domain.min) / (domain.max - domain.min);
  }

  function gradient(domain) {
    if (!domain.hasData) return palette.missing;
    if (domain.min === domain.max) return palette.zero;
    const stops = [];
    if (domain.min < 0) stops.push(`${palette.negative} 0%`);
    stops.push(`${palette.zero} ${zeroPosition(domain).toFixed(3)}%`);
    if (domain.max > 0) stops.push(`${palette.positive} 100%`);
    return `linear-gradient(90deg,${stops.join(',')})`;
  }

  return { domain24h, color, zeroPosition, gradient, palette };
});
