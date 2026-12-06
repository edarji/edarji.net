# Muestra de prueba de generación semanal

Datos de energía reales del CSV CENACE de octubre de 2026, liquidación Original (L0), SEN. Se guardan las tres semanas enteras que caben en ese mes (S41–S43) y la S44 parcial. Los sellos generated_at/fetched_at están fijados para la prueba; no representan la descarga de producción.

La muestra no afirma tener histórico: available_years está vacío y toda la banda es null. Las pruebas que necesitan geometría de banda construyen valores sintéticos explícitos dentro del archivo de test; nunca se sirven como datos oficiales. El JSON de producción se construye por separado desde los CSV oficiales de 2021–2026.

S44 conserva 6/7 días y 144 registros observados; hours_expected es null porque falta el 1 de noviembre y aún no puede saberse si la fuente publicará Hora 25.
