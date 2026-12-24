# Edarji público · V2P0 · Brief de diseño para Claude

**Estado: propuesta de UX y dirección visual; estudio local no publicado, pendiente de implementación en producción.**
Base pública: [`f41bc27a61e9e65dd4a15a31a849f40fcd24db36`](https://github.com/edarji/edarji.net/tree/f41bc27a61e9e65dd4a15a31a849f40fcd24db36).
Mandato: [Issue #45](https://github.com/edarji/edarji.net/issues/45), [autorización del 23 de diciembre](https://github.com/edarji/edarji.net/issues/45#issuecomment-7993994158) y [coordinación V2P0](https://github.com/edarji/edarji.net/issues/45#issuecomment-8041943895).
GitHub conserva decisiones y evidencia. La autorización permite avanzar con revisión favorable de ChatGPT y Claude sobre el mismo HEAD, sin pedir otro OK a Lalo para esta renovación.

## 1. Resultado buscado

La portada debe ayudar a elegir una herramienta, con superficies claras, más contexto y arte que acompañe la lectura.
`/mercados/` debe explicar qué ofrece cada destino y organizar contenido distinto mediante pestañas funcionales.
El prototipo hermano, [`prototipo.html`](prototipo.html), permite comparar paleta A/B y vistas Inicio/Mercados en un solo archivo.
Sus selectores de comparación pertenecen al estudio; la navegación publicada conservará las rutas reales `/` y `/mercados/`.
Este prototipo es un contrato de UX: no prueba que el cambio esté implementado, publicado, integrado ni validado en vivo.
Se reutilizan imágenes públicas existentes; esta entrega no incorpora nuevos assets, fuentes de datos ni infraestructura.

## 2. Dirección visual propuesta

| Variante | Tratamiento | Uso propuesto |
| --- | --- | --- |
| **A · Mineral claro** | Papel `#F6F3EE`, concreto `#ECE8E1`, tinta `#1E1C1A`, óxido `#A3421C` y pátina `#2F7466`. | Candidata principal: fondos claros, fichas legibles, luz y espacio alrededor del arte. |
| **B · Grafito cálido** | Fondo mineral cálido `#DED8CE`, superficies `#F8F4ED`, tinta `#25221E`; grafito `#272522` localizado en cabecera. | Comparación con más peso material, manteniendo clara la mayor parte de la página. |

Inspiración conceptual en transparencias, superposiciones, profundidad y realismo mágico asociados a Rafael Cauduro; composición original, sin copiar obras.
Conservar Electric Jazz y dar protagonismo a una escena principal por vista; evitar repetir la misma ilustración en cada ficha.
La información necesita superficies estables: texto, estados y controles no dependerán de una zona variable de la imagen para su contraste.
La paleta de portada y Mercados no redefine colores semánticos de gráficas, leyendas ni mapas.

## 3. Portada distribuidora y flujos

Orden: presentación breve → cuatro accesos con propósito claro → contexto editorial y enlaces existentes.
Cada destino debe poder abrirse sin elegir una pestaña, cambiar arte ni atravesar otra página intermedia.

| Necesidad de la persona | Destino directo | Contexto que debe acompañarlo |
| --- | --- | --- |
| Explorar precios, spreads y series | [PML Explorer](https://pml-explorer.streamlit.app/) | CENACE; distinguir PML por nodo y PND por zona; periodo dentro de la aplicación. |
| Entender demanda, pronóstico y generación | [MEM Monitor](https://edarji.net/mem-monitor/) | Operación y fundamentos; demanda observada/pronóstico, comparación horaria y generación semanal. |
| Leer la distribución geográfica de precios | [Mapa de precios](https://edarji.net/mem-monitor/mapa.html) | SIN/BCA/BCS; promedios por entidad y nodos ubicados por municipio; fecha propia de cada sistema. |
| Consultar el mercado guatemalteco | [Guatemala Price Explorer](https://gt-explorer.streamlit.app/) | AMM; POE del posdespacho, preliminar; disponible/beta. |

El mapa no acredita coordenadas físicas exactas de los nodos ni sustituye el precio de cada nodo por el promedio estatal.
Conservar el copy aprobado en [#30](https://github.com/edarji/edarji.net/issues/30) y sus actualizaciones: Guatemala disponible/beta, MER como etapa futura, Charlie Parker’s Bebop y generación semanal.
La ficha y su enlace deben identificar el destino; las flechas o el color por sí solos no explican qué se abrirá.

## 4. Mercados: pestañas con contenido diferente

| Pestaña | Contenido propio | Ancla propuesta en `/mercados/` |
| --- | --- | --- |
| **Vista general** · predeterminada | Los cuatro destinos, su propósito y estado; permite comparar antes de entrar. | `#general` |
| **Precios** | PML/PND, componentes, spreads, estacionalidad, mapa y POE de Guatemala; enlaces directos correspondientes. | `#precios` |
| **Operación** | Demanda observada/pronóstico, comparación por hora y región, generación semanal; accesos a los bloques existentes del MEM. | `#operacion` |
| **Fuentes y método** | Fuente, cobertura, periodo, unidades, frecuencia, preliminar/revisión y límites de comparación; enlaces a las herramientas. | `#fuentes` |

Las pestañas organizan la información de esta página; sus enlaces de destino siguen siendo enlaces reales y visibles dentro de cada panel.
La navegación sin ancla abre Vista general. Un enlace a un panel, recargar, Atrás y Adelante deben recuperar el panel correspondiente.
Las anclas nuevas no reemplazan rutas ni anclas existentes; un fragmento desconocido conserva una vista útil.
Los fragmentos `#vista-inicio` y `#vista-mercados` del estudio no constituyen nuevas rutas de producción.

### Contrato de accesibilidad de las pestañas

- HTML inicial: secciones con encabezados y enlaces, todo el contenido disponible sin JavaScript; ocultar paneles solo tras inicializar correctamente la mejora.
- Con JavaScript: `tablist`, `tab`, `tabpanel`, relaciones `aria-controls`/`aria-labelledby`, `aria-selected` y una pestaña en el orden de tabulación.
- Activación manual: flechas izquierda/derecha desplazan el foco; Enter/Espacio activa. Home/End enfocan primera/última; Tab sale del grupo.
- Foco visible y selección distinguibles; el cambio de panel no mueve el foco al azar ni produce anuncios repetitivos.
- Carga por ancla e historial sincronizan panel y estado accesible; no roban foco durante una restauración normal del navegador.
- En móvil, todas las etiquetas y controles siguen alcanzables; ningún panel queda inaccesible por recorte u ocultación.

## 5. Arte: una escena principal y elección manual

| Escena existente | Archivo público reutilizado |
| --- | --- |
| Mural eléctrico | `assets/mural-electrico.webp` |
| Central / orquesta | `assets/central-orquesta-1600.webp` |
| Sala de máquinas / jazz | `assets/sala-maquinas-jazz-1600.webp` |

Un selector con etiqueta y opciones comprensibles cambia únicamente la imagen principal y su descripción cuando corresponda.
La escena elegida no altera herramientas, orden de accesos, CTAs, estado de las pestañas ni foco del control.
No hay autoplay, temporizador ni avance por desplazamiento; la rotación futura será editorial entre ediciones, con elección explícita del archivo.
Sin JavaScript permanece una escena útil. El espacio reservado evita saltos de disposición y el encuadre conserva la lectura de la composición.
Respetar `prefers-reduced-motion` para transiciones no esenciales; una futura animación automática requeriría revisar controles de pausa según WCAG.

## 6. Más información, con periodos honestos

Cada ficha resume **objetivo, fuente, cobertura, periodo y estado**; ampliar el detalle en Fuentes y método sin duplicar párrafos enteros.
Si la portada no conoce una fecha comprobada, indicar dónde consultarla; “disponible” o “beta” describen el producto, no la frescura del dato.
Una entrega posterior añadirá **Última publicación por fuente**, reutilizando contratos y JSON públicos existentes. Los campos comprobados en esta base son `monitor.json → demand.period / series[].timestamp / fetched_at / status / error`, `price-map.json → reports[].latest_available_date / published` y `generacion-semanal.json → source.last_published_period / last_complete_date / published_label`. Mantener separado `generated_at`: es generación del archivo, no fecha de observación. Los Explorers externos necesitan metadatos públicos verificados antes de mostrar un corte en la portada; mientras tanto, enlazar su propia fecha en la aplicación.
Distinguir fecha de publicación, periodo observado y momento de consulta; conservar fechas separadas de SIN, BCA y BCS cuando difieran.
No crear collectors ni prometer tiempo real; no combinar PML, PND, POE, demanda o generación en un KPI ambiguo.
Un dato ausente conserva su estado de ausencia; no se convierte en cero ni en “actualizado” por la hora de carga de la página.

## 7. Entregas pequeñas y responsabilidades

1. **V2P0 · Diseño:** este brief y prototipo comparativo; cerrar la dirección visual mediante revisión conjunta, sin tocar producción.
2. **Fase 1A · Portada:** implementar el distribuidor y la paleta seleccionada con estilos acotados; mantener rutas, copy, SEO y accesos.
3. **Fase 1B · Mercados:** implementar paneles, enlaces, anclas e interacción accesible; adjuntar evidencia de contenido y navegación.
4. **Ampliación separada:** Última publicación por fuente, solo después de verificar campos y estados de los JSON ya publicados.
5. **Fase 2:** revisar MEM y mapa en su propia entrega; la fase 1 comprueba que sigan funcionando con su diseño vigente.

Claude implementa, prueba y aporta evidencia; ChatGPT revisa UX, arte, contenido y regresiones sobre el HEAD exacto de cada PR.
El CSS y `script.js` actuales son compartidos. `.markets-page` también aparece en MEM: usar ámbito exclusivo para esta renovación y conservar los contratos del menú.
El [workflow actual](https://github.com/edarji/edarji.net/blob/f41bc27a61e9e65dd4a15a31a849f40fcd24db36/.github/workflows/publish.yml) no tiene trigger `pull_request`; una PR abierta no implica CI ejecutada.
Su copia de archivos es explícita: cualquier CSS/JS nuevo fuera de carpetas copiadas necesita integrarse al paquete; evitar desplegar el prototipo por accidente.
Mantener la publicación normal, los datos válidos y los procesos existentes; la analítica de #43 sigue su propio alcance.

## 8. Checklist de aceptación de la implementación

- [ ] PR pequeña con propósito, archivos, SHA completo, instrucciones de prueba y reversión; distinguir comprobaciones ejecutadas de pendientes.
- [ ] Capturas reales de Inicio y Mercados a **320, 390, 768, 1440 y 1920 px**; A/B comparables en el estudio y variante seleccionada en la implementación.
- [ ] En esos anchos: sin desbordamiento de página, texto cortado ni CTA tapado; cuatro destinos descubribles, arte proporcionado y controles alcanzables.
- [ ] Los cuatro enlaces abren sus destinos correctos; menú, anclas existentes y encabezados conservan su función; un H1 por página publicada.
- [ ] Cada pestaña muestra contenido diferente; sin ancla abre Vista general; enlace directo, recarga, Atrás y Adelante restauran el panel correcto.
- [ ] Teclado completo, foco visible, activación manual y estados accesibles comprobados; sin JavaScript se puede leer todo y abrir las cuatro herramientas.
- [ ] Las tres escenas se eligen manualmente; ninguna cambia rutas/CTAs ni rota sola; sin JavaScript queda una imagen y con movimiento reducido no hay animación innecesaria.
- [ ] Contraste verificado en texto, enlaces, foco y controles de la paleta elegida; no depende de una lectura favorable de la imagen.
- [ ] Fuentes, periodos y estado de las fichas son honestos; copy aprobado conservado; no aparecen datos privados ni nombres de empleadores o plantas.
- [ ] Verificar `/mem-monitor/` y `/mem-monitor/mapa.html` tras integrar CSS/JS: filtros, navegación, leyendas y lectura de datos conservan su comportamiento.
- [ ] Registrar en el HEAD revisado `python -m unittest discover -s tests -p 'test_*.py' -v` y `node --test tests/*.test.cjs`; los scripts de navegador `tests/map.cjs` y `tests/monitor.cjs` no están incluidos en ese glob.
- [ ] Confirmar contenido del paquete final y carga de imágenes/estilos/scripts, sin errores de consola ni solicitudes fallidas introducidas por el cambio.
- [ ] ChatGPT y Claude dejan dictamen favorable sobre el mismo HEAD; pruebas/CI aplicables verdes antes de fusionar, sin atribuir a la PR un workflow que no se ejecutó.
- [ ] Claude publica por la vía normal, verifica en vivo y registra URL, commit, evidencia y reversión; las capturas del prototipo no sustituyen esta comprobación.

## 9. Referencias de interacción

- [W3C APG · Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/): semántica, foco y activación manual.
- [W3C APG · Carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/): controles explícitos y tratamiento accesible del cambio de escena.
- [WCAG 2.2.2 · Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html): límites a movimiento y actualización automáticos; esta propuesta no los incorpora.

## 10. Evidencia disponible de este estudio

Revisión viva de la línea base: Inicio y Mercados a 1363 × 936 CSS px, 24-dic-2026. Ambos fondos computados son `rgb(0, 0, 0)`. En Mercados, el acceso a PML estaba en y=886 px; MEM en y=1503 px y Guatemala en y=1527 px. En Inicio, los enlaces directos a las tres aplicaciones estaban aproximadamente en y=1334, 1659 y 1983 px. Son coordenadas de documento de esa vista, no resultados móviles ni de las variantes.

El prototipo pasa comprobación de sintaxis JavaScript, IDs únicos, destinos de fragmentos y dimensiones/alt de imágenes. Es una comprobación estática. Contrastes calculados de A sobre papel opaco: texto 15.35:1, secundario 6.27:1 y óxido 5.66:1; los colores de B se revisan por separado. Estas cifras no certifican composición sobre imágenes, estados de control ni acceso con lector de pantalla.

La apertura local del prototipo fue rechazada por la política de URL del navegador disponible; no se obtuvo una captura de A/B ni se ejecutaron sus interacciones en este entorno. No se publicó una vista previa para sortear esa limitación. Claude debe abrir el archivo en su entorno autorizado, valorar las dos variantes y aportar la evidencia de las páginas implementadas.
