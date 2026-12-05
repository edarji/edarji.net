# Cabecera MEM Monitor · dirección vigente

## Petición de Lalo

La escena va **en la cabecera, una sola vez**. Edarji conserva la cabeza inclinada y la mirada hacia el trapeador, con smoking marfil, mohawk y veladura ligera. El piano debe estar **pintado sobre la pared**.

Lalo rechazó la versión de rostro frontal de `017cb09`. La edición vigente parte del archivo exacto que seleccionó después de pintar el piano y ajusta las facciones usando su foto real, manteniendo la dirección de la mirada. La foto personal de referencia no se incorpora al repositorio.

Estas instrucciones sustituyen las recomendaciones de cierre inferior en #20 y la integración de #23.

## Ajuste de proporción · 5 de diciembre de 2026

Después de integrar #24, Lalo pidió reducir ligeramente la cabeza porque se veía grande respecto al cuerpo. Esta revisión parte de la imagen exacta seleccionada por él y reduce la cabeza junto con el mohawk, conservando la inclinación hacia el trapeador y las facciones de la revisión anterior. El piano sigue pintado sobre la pared y la composición permanece en la cabecera.

Se sustituyen los tres WebP con las mismas dimensiones y rutas. La edición queda documentada en `prompt-proporcion.txt`. Se inspeccionó visualmente la imagen y se verificaron la decodificación, las dimensiones y los hashes de Git de los archivos exportados.

## Archivos y cambio

- `assets/sala-maquinas-jazz-1600.webp`: 1600 × 533; escritorio.
- `assets/sala-maquinas-jazz-800.webp`: 800 × 267; móvil.
- `diseno/mem-cabecera/sala-maquinas-jazz-2172.webp`: máster 2172 × 724.
- `mem-monitor/index.html`: usa la escena en `.ops-strip` de la cabecera y retira la figura inferior.
- `mem-monitor/monitor.css`: conserva la panorámica completa con `object-fit:contain`; texto y arte ocupan áreas distintas en escritorio, y la franja precede al título en móvil.
- `prompt-piano.txt` y `prompt-rostro.txt`: trazabilidad de las dos ediciones.

Carga prioritaria de la imagen de cabecera, con dimensiones explícitas y `srcset`. La escena ocupa una sola instancia; los datos siguen sobre superficies opacas.

## Verificación realizada

Se comprobaron los WebP decodificándolos, con dimensiones y hashes de Git. El parche aplica sobre `d7d51b8`. Los IDs, enlaces y bloques de datos del HTML conservan su contenido; los cambios de presentación se limitan a la cabecera y a retirar el cierre.

No se ejecutó una comprobación visual de la página: el navegador remoto no pudo conectarse al servidor de vista previa local. La imagen se inspeccionó directamente; el diseño responsive requiere revisión en navegador al revisar la integración, en particular en 320/390 px y cerca del corte 820/821 px. No se modificaron los scripts ni el cálculo de datos.

## Revisión de integración

Comprobar que Edarji, los instrumentos y el piano pintado permanecen visibles; que el título y la navegación se leen; que no aparece una segunda imagen al pie; y que no hay desbordamiento horizontal ni una cabecera desproporcionada.
