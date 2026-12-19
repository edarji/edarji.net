# Generación semanal · comparación estacional

## Petición y resultado

Lalo pidió sustituir la gráfica mensual por un gráfico estacional del año, siguiendo el lenguaje visual de Charlie Parker's Bebop: una banda histórica y la línea del año actual.

La vista usa fondo oscuro, banda gris azulada y línea cian. Cada punto representa **la suma de energía de esa semana en GWh**, de lunes a domingo según el calendario ISO. La tabla desplegable conserva fechas, valores y cobertura.

![Vista estática con el mismo SVG utilizado por el monitor](vista-previa.svg)

La imagen es una vista estática del componente, con el corte disponible el 6 de diciembre de 2026. Se exportó usando la misma función `MEMGeneracionSemanal.svg` que utiliza la página.

## Fuente y comparación

Fuente: [CENACE · Energía generada por tipo de tecnología](https://www.cenace.gob.mx/Paginas/SIM/Reportes/EnergiaGeneradaTipoTec.aspx).

Se suman los MWh horarios de las 11 tecnologías del SEN y se dividen entre 1,000. Se utiliza exclusivamente la liquidación Original (L0) en el año actual y en los años históricos.

La banda contiene el mínimo y máximo del total de la misma semana ISO entre los cinco años anteriores. El año de la línea queda excluido. Cada semana requiere al menos dos años válidos para dibujar banda; su tabla identifica los años contribuyentes. Los huecos y las semanas parciales interrumpen la línea.

Se preservan los registros oficiales de Hora 25. La fuente SEN agrega sistemas con distintos calendarios operativos: no se convierte toda la serie a una sola zona para descartar o reconstruir esas horas.

## Datos iniciales verificados

- 70 meses L0: enero de 2021 a octubre de 2026.
- 51,127 registros de operación y 2,130 días.
- 260 semanas históricas completas de 2021–2025.
- Banda con cinco años en S1–S52. S53 sin banda en esta ventana histórica.
- 43 semanas completas de 2026, hasta el 25 de octubre.
- S44 contiene seis días y 144 registros: se muestra como parcial y queda fuera de la línea.
- S1 de 2026 comienza el 29 de diciembre de 2025.

Un recálculo independiente de los CSV cotejó 148 valores del JSON publicado, con diferencia máxima de 0 GWh. Como comprobación puntual, S43 de 2026 suma **6,765.2985341 GWh**; su banda histórica abarca **6,114.3410667–6,880.8605247 GWh**.

## Actualización

El pipeline publica `mem-monitor/data/generacion-semanal.json` y conserva una caché mensual normalizada en `pipeline/generation-cache.json`. La corrida ordinaria recupera el último mes publicado y cualquier mes faltante; reutiliza el resto del histórico.

La validación verifica el período dentro del CSV, porque el sitio puede devolver el último mes aunque se haya solicitado otro. Un nombre de archivo por sí solo no prueba el período del contenido.

Si falla una descarga, se conserva la última publicación válida con sus fechas; se registra el intento y el estado atrasado. El workflow publica ese estado válido y señala el fallo de la actualización. Los ZIP son evidencia temporal, no forman parte de la caché derivada publicada.

## Verificación y ubicación

Las pruebas cubren parser, Hora 25, duplicados y faltantes, cambios de año ISO, semana 53, actualización incremental y conservación del último dato válido. El frontend valida el contrato, mantiene ceros, corta huecos y excluye parciales de la línea y de su escala.

Se inspeccionaron los SVG de escritorio y móvil. La suite existente de navegador se actualizó para esta vista y queda pendiente de ejecución en un entorno habilitado. Esta vista estática no equivale a una prueba de toda la página en un navegador.

La imagen artística permanece arriba, en la cabecera `.ops-head > .ops-strip`. La revisión de rostro y grafiti se entrega en el PR #27.
