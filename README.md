# edarji.net

Sitio profesional estático de Eduardo Arriola, preparado para GitHub Pages. Identidad visual
**Electric Jazz · Arte, energía y mercados** (Issue #11).

## Editar el contenido

- `index.html`: textos, secciones y enlaces. Busca los comentarios `EDITAR`.
- `styles.css`: colores, tipografía y diseño responsive.
- `script.js`: menú móvil, navegación activa y animaciones.
- `assets/mural-electrico.webp`: mural fotográfico de la portada (1774×887; composición generada para
  edarji.net, Issue #14).
- `assets/central-orquesta-{800,1600}.webp`: toma «central y orquesta» (arte aprobado por Lalo; original en la rama
  `diseno/central-y-orquesta`), atenuada en la cabecera de `/mercados/` y en la franja superior de PML Explorer.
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

Sección estática en `mem-monitor/`, enlazada desde el menú y Proyectos.
Diseño Blue Session, inspirado en el ambiente de Kind of Blue: azul noche,
tonos fríos, tipografía editorial y datos legibles.

Conecta fuentes públicas CENACE: demanda neta SIN, PML MDA por nodo y generación
liquidada mensual SEN. Cada panel muestra su propio corte, unidad y fuente.

Consulta [la documentación del monitor](mem-monitor/README.md) para actualizar
los datos, conocer sus límites y revisar el flujo Python → JSON → GitHub Pages.
