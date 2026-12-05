# MEM Monitor · revisión del mapa de precios

**Para Claude · especificación de MVP · 5 de diciembre de 2026**  
**Estado:** revisión funcional y arte preparados. La sala de máquinas azul incluye a Edarji con el rostro ajustado usando la foto original IMG_1216.jpeg y veladura ligera. La referencia ya se recuperó; el siguiente paso es integrar y revisar en página.

## Base y objetivo

Trabajar sobre el `main` vigente, comprobando diferencias respecto del corte auditado [`df65e08a475713ac72b6d68d71db45425c7ae908`](https://github.com/edarji/edarji.net/commit/df65e08a475713ac72b6d68d71db45425c7ae908). [PR #19](https://github.com/edarji/edarji.net/pull/19) ya se fusionó: añadió Operación y fundamentos y cambió la navegación del mapa. La lógica de `mapa.js` permaneció igual. [Confirmación de publicación en #18](https://github.com/edarji/edarji.net/issues/18#issuecomment-7444015662).

El objetivo es hacer confiable y fácil de explorar **el único día MDA disponible en `price-map.json`**: territorio → dispersión → nodo y sus 24 horas. Conservar `/mem-monitor/mapa.html`, `/mem-monitor/` para Operación y PML Explorer para el análisis de precios existente.

## P1 · Recuperar actualización y hacer inequívoco el corte

**Problema comprobado:** el JSON de `main` conserva día de operación **2026-11-15**, descarga **2026-11-15 19:24 UTC** y 2,613 nodos. La publicación del 5 de diciembre falla en `catalog()`: `number(r['F'])` intenta convertir **`400/230`** a un número. El problema precede a #19.

Evidencia: [JSON auditado](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/mem-monitor/data/price-map.json), [importador, línea 39](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/pipeline/build_price_map.py#L39), [log del build con `ValueError: could not convert string to float: '400/230'`](https://github.com/edarji/edarji.net/actions/runs/47559587070/job/145797518302). En ese log, demanda/PML/generación termina bien y mapa falla.

**Criterios de aceptación**

- El catálogo admite tensiones simples y compuestas, conserva la representación de origen y documenta los niveles que contiene. `400/230` se muestra como tal y participa en el filtro **400 kV**; no se reduce arbitrariamente a un valor ni se descarta el nodo.
- Adaptar conjuntamente importador, contrato, validación, presentación y filtro. Conservar ceros, negativos y faltantes según su significado; un error de catálogo no se resuelve inventando precios o ubicaciones.
- Regenerar el mapa desde fuentes oficiales y comprobar fecha común SIN/BCA/BCS, cobertura y resultado del workflow. Si una fuente sigue fallando, conservar el último conjunto válido con aviso explícito y causa trazable.
- Junto a los controles mostrar **día de operación, hora CENACE, MDA, MXN/MWh y última descarga**. Distinguir «fecha del dato» de «fecha de descarga». Un día anterior debe identificarse como consulta de ese día, aunque la descarga sea reciente.
- Mantener visible el aviso de atraso. El intervalo actual de un minuto solo redibuja: no presentarlo como actualización de datos. Una acción «Actualizar datos» puede volver a pedir el JSON publicado, conservando filtros compatibles; no debe prometer consultar CENACE directamente.

## P2 · Resolver filtros incompatibles y resultados vacíos

**Confirmado en navegador:** seleccionar Nuevo León y cambiar a BCS deja la tarjeta en Nuevo León y el directorio vacío, aunque BCS tiene 31 nodos. El cambio de controles conserva `selected`. «Ver todo México» solo elimina el estado y mantiene los demás filtros.

Evidencia: [`mapa.js`, selección y filtrado](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/mem-monitor/mapa.js#L48), [eventos de controles](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/mem-monitor/mapa.js#L85), [botón actual](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/mem-monitor/mapa.html#L41).

**Criterios de aceptación**

- Al cambiar sistema o tensión, conservar el estado solo si tiene nodos en el nuevo conjunto. Si resulta incompatible, quitar esa selección y anunciar brevemente el cambio en un estado accesible.
- Mostrar el ámbito activo junto al resumen/directorio. Renombrar la acción a **«Quitar filtro de estado»**; no dar a entender que también restablece sistema, tensión o búsqueda.
- Si el conjunto completo queda vacío —por ejemplo, BCS + 400 kV en el archivo auditado— explicar qué filtros lo producen y ofrecer una acción para quitar uno. No mostrar cero como precio ni resetear silenciosamente todos los controles.
- La búsqueda afecta al directorio; indicarlo y mantenerla separada de las estadísticas territoriales. Reiniciar página y posición de lectura del directorio al cambiar filtros o paginar.

## P2 · Cabecera compacta, mapa visible e imagen secundaria

La petición de arte es **sustituir la imagen secundaria/inferior repetitiva**, conservando la identidad del sitio. La propuesta ya generada muestra una sala de máquinas monumental azul: ladrillo, acero y cristal, generadores en perspectiva, eólicas al fondo por una ventana y, a la derecha, contrabajo, sax, batería, piano y atriles vacíos con luz ámbar. Es un interior realista con huellas de ensayo de jazz. Lalo pidió después incorporar a Edarji de smoking con mohawk trapeando, como un detalle de humor dentro de la sala. Lalo eligió el interior y pidió ajustar el personaje. El rostro ya se editó usando la fotografía real recuperada, conservando la veladura. Los archivos de la rama están preparados para que Claude integre la imagen una sola vez y revise su encuadre en página.

**Criterios de aceptación**

- Cabecera breve: navegación, identidad/título claro y franja visual subordinada a la consulta. Evitar un segundo hero alto. El mapa, su fecha y los filtros deben ser protagonistas de la primera pantalla útil.
- Usar el arte nuevo como propuesta para la imagen secundaria/inferior. Si se elige llevarlo a la cabecera, usar **una sola instancia**: nunca repetir la misma escena arriba y abajo. Revisar el recorte y la ubicación en página antes de publicar la integración.
- En escritorio 1280 × 800 deben verse controles y una parte sustancial del mapa sin atravesar varios bloques introductorios. En 390 y 320 px no debe haber desborde horizontal del documento; tablas pueden tener su propio desplazamiento.
- Mantener el texto necesario sobre agregación y fuente cerca de la lectura, con metodología ampliada en un desplegable. La imagen no lleva cifras, etiquetas ni texto que deban ser legibles.
- Limitar estilos nuevos a `.map-page` y componentes propios. La hoja `monitor.css` también sirve Operación: evitar cambios globales a `.module`, `.monitor`, tablas o tipografías que alteren esa vista.

Evidencia de estructura: [`mapa.html`](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/mem-monitor/mapa.html), [`monitor.css`](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/mem-monitor/monitor.css).

## P2 · Escala estable durante las 24 horas y negativos explícitos

Actualmente los extremos se recalculan en cada hora: un mismo color puede representar magnitudes diferentes al mover el control. [Cálculo actual](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/mem-monitor/mapa.js#L38).

**Criterios de aceptación**

- Para cada combinación **sistema + tensión**, calcular una sola escala a partir de los promedios estatales de las **24 horas del día disponible**. Fijarla al mover la hora. Seleccionar estado, nodo o escribir en el directorio tampoco cambia la escala.
- Incluir cero en el dominio y marcarlo cuando corresponda; distinguir valores negativos, cero y positivos con una leyenda legible. No usar el color de valor bajo como sinónimo de negativo.
- Recalcular el dominio únicamente al cambiar sistema/tensión o cargar otro conjunto publicado. Etiquetar **«Escala fija · 24 h · [fecha]»** y mantener extremos/unidades visibles.
- Gris significa ausencia de datos, nunca precio cero. Resolver dominios constantes y conjuntos vacíos sin divisiones por cero. El mapa sigue mostrando promedio aritmético estatal, no precio oficial estatal ni superficie interpolada.

## P2 · Dispersión territorial y detalle nodal de 24 horas

**Con el JSON existente**, añadir únicamente estas lecturas:

- En la tarjeta territorial: promedio actual, **mínimo, mediana, máximo y número de nodos**, todos de la misma hora y del mismo conjunto sistema/tensión/estado. Sin estado seleccionado, usar los nodos ubicados del ámbito y declarar ese universo. Los no ubicados conservan acceso en el directorio.
- Desde cada fila, un enlace o botón nativo abre un panel de detalle en esta página: clave, nombre, sistema, tensión de origen, municipio/estado cuando existan, día MDA, gráfica de **24 PML horarios** y tabla accesible. Marcar la hora elegida y mostrar eje cero/precios negativos correctamente.
- El panel es lectura del mismo nodo y archivo. No requiere backend, nuevo servicio, mapa de puntos ni ruta adicional. No ampliar a varios días, comparación de nodos o componentes de precio que el JSON no contiene.

## P2 · Navegación, URL y accesibilidad

- Conservar los enlaces **Mercados · Precios · Operación · Mapa**. No sustituir el destino de PML Explorer ni inventar parámetros externos sin contrato verificado. [Navegación publicada](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/mem-monitor/mapa.html#L31).
- Mantener el estado de consulta en parámetros de la ruta actual, por ejemplo `mapa.html?system=SIN&hour=12&state=19`. Validar y normalizar parámetros contra el JSON; recargar o compartir recupera filtros compatibles. La URL no promete conservar una versión histórica del dato.
- Soportar Atrás/Adelante para selecciones navegables, sin generar una entrada por cada movimiento del deslizador o carácter de búsqueda. Al cambiar ámbito, retirar también un nodo seleccionado que ya no pertenezca al conjunto.
- Conservar teclado en estados —Tab, Enter y Espacio—, foco visible y nombres accesibles. Abrir/cerrar detalle debe gestionar el foco de forma predecible. Avisar cambios y vacíos con mensajes breves, sin repetir toda la página.
- Evitar ayudas largas al pasar el cursor. Reservar tooltip para nombre/valor breve; las explicaciones necesarias deben estar visibles o en un desplegable accionable por teclado y tacto.

## Verificación y entrega del MVP

Corregir la comprobación de BCS en [`tests/map.cjs`](https://github.com/edarji/edarji.net/blob/df65e08a475713ac72b6d68d71db45425c7ae908/tests/map.cjs#L15): la expresión `/\d+ nodos/` también aprueba si el filtro no se aplicó. Usar una muestra fija pequeña para verificar resultados numéricos, sin fijar el número total diario de nodos de producción.

Evidencia mínima de entrega:

1. Catálogo con `400/230`, filtro 400 kV y actualización del archivo; fecha/fuente verificables.
2. Nuevo León → BCS, conjunto sin resultados y recuperación mediante un control claro.
3. Misma escala al recorrer H1–H24; caso negativo, cero y ausencia de datos diferenciados.
4. Dispersión y serie nodal contra valores esperados del mismo JSON; ninguna cifra de otro día.
5. URL/recarga/Atrás, teclado y móvil 320/390; captura de escritorio para evaluar altura de cabecera y visibilidad del mapa.
6. Recorrido Mercados ↔ Operación ↔ Mapa y enlace a PML sin regresiones.

Entregar diff acotado, corte de datos y resultados de estas verificaciones, junto con captura de la cabecera compacta y de la propuesta de imagen secundaria. **La composición ya fue elegida; revisar la integración en página antes de publicarla.** No introducir histórico inexistente, mapas de coordenadas inventadas, otro repositorio, autenticación, nuevos recolectores ni funcionalidades de trading en este MVP.
