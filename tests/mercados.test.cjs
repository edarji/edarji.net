// Contrato de /mercados/ (Issue #45): cuatro pestañas con su panel y todos los destinos en el HTML, sin depender de JS.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const html = fs.readFileSync(path.join(__dirname, "../mercados/index.html"), "utf8");
const mem = fs.readFileSync(path.join(__dirname, "../mem-monitor/index.html"), "utf8");
const panel = (id) => html.match(new RegExp(`<section class="mk-panel[^>]*id="${id}"[\\s\\S]*?</section>`))[0];

test("cada pestaña apunta a un panel y el orden coincide", () => {
  const list = html.match(/data-tabs[\s\S]*?<\/div>/)[0];
  const tabs = [...list.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]);
  const panels = [...html.matchAll(/<section class="mk-panel[^>]*id="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(tabs, ["general", "precios", "operacion", "fuentes"]);
  assert.deepEqual(panels, tabs);
});

test("los ids son únicos y ningún panel viene oculto en el HTML", () => {
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.doesNotMatch(html, /<section[^>]*\shidden/);
});

test("Vista general enlaza las cuatro herramientas y el MER sigue sin enlace", () => {
  const general = panel("general");
  const links = [...general.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(links, [
    "https://pml-explorer.streamlit.app/",
    "../mem-monitor/",
    "../mem-monitor/mapa.html",
    "https://gt-explorer.streamlit.app/",
  ]);
  assert.match(general, /Mercado Eléctrico Regional[\s\S]*Etapa futura/);
});

test("los accesos de Operación llegan a bloques que existen en MEM Monitor", () => {
  const anchors = [...panel("operacion").matchAll(/mem-monitor\/#([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(anchors, ["demanda", "comparacion", "generacion"]);
  anchors.forEach((id) => assert.match(mem, new RegExp(`id="${id}"`)));
});
