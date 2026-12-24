# MEM Monitor · México · Operación y fundamentos

`/mem-monitor/` es la vista de **operación y fundamentos** del mercado eléctrico mexicano (edarji.net#18).
Los precios viven en [PML Explorer](https://pml-explorer.streamlit.app/); el mapa de precios sigue en
`/mem-monitor/mapa.html`.

Recorrido: **Mercados** (`/mercados/`, tarjetas «México · Precios» y «México · Operación y fundamentos») →
**Operación** (esta vista) ↔ **Precios** (PML Explorer) ↔ **Mapa de precios** (`mapa.html`). Cada vista enlaza
de vuelta a Mercados.

## Bloques de la vista

| Bloque | Fuente | Cobertura / unidad | Corte |
| --- | --- | --- | --- |
| A · Demanda frente a pronóstico | Feed público «demanda v1» (lectura horaria de la [Gráfica de Demanda](https://www.cenace.gob.mx/graficademanda.aspx)) | SIN, BCA, BCS y 7 regiones del SIN / MW | Día de operación y hora CENACE 1–24 elegidos |
| B · Comparación a la misma hora | El mismo CSV del día | «Regiones del SIN» (7) o «Sistemas» (SIN, BCA, BCS) | Misma fecha y hora para todas las filas |
| C · Generación semanal · estacionalidad | `data/generacion-semanal.json` ([reporte CENACE](https://www.cenace.gob.mx/Paginas/SIM/Reportes/EnergiaGeneradaTipoTec.aspx), Original L0) | SEN / GWh por semana ISO | Año ISO actual y banda histórica; solo semanas completas entran en la línea |

El bloque C usa `generacion-semanal.js`: muestra energía de cada semana, no acumulada desde enero,
y permite seleccionar una semana para consultar fechas, energía y cobertura. Los parciales quedan fuera
de la línea y los faltantes no se convierten en cero. El mínimo–máximo histórico requiere al menos dos
años válidos por semana y excluye el año actual. El [runbook de generación semanal](../pipeline/README-generacion-semanal.md)
documenta la fuente mensual horaria, el calendario ISO, la Hora 25 oficial, las liquidaciones, la caché y las pruebas.

### Feed «demanda v1»

`https://raw.githubusercontent.com/edarji/pml-explorer-web/datos-demanda/demanda/` (rama `datos-demanda`,
la publica cada hora el Mac mini; contrato en power-market-lab `docs/demanda-contrato.md`). La web lee
`metadata.json` (valida `contrato === "demanda v1"`, `dias`, `ultima_lectura`) y `AAAA-MM-DD.csv` con columnas
exactas `fecha,gerencia,hora,demanda_mw,pronostico_mw,generacion_mw,enlace_mw,estado_demanda,consultado_utc`.
No hay conexión entrante al Mac mini ni un segundo recolector: la página solo lee archivos públicos
(`raw.githubusercontent.com` envía `Access-Control-Allow-Origin: *` y caché de 5 min; «Actualizar» los vuelve a pedir).

Reglas (las de `demanda.py` del explorador, en `demanda.js`):

- Celda vacía = sin dato (null), nunca 0. `estado_demanda` describe solo `demanda_mw`: `ok`, `pendiente`
  («Pendiente en la última lectura») o `sin_dato`. Demanda > 0 si y solo si `ok`.
- Un solo día por archivo e igual al elegido; pares gerencia/hora únicos; horas enteras 1–24; sellos ISO.
- Hora CENACE **hora final**: H7 = 06:00–07:00, H24 = 23:00–24:00 de Ciudad de México.
- Desvío MW = demanda − pronóstico; desvío % = 100 × desvío / pronóstico (sin cifra con pronóstico 0 o faltantes).
- Máximo observado hasta el corte = mayor demanda válida entre H1 y H, con su hora y cobertura `n/H`.
- Las curvas unen solo horas consecutivas con valor; la observada no se prolonga.
- Sellos: `ultima_lectura` = consulta global; `consultado_utc` = consulta de cada fila; `generado_utc` = manifiesto.
  Hoy, más de 90 min = atrasada (global y por fila). Un día anterior es «Consulta histórica», sin alarma.
- SEN no está en el selector de demanda (es derivado); la generación sí conserva su cobertura SEN.

### Estados y errores

Demanda y generación cargan y fallan por separado. Un CSV inválido muestra el error del módulo con
«Reintentar»; si falla una actualización tras una lectura válida, se conserva esa lectura con hora y aviso; un día
que no se pudo leer no hereda cifras de otro día. Por omisión: último día publicado, SIN y su última hora válida;
si no hay observaciones, H1 de referencia con «Sin observaciones publicadas».

### Pruebas

```sh
node --test tests/demanda.test.cjs tests/generacion-semanal.test.cjs  # contratos con muestras fijas (CI)
python3 -m http.server 8000                 # en la raíz, y en otra terminal:
node tests/monitor.cjs                      # vista completa en Chromium (Playwright), reloj fijo
node tests/map.cjs                          # regresión del mapa
```

La muestra fija `tests/fixtures/demanda/` es `datos-demanda@c0878cd` (2026-12-04 y 2026-12-05, lectura global
07:10:05 CDMX). Resultados esperados: SIN H7 33,057 MW / 33,368 MW / −311 MW / −0.93 %; máximo 36,483 MW en H1
(7/7); regiones H7 6 de 7; Peninsular H7 pendiente (pronóstico 1,772 MW, consulta 06:10:06), H6 1,878 / 1,831 MW.

## Conector diario (`data/monitor.json`)

`pipeline/fetch_official.py` conserva los bloques `demand`, `pml` y `generation` del contrato v2; en la
publicación diaria se usa `--skip-pml` y `pipeline/build_price_map.py` actualiza PML y el mapa.
La vista de operación actual no consume `monitor.json`: demanda y comparación leen el feed «demanda v1»;
el bloque C lee `data/generacion-semanal.json`. El bloque mensual `generation` de `monitor.json` se conserva
para el conector y sus consumidores; no es la fuente del bloque C actual.

### Conexión oficial v2 (conector)

Los tres bloques de este contrato v2 conservan publicaciones reales de CENACE, no datos demo:

| Módulo | Fuente | Cobertura / unidad | Corte |
| --- | --- | --- | --- |
| Demanda neta | [Gráfica de demanda](https://www.cenace.gob.mx/graficademanda.aspx) | SIN / MW | Observación fechada publicada en la página |
| PML | [Manual SW-PML](https://www.cenace.gob.mx/DocsMEM/2020-01-14%20Manual%20T%C3%A9cnico%20SW-PML.pdf) | SIN / MXN/MWh / MDA | Día de operación; horas 1–24 |
| Generación | [Reporte de tecnología](https://www.cenace.gob.mx/Paginas/SIM/Reportes/EnergiaGeneradaTipoTec.aspx) | SEN / MWh | Mes completo y liquidación identificada |

Primera descarga verificada: demanda y PML del 27-09-2026; generación de agosto
2026, liquidación original L0. Las siguientes ejecuciones consultan el día actual
y el reporte de generación disponible en el formulario público.

El nodo inicial `01PLO-115` es la referencia documentada en el manual oficial;
no se presenta como promedio del SIN ni como nodo representativo de México.
Puede configurarse una lista de hasta 20 nodos SIN con `--nodes`.

## Actualizar / probar

Desde la raíz del repositorio, con Python 3.9+ y curl instalado:

```sh
python3 pipeline/fetch_official.py
python3 -m http.server 8000
```

Para un día específico y un nodo:

```sh
python3 pipeline/fetch_official.py --date 2026-09-27 --nodes 01PLO-115
```

Abrir `http://localhost:8000/mem-monitor/`. El navegador **lee los archivos públicos guardados** de cada
módulo; recargar la página no ejecuta los conectores ni vuelve a consultar CENACE. El comando anterior
actualiza `monitor.json`; la generación semanal se actualiza con `python3 pipeline/fetch_generation_weekly.py`
y el feed de demanda tiene su publicador horario independiente. El estado de antigüedad sí se
recalcula cada minuto. La publicación usa GitHub Actions con ejecución diaria a las 07:17 h de CDMX
(13:17 UTC); GitHub puede retrasar el inicio. Para actualizar GitHub Pages se debe ejecutar el conector e incluir
el JSON actualizado en el despliegue existente.

El generador sintético anterior se conserva para ejercicios; ahora escribe
`mem-monitor/data/demo.json`, separado del JSON oficial. La interfaz v2 rechaza
el esquema demo v1. No existe sustitución automática de datos reales por demo.

## Flujo y trazabilidad

CENACE → Python descarga con curl y TLS verificado → valida y normaliza → escribe
JSON atómicamente → JavaScript valida y dibuja → GitHub Pages sirve archivos.

`pipeline/raw/<fecha UTC>/` conserva las respuestas originales y un manifiesto
con URL, fecha de descarga y SHA-256. No se usan claves ni credenciales.
El manifiesto permite auditar cada descarga. La página de demanda y el formulario
CSV no son APIs versionadas: si cambian, el importador falla de forma explícita.

## Semántica y límites del conector v2

Estas reglas describen `fetch_official.py` y `monitor.json`. La vista actual usa los contratos indicados
en «Bloques de la vista»; las reglas completas de generación semanal están en su runbook.

- **Demanda:** se extrae exclusivamente demanda neta del SIN y la hora publicada,
  interpretada en America/Mexico_City, guardada en `monitor.json.demand`. Se conservan las
  capturas del mismo día, sin duplicar timestamps ni interpolar. No es una curva
  horaria retrospectiva. La respuesta gráfica de CENACE investigada contenía
  horas sin fecha verificable y por eso no se utiliza. La demanda es indicativa,
  como advierte la fuente; no se usa como dato de liquidación.
- **PML:** consulta REST pública `SIN/MDA`, valida sistema, mercado, nodos, fecha
  y 24 horas sin duplicados. La cifra principal es el promedio aritmético diario
  de los precios, no ponderado por energía. Se preservan las horas de operación
  1–24 originales, sin inventar equivalencias UTC. Se permiten precios negativos.
  Días con distinto número de horas se rechazan hasta implementar su semántica.
- **Generación:** descarga el primer CSV disponible del formulario oficial,
  conserva liquidación y fecha de publicación, suma los MWh por tecnología del
  mes completo y comprueba los registros horarios publicados, incluida la Hora 25 oficial adicional.
  El bloque normalizado conserva MWh por tecnología. **SEN no es SIN.** No se compara esa energía
  mensual con la potencia instantánea de demanda. No se mezclan liquidaciones.
- Se rechazan NaN, infinito, valores negativos de demanda/generación, duplicados,
  unidades/coberturas inesperadas y meses incompletos. No se rellenan faltantes.

## Estados y contrato v2

Este esquema y sus umbrales pertenecen a `monitor.json`; el contrato semanal y sus estados están
documentados en el runbook enlazado. No se aplica automáticamente al bloque C el umbral mensual de 40 días.

Raíz: `schema_version: 2`, `mode: official`, `timezone`, `generated_at`.
Cada módulo: `status` (`official`, `stale`, `unavailable`), `period`, `source`,
`unit`, `system`, `fetched_at`, `last_attempt_at`, `stale_after_hours`, `error`.
Demanda: `series[{timestamp,value}]`; PML: `market`, `nodes[{id,name,series[{hour,value}]}]`;
generación: `items[{technology,value}]`, `rows`, `liquidation`, `published_label`.

Una descarga fallida conserva el último módulo válido y marca `stale`.
Para PML solo se reutiliza si fecha y nodos coinciden con la consulta solicitada.
Sin un dato previo compatible, muestra `unavailable` y listas vacías. La ejecución
termina con código 1 si algún módulo falla, aunque guarda los resultados parciales.
Los archivos nunca se escriben parcialmente.

Umbrales editoriales de antigüedad (no compromisos de CENACE): 2 h desde la
observación para demanda, 30 h desde la consulta para PML, 40 días desde la consulta
para generación. La fecha de operación o mes siempre permanece visible; un PML
anterior al día actual se identifica como histórico. Los avisos no prueban que
exista una nueva publicación oficial.

## Archivos

- `../index.html`, `../README.md`: integración y descripción actualizadas.
- `index.html`, `monitor.css`: vista «Operación y fundamentos» (reglas nuevas acotadas a `.ops`; el mapa comparte la hoja).
- `demanda.js`: lector del contrato «demanda v1» y lector mensual legado (sin DOM).
- `generacion-semanal.js`: lector, calendario ISO y gráfica del contrato semanal (sin acceso a red).
- `monitor.js`: estado de la vista, filtros, curva, comparación, generación, errores por módulo.
- `../tests/demanda.test.cjs`, `../tests/fixtures/`: muestra fija y pruebas del lector.
- `data/monitor.json`: último conjunto oficial del conector v2; conserva generación mensual.
- `data/generacion-semanal.json`: serie y banda histórica del bloque C actual.
- `../pipeline/fetch_generation_weekly.py`, `../pipeline/README-generacion-semanal.md`: actualización incremental y runbook semanal.
- `../tests/generacion-semanal.test.cjs`, `../tests/test_generation_weekly.py`: pruebas del contrato y agregación semanales.
- `../pipeline/fetch_official.py`: tres importadores, evidencia y recuperación.
- `../pipeline/build_data.py`: generador demo aislado.
- `../tests/test_official.py`, `../tests/monitor.cjs`, `../tests/map.cjs`: pruebas de importación, de la vista y del mapa.

## Verificación

```sh
python3 -m unittest discover -s tests -p 'test_*.py' -v
node tests/monitor.cjs
```

La prueba de navegador necesita Playwright y servidor local; se puede usar Chrome
instalado con `CHROME_CHANNEL=chrome`. `MONITOR_URL` cambia la URL de prueba.
Las pruebas de importación usan evidencia capturada e incluyen unidades, agregación mensual,
series incompletas, precios negativos y estados de error/antigüedad. Las pruebas semanales se detallan
en su runbook; la prueba de navegador cubre la vista actual y móvil 320/390 px.

## Aprendizaje y prompt engineering

JSON es el acuerdo entre Python y la interfaz. El contrato incluye procedencia,
no solo números: fecha observada, descarga, cobertura y unidad son parte del dato.

Prompt útil: “Para cada indicador verifica fuente, unidad, cobertura y corte.
No conviertas MW en MWh ni SEN en SIN sin una transformación justificada. Conserva
el dato original y, si falla una actualización, muestra su antigüedad sin inventar”.

## Mapa de precios y nodos de referencia

La pestaña `mapa.html` presenta un mapa de calor **por entidad**, con cartografía
oficial INEGI (Marco Geoestadístico diciembre 2025) y PML nodales CENACE.
El catálogo vigente se descarga desde la página oficial: incluye entidad y municipio,
no coordenadas exactas del nodo. Por ello no se dibujan puntos ni se interpolan precios.
El color representa promedio aritmético simple de nodos con ubicación verificada,
no un precio publicado por estado ni una tarifa. Gris significa ausencia de datos.

```sh
python3 pipeline/build_price_map.py
```

El conector consulta la fecha máxima del reporte MDA por SIN/BCA/BCS, toma la más
reciente común y descarga tres ZIP diarios completos. La hora inicial 24 es la última
hora de operación del reporte publicado, **no la hora actual ni un precio MTR**.
Se puede elegir cualquiera de las 24 horas, sistema, tensión y estado. La escala
permanece fija al cambiar la hora o seleccionar una entidad. El directorio permite buscar municipio,
nombre o clave y muestra 40 resultados por página, ordenados por precio descendente.

### Filtros y selección territorial

Al cambiar sistema o tensión, se conserva el estado elegido solo si tiene nodos
en el nuevo conjunto. De lo contrario se retira ese filtro y se anuncia el cambio;
la hora y la búsqueda permanecen. Por ejemplo, Nuevo León → BCS muestra el ámbito
BCS y sus nodos, sin arrastrar la selección de Nuevo León.

«Quitar filtro de estado» conserva sistema, tensión y búsqueda. El ámbito activo
aparece junto a los controles, en la lectura territorial y en el directorio. Una
combinación vacía explica sus filtros y ofrece una salida explícita, como «Ver
todos los niveles de tensión» para BCS + 400 kV. No se muestra un promedio cero.

La búsqueda solo filtra el directorio y puede borrarse sin cambiar el mapa ni su
promedio. No se pueden seleccionar entidades sin nodos para el sistema/tensión
actuales; el aviso es visible y accesible. Los nodos sin ubicación verificable
permanecen en el directorio cuando no hay un filtro de estado.

Prueba de regresión con nodos sintéticos: `node --test tests/map-filters.test.cjs`.

### Escala de color de 24 horas

Para cada combinación de sistema y tensión, `mapa-escala.js` calcula los promedios por entidad
de las 24 horas del día disponible. Los extremos de esos promedios, incluyendo cero, definen
un único dominio: no se usan extremos de precios nodales para colorear promedios estatales.
La leyenda «Escala fija · 24 h · fecha» conserva ese dominio al mover la hora, elegir una entidad
o buscar en el directorio. Solo cambia al seleccionar otro sistema/tensión o cargar nuevos datos.

Los precios negativos usan azul; cero es claro y está marcado en la leyenda; los positivos
usan tonos cálidos. El gris neutro indica ausencia de datos y nunca representa cero. Un conjunto
sin entidades ubicadas muestra extremos «—»; un conjunto de ceros mantiene el valor y no divide
entre cero. Los nodos sin ubicación siguen consultables en el directorio, fuera del dominio.

Pruebas sin red ni navegador: `node --test tests/map-scale.test.cjs`.

### Perfil nodal de 24 horas

Cada fila del directorio ofrece **Ver 24 h** junto a la clave. Abre una ficha en la misma página con la
serie `pml[0..23]` del nodo y del día publicado: fecha, sistema, MXN/MWh, curva H1–H24 con referencia cero,
la hora elegida en el mapa y una tabla alternativa. La escala de esta curva pertenece al nodo y al día;
el mapa conserva su escala fija de promedios por entidad.

Abrir o cerrar la ficha no cambia filtros, búsqueda, página ni hora. El foco pasa al título al abrir y
vuelve al botón de origen al cerrar; si esa fila ya no está visible, vuelve a la búsqueda. Escape también
cierra la ficha. Un nodo excluido después por filtros/búsqueda permanece abierto con aviso. Una nueva
descarga actualiza la ficha por clave; si esa clave desaparece, se retiran las cifras y la curva anteriores.
No hay consultas adicionales, histórico ni enlace compartible del perfil.

`node --test tests/map-profile.test.cjs` comprueba valores originales, H1/H24, selección independiente,
correcciones de descarga, nodo ausente, signos, cero y tramos sin imputar faltantes. `tests/map.cjs` incluye
el recorrido de apertura/cierre con teclado, contexto conservado y ficha fuera de búsqueda.

### Tensiones del catálogo

El esquema 1 de `price-map.json` conserva `voltage` y añade dos campos por nodo:

- `voltage_raw`: texto exacto de la celda oficial, incluidas las tensiones compuestas como `400/230`.
- `voltage_levels`: niveles numéricos positivos, finitos y sin duplicados, en orden de aparición; por ejemplo `[400, 230]`.
- `voltage`: número cuando hay un solo nivel; `null` para varios niveles o sin dato. No se elige un nivel principal.

Una celda vacía o ausente conserva `voltage_levels: []` y `voltage: null`; el directorio muestra «—».
Un formato no vacío que no pueda interpretarse como niveles separados por `/` detiene la importación con
la clave del nodo, antes de sustituir el mapa guardado. El texto no se interpreta como 0 ni se ignora.
Los nodos sin cruce en el catálogo también conservan tensión desconocida.

El lector sigue aceptando los JSON anteriores con `voltage` numérico o `null`. El filtro **400 kV** incluye
todo nodo cuyos niveles contengan 400, también `230/400`; el directorio muestra el texto completo original.
La validación de los nodos de referencia usa la misma pertenencia y copia los tres campos de tensión a
`monitor.json`, sin cambiar sus series ni los nodos elegidos.

Pruebas sin red ni navegador: `python3 -m unittest discover -s tests -p 'test_price_map_voltage.py' -v`
y `node --test tests/map-voltage.test.cjs`. La primera está incluida en la detección Python del workflow;
la segunda se ejecuta junto al lector de demanda.

Descarga inicial: 27-09-2026, 2,610 nodos (SIN 2,458; BCA 121; BCS 31); 9 no tienen
entidad verificable en el cruce de catálogo y se excluyen del color, pero permanecen
consultables. La fecha de publicación de cada sistema se muestra en la página.

`pipeline/build_price_map.py` también actualiza el selector del panorama con:

- `06ESC-400`: Escobedo, General Escobedo, zona de carga Monterrey.
- `03SAU-400`: El Sauz, Pedro Escobedo, Querétaro.
- `08RMV-400`: Riviera Maya-Valladolid, Valladolid, Yucatán.

Son 400 kV verificados en el catálogo v2026-09-23. Los mismos nodos son ahora los
valores predeterminados de `fetch_official.py`.

Archivos añadidos: `mapa.html`, `mapa.js`, `data/price-map.json`,
`data/mexico-states.json`, `../pipeline/build_price_map.py`,
`../tests/map.cjs` y `../tests/test_price_map.py`. Se amplió `monitor.css`.
Las respuestas crudas y su manifiesto SHA-256 están en `pipeline/map-source/`;
la geometría original de 28 MB se conserva localmente e ignora en Git. La versión
simplificada para el navegador no se debe usar para deslindes territoriales.
Si falla una descarga, el mapa previo permanece guardado; la interfaz muestra
un aviso de antigüedad pasadas 30 horas. GitHub Actions ejecuta el conector diariamente y publica los archivos validados.

El emblema `assets/mem-energy.svg` es un diseño original de gota azul asimétrica con
rayo claro. Se usa junto a MEM Monitor y como favicon. No incorpora logotipos,
letras, archivos gráficos ni denominaciones de Luz y Fuerza del Centro o Vitol.

Verificación adicional: `node tests/map.cjs` (mismos requisitos de Playwright),
mapa de 32 entidades, selector horario, filtros, búsquedas, fallos de carga,
selector de 400 kV y ausencia de desbordamiento móvil a 320 y 390 px.

## Publicación diaria

`.github/workflows/publish.yml` ejecuta los conectores a las 07:17 CDMX (13:17 UTC),
también con cada cambio en main o ejecución manual. Usa el día de operación actual
o el último anterior disponible; nunca adelanta el mapa al día siguiente.
El conector mensual conserva el último mes publicado en `monitor.json.generation`. Por separado,
`fetch_generation_weekly.py` actualiza `generacion-semanal.json` desde la caché mensual L0; este es el
archivo que consume el bloque C, con semanas completas, parciales y faltantes identificados.
Guarda JSON en el repositorio, evidencia de descarga durante 14 días y despliega
solo HTML/CSS/JS, imágenes y datos públicos. No publica código Python ni pruebas.
Ante fallos de fuentes, conserva datos válidos, muestra sus fechas y marca el workflow
como fallido después del despliegue. Las notificaciones dependen de los ajustes de GitHub.

### Responsable de la descarga de PML

En la publicación diaria, `fetch_official.py --skip-pml` actualiza demanda y generación mensual.
PML queda a cargo de `build_price_map.py`, que valida los reportes MDA SIN/BCA/BCS y escribe
`price-map.json` y las referencias de `monitor.json.pml` desde la misma publicación.
Así se evita una consulta adicional a SW-PML que después sería sustituida por el reporte del mapa.

`--skip-pml` conserva el bloque PML anterior completo, incluidos estado, periodo, errores y sellos.
Si no existe, deja `unavailable`, sin periodo, descarga ni intento fechados, hasta que el mapa lo actualice.
El `generated_at` global del JSON no indica una descarga nueva de PML. La opción solo excluye PML
del resultado de ese primer comando; el workflow sigue fallando si falla el paso del mapa, demanda,
generación mensual o generación semanal, aunque Pages publique el último conjunto válido.

La CLI sin `--skip-pml` conserva la descarga SW-PML y su código de error, incluidos `--date` y `--nodes`.
Pruebas de responsabilidades y fallos con fixtures: `python -m unittest discover -s tests -p 'test_pipeline_ownership.py' -v`.

GitHub Pages debe usar la fuente **GitHub Actions**; el dominio sigue siendo edarji.net.

### Identidad visual
La portada, el monitor y el mapa comparten una composición editorial con la paleta original negro, crema y dorado. Los títulos de los módulos aluden al jazz; los subtítulos conservan el nombre técnico, las unidades y la cobertura del indicador. El símbolo azul es un diseño propio.
