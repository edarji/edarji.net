# Cabecera MEM Monitor · dirección vigente

## Petición de Lalo

La escena va **en la cabecera, una sola vez**. Edarji conserva la cabeza inclinada y la mirada hacia el trapeador, con smoking marfil, mohawk y veladura ligera. El piano debe estar **pintado sobre la pared**.

Lalo rechazó la versión de rostro frontal de `017cb09`. La edición vigente parte del archivo exacto que seleccionó después de pintar el piano y ajusta las facciones usando su foto real, manteniendo la dirección de la mirada. La foto personal de referencia no se incorpora al repositorio.

Estas instrucciones sustituyen las recomendaciones de cierre inferior en #20 y la integración de #23.

## Ajuste de proporción · 5 de diciembre de 2026

Después de integrar #24, Lalo pidió reducir ligeramente la cabeza porque se veía grande respecto al cuerpo. Esta revisión parte de la imagen exacta seleccionada por él y reduce la cabeza junto con el mohawk, conservando la inclinación hacia el trapeador y las facciones de la revisión anterior. El piano sigue pintado sobre la pared y la composición permanece en la cabecera.

Se sustituyen los tres WebP con las mismas dimensiones y rutas. La edición queda documentada en `prompt-proporcion.txt`. Se inspeccionó visualmente la imagen y se verificaron la decodificación, las dimensiones y los hashes de Git de los archivos exportados.

## Energía limpia en la pared izquierda

La nueva petición de Lalo reduce un poco más la cabeza del personaje y añade el letrero **«Aquí solo energía limpia, gracias»** en la pared opuesta a los instrumentos. Debajo aparecen artículos de limpieza pintados como esténcil —escoba, trapeador, atomizador y cubeta—, un pequeño Edarji dibujado con smoking y mohawk, y su nombre dibujado. La pintura deja ver el desgaste de la pared y mantiene la escena industrial azul.

El personaje principal conserva la mirada hacia el trapeador; el piano permanece pintado en la pared derecha. La imagen sigue siendo la cabecera única del monitor. La edición se documenta en `prompt-energia-limpia.txt` y el texto alternativo de la cabecera incorpora el letrero.

Se inspeccionaron la proporción, los textos y los elementos del mural. Los tres WebP conservan sus dimensiones y rutas, y se verificaron su decodificación y sus hashes de Git. Esta revisión de arte no incluye una nueva prueba visual del sitio en navegador.

## Cabeza, mentón y grafiti · 6 de diciembre de 2026

Lalo pidió reducir un poco más la cabeza y el mentón del personaje. La edición usa como base la imagen exacta que seleccionó, conserva la inclinación hacia el trapeador e incorpora el mural izquierdo de la versión posterior. El segundo pase modifica únicamente el grafiti: esténcil negro y marfil, bordes de aerosol, letras y pintura desgastadas, un rayo ocre, artículos de limpieza y un pequeño Edarji dibujado. Conserva la frase **«Aquí solo energía limpia, gracias»** y la cara corregida.

**Ubicación confirmada: arriba, en la cabecera del MEM Monitor, una sola vez.** El HTML y CSS de `a1ce40a5` ya contienen la imagen en `.ops-head > .ops-strip`, antes de los datos. No hay una copia artística al final. La sustitución de assets conserva esa colocación.

Prompts de esta revisión: `prompt-cabeza-menton.txt` y `prompt-grafiti.txt`. Se inspeccionó el arte final y se comprobaron decodificación, dimensiones y hashes de Git de las tres exportaciones WebP.

## Archivos y cambio

- `assets/sala-maquinas-jazz-1600.webp`: 1600 × 533; escritorio.
- `assets/sala-maquinas-jazz-800.webp`: 800 × 267; móvil.
- `diseno/mem-cabecera/sala-maquinas-jazz-2172.webp`: máster 2172 × 724.
- `mem-monitor/index.html`: usa la escena en `.ops-strip` de la cabecera y retira la figura inferior.
- `mem-monitor/monitor.css`: conserva la panorámica completa con `object-fit:contain`; texto y arte ocupan áreas distintas en escritorio, y la franja precede al título en móvil.
- `prompt-piano.txt`, `prompt-rostro.txt`, `prompt-proporcion.txt` y `prompt-energia-limpia.txt`: trazabilidad de las ediciones.

Carga prioritaria de la imagen de cabecera, con dimensiones explícitas y `srcset`. La escena ocupa una sola instancia; los datos siguen sobre superficies opacas.

## Verificación realizada

