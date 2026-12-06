# Generación semanal · SEN · Original (L0)

`fetch_generation_weekly.py` lee la misma fuente pública que el conector mensual:
[Energía Generada por Tipo de Tecnología, CENACE](https://www.cenace.gob.mx/Paginas/SIM/Reportes/EnergiaGeneradaTipoTec.aspx).
Aunque la descarga se publica por **mes de operación**, cada CSV contiene registros horarios de energía
en **MWh** del SEN, para once tecnologías. Se suman las tecnologías y los registros de cada semana y
se divide entre 1,000 para obtener **GWh de esa semana**, sin acumulación progresiva desde enero.

## Actualización regular

```sh
python3 pipeline/fetch_generation_weekly.py
```

El workflow `publish.yml` ejecuta este comando después de los conectores existentes. Consulta el mes
publicado, descarga únicamente los meses que falten en la caché y refresca el último mes disponible.
Con la caché incluida en este cambio, la ejecución ordinaria hace un GET de la página y un POST para
un solo mes. No vuelve a descargar cinco años en cada ejecución.

- `pipeline/generation-cache.json`: sumas diarias MWh exactas como cadenas decimales, número de registros,
  mes, liquidación, publicación, consulta, nombre del CSV y SHA-256 del original.
- `mem-monitor/data/generacion-semanal.json`: vista semanal pequeña que consume el navegador.
- `pipeline/generation-source/`: ZIP de cada consulta, ignorado por Git y conservado por el artifact de
  evidencia del workflow durante 14 días.

Sin caché, el mismo comando recupera los meses necesarios agrupando las consultas por año. El rango
predeterminado es los cinco años ISO anteriores más el año ISO actual. Para reproducir el corte inicial:

```sh
python3 pipeline/fetch_generation_weekly.py --history-start 2021 --as-of 2026-12-06
```

`--cache`, `--output` y `--source-dir` permiten usar rutas aisladas. `--as-of` fija el calendario del corte;
no adelanta la publicación de CENACE ni genera observaciones futuras.

Si la fuente, el ZIP o su validación fallan, el proceso devuelve código 1 y conserva la publicación
anterior con `status: stale`, sus cifras, `generated_at` y `fetched_at`. Solo cambian `last_attempt_at`
y `error`. Sin publicación previa puede mostrar la caché validada como atrasada; sin datos válidos
queda `unavailable`. El workflow continúa publicando los datos válidos y señala el fallo después del
despliegue, igual que los conectores existentes. La caché en disco se sustituye solo al completar la actualización.

## Reglas de fuente y cobertura

Se usa **Original (L0)** en todos los años. Las reliquidaciones L1/L2/L3 pueden venir en el mismo ZIP,
pero no se mezclan con L0. Se comprueba el mes declarado dentro del CSV y las fechas de todas sus filas;
el nombre del ZIP o el periodo solicitado no bastan. El formulario Telerik puede ignorar una fecha
mal serializada y devolver el mes más reciente, por eso esa verificación es obligatoria.

Cada archivo debe tener SEN, MWh, las once tecnologías esperadas, todos los días del mes y registros
únicos 1–24 por día. Una **Hora 25 oficial adicional** se conserva y se suma. El histórico descargado
contiene siete días así: 31-oct y 7-nov de 2021; 30-oct y 6-nov de 2022; 5-nov de 2023;
3-nov de 2024; 2-nov de 2025. Las semanas correspondientes tienen 169 registros, no 168.

Se usan Día/Hora de operación del reporte; no se convierten a UTC usando una sola zona del SEN.
La cobertura expresa **registros horarios publicados**, no duración física reconstruida. Cero es válido
en una tecnología; celda vacía, NaN, infinito, negativo, duplicado o cambio de columnas causa rechazo.
El parser mensual legado también admite esa Hora 25 adicional y exige la misma base diaria completa.

## Calendario y banda

- Semanas ISO 8601, lunes–domingo, con **año ISO**. S1 de 2026 incluye 29-dic-2025 a 4-ene-2026.
- Solo una semana cerrada con siete días completos entra en la línea o en el histórico.
- Para cada número de semana se suma primero cada año por separado; después se toma el mínimo y el
  máximo de esos totales. El año actual está excluido del histórico.
- La banda necesita al menos dos años válidos; `historical_years` documenta exactamente cuáles.
  Con cero o un año, ambos extremos son `null`; no se inventa una banda.
- Las semanas parciales conservan `partial_gwh` fuera de la línea, `days_observed` y `hours_observed`.
  `hours_expected` queda `null`: un día aún no publicado podría incluir Hora 25. Los faltantes no son cero.
- No se interpolan huecos ni se copia S52 a S53. Los años 2021–2025 no tienen S53 ISO; 2026 sí.

## Corte inicial verificado

70 meses L0, enero de 2021 a octubre de 2026: **51,127 registros**, **2,130 días**. Los años 2021–2025
tienen 52 semanas completas cada uno. La línea de 2026 tiene S1–S43; S44 es parcial, con 6 días y
144 registros; S45–S53 no tienen datos. Último día observado: 31-oct-2026. Última semana completa:
19–25-oct-2026. Octubre L0 se publicó el 14-nov-2026; esta es generación liquidada con rezago.

El total de octubre de 2026 es **30,905,683.4336 MWh**, igual al bloque mensual de `monitor.json`.
La verificación independiente de los 70 CSV coincidió exactamente en 148 valores: 43 semanas de
2026, su parcial y los 104 extremos de la banda histórica. Las fechas, cobertura y siete Horas 25
también coincidieron.

## Contrato del navegador

El JSON usa `schema_version: 1`, `metric: generation`, `unit: GWh`, `system: SEN`, `calendar: ISO-8601`.
Incluye `current_year`, `status`, `generated_at`, `fetched_at`, `last_attempt_at`, `error`, `source`,
`history` y `weeks`. `source.last_observed_date` es el último día con registros; `source.last_complete_date`
es el domingo de la última semana completa del año actual. `history` identifica rango, años disponibles
y mínimo de dos años. Cada semana conserva fechas, estado, energía actual o parcial, cobertura,
extremos históricos y años contribuyentes. Un valor de energía puede ser cero; `null` significa ausencia.

## Pruebas

```sh
python3 -m unittest discover -s tests -p 'test_generation_weekly.py' -v
node --test tests/generacion-semanal.test.cjs
```

Las pruebas Python cubren Hora 25, ceros, entradas inválidas, periodo devuelto incorrectamente,
liquidaciones, estado Telerik, cruce de año ISO, orden de agregación, exclusión del año actual,
banda con menos de dos años, parcial, S53, refresco incremental y conservación ante fallos.
El caso real `tests/fixtures/generation/2021-10-L0.csv` reproduce 745 registros y
27,626,322.4019 MWh. Su archivo `.source.json` conserva procedencia, hashes y la normalización de
formato UTF-8/LF; los valores horarios no fueron alterados.
