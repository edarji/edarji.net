# edarji.net

Sitio profesional estático de Eduardo Arriola, preparado para GitHub Pages. Identidad visual
**Electric Jazz · Arte, energía y mercados** (Issue #11).

## Editar el contenido

- `index.html`: textos, secciones y enlaces. La revisión editorial aprobada se sigue en la Issue #30.
- `styles.css`: colores, tipografía y diseño responsive.
- `script.js`: menú móvil, navegación activa y animaciones.
- `assets/mural-electrico.webp`: mural fotográfico de la portada (1774×887; composición generada para
  edarji.net, Issue #14).
- `assets/central-orquesta-{800,1600}.webp`: toma «central y orquesta» (arte aprobado por Lalo; original en la rama
  `diseno/central-y-orquesta`), en la cabecera de `/mercados/` y en la franja superior de PML Explorer.
- `assets/mercados-v2.{css,js}`: diseño y pestañas de `/mercados/` (Issue #45), acotados a `body.markets-v2`; no afectan a MEM ni al mapa.
- Portada y mercados usan la paleta grafito del monitor (bloque «Grafito» en `styles.css`, acotado a `.landing-page` y `.markets-page`).
- `assets/electric-jazz-mural.svg` y `herramientas/mural_electric_jazz.py`: mural vectorial anterior (#11).
  Ya no se usa en ninguna página; se conserva como referencia. `herramientas/` no se publica.
- `assets/electric-jazz-og.jpg`: vista previa para redes (1200×630), recorte del mural fotográfico.
- `assets/eduardo-saxofon.jpeg` y `eduardo-saxofon-800.webp`: fotografía auténtica de «Sobre mí»
  (la WebP es la misma imagen reducida, sin cambios de identidad).

## Publicar

Sube todos los archivos a la raíz del repositorio `edarji/edarji.net`. GitHub Pages
servirá automáticamente `index.html`, y el archivo `CNAME` conservará el dominio
personalizado `edarji.net`.

## MEM Monitor

Sección estática en `mem-monitor/`, enlazada desde /mercados/: **MEM Monitor · México · Operación y
fundamentos**. Demanda observada frente a pronóstico por sistema y región (feed público «demanda v1»),
comparación regional a una misma hora y estacionalidad de la generación semanal del SEN. Grafito y tipografías de
/mercados/, con el mural «sala de máquinas» en la cabecera. El mapa de precios sigue en `mem-monitor/mapa.html`.

`/mercados/` reúne las herramientas disponibles de México y Guatemala en cuatro pestañas con ancla propia
(`#general`, `#precios`, `#operacion`, `#fuentes`); sin JavaScript se muestran las cuatro secciones seguidas. El Mercado Eléctrico Regional (MER)
permanece como una etapa futura. Cada fuente muestra su propio corte y actualización dentro de la herramienta.

Consulta [la documentación del monitor](mem-monitor/README.md) para actualizar
los datos, conocer sus límites y revisar el flujo Python → JSON → GitHub Pages.