Se comprobaron los WebP decodificándolos, con dimensiones y hashes de Git. El parche aplica sobre `d7d51b8`. Los IDs, enlaces y bloques de datos del HTML conservan su contenido; los cambios de presentación se limitan a la cabecera y a retirar el cierre.

No se ejecutó una comprobación visual de la página: el navegador remoto no pudo conectarse al servidor de vista previa local. La imagen se inspeccionó directamente; el diseño responsive requiere revisión en navegador al revisar la integración, en particular en 320/390 px y cerca del corte 820/821 px. No se modificaron los scripts ni el cálculo de datos.

## Revisión de integración

Comprobar que Edarji, los instrumentos y el piano pintado permanecen visibles; que el título y la navegación se leen; que no aparece una segunda imagen al pie; y que no hay desbordamiento horizontal ni una cabecera desproporcionada.

## Dirección vigente · proporción e instrumentos · 7 de diciembre de 2026

Lalo pidió acercar el rostro a sus facciones y reducir el mentón. Después de revisar los primeros intentos, seleccionó una imagen exacta y amplió el encargo: cabeza proporcional al cuerpo, grafiti más pequeño, carcasa de la turbina delantera ligeramente transparente para mostrar su interior, tudel y boquilla correctos en el saxofón, mecanismos más definidos y cuerdas visibles en el contrabajo.

La edición parte de esa imagen seleccionada. La fotografía auténtica se utiliza solo como referencia de facciones y permanece fuera del repositorio. Los intentos anteriores no son la entrega vigente. El prompt de esta revisión se conserva en `prompt-proporcion-turbina-instrumentos.txt`.

Se mantienen las rutas y dimensiones de los tres WebP y el montaje de #29: mural a todo el ancho en la cabecera, título superpuesto en escritorio y texto debajo hasta 1100 px. El único ajuste de HTML es el texto alternativo, que describe el interior visible de la turbina. La escena sigue apareciendo una sola vez.

Se inspeccionaron la panorámica y las ampliaciones del rostro, saxofón, contrabajo y turbina: cabeza más proporcionada con mentón redondeado y mirada hacia el trapeador; grafiti reducido con los textos completos; carcasa azul parcialmente transparente con rotor y álabes visibles; tudel curvo con boquilla negra y llaves más definidas; cuatro cuerdas visibles hasta el cordal. El piano pintado, las herramientas de limpieza y los demás elementos principales permanecen en la escena.

Los WebP se exportan desde el resultado de la herramienta integrada de edición de imágenes y se comprueban mediante decodificación, dimensiones y hashes de Git. La comprobación responsive de la cabecera integrada y la verificación en vivo corresponden a Claude, según el reparto acordado. El PR incluye la cabecera anterior de `main` y la nueva versión para comparar el resultado.

## Grafiti sobre pared y orientación del tudel · 7 de diciembre de 2026

Después de integrar #34, Lalo pidió dos correcciones: el grafiti debe dejar ver la pared, sin una mancha de fondo que haga parecer la composición una estampa; el tudel del sax debe tener una geometría y orientación correctas.

El encargo conserva el tamaño del grafiti y sus elementos, pero sustituye el fondo continuo por la propia pared azul, visible entre letras, trazos y espacios del esténcil. La pintura sigue el relieve, las juntas y el desgaste de la pared. El tudel se guía por una fotografía de instrumento real: unión concéntrica con el cuerpo, curva continua y boquilla elevada hacia el atril, separándose del contrabajo.

Referencia anatómica: [Yamaha YAS-875EX, fotografía oficial](https://au.yamaha.com/en/files/yas-875ex_02_tcm138-1725481.jpg), junto con el detalle del tudel en la [página del fabricante](https://au.yamaha.com/en/musical-instruments/brass-woodwinds/products/saxophones/yas-875ex-02/index.html). Las fotografías se usan como referencia de forma; no se incorporan al repositorio ni se añaden marcas a la escena. El prompt está en `prompt-grafiti-pared-tudel.txt`.

La edición parte del máster de #34 presente en `main@7b1c148`. Se conservan la proporción del personaje, la turbina parcialmente transparente, las cuatro cuerdas del contrabajo y el montaje de la cabecera.

Se revisaron ampliaciones de la pared y del sax: ya no hay un fondo continuo detrás de los trazos, y la boquilla se orienta hacia arriba y a la izquierda con una curva de tudel continua. Un segundo pase recupera la escala del sax junto al contrabajo sin reinterpretar esa geometría. Se comprueban la decodificación, las dimensiones y los hashes de los WebP 2172/1600/800. Esta corrección sustituye únicamente los tres assets y añade su documentación; Claude conserva la revisión de la cabecera integrada y la verificación en vivo.
