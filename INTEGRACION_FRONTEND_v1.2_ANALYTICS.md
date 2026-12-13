# RehabTrack FrontEnd v1.2 — Analytics

Incremento sobre el ZIP FrontEnd v1.1. El diseño, rutas, autenticación, asignación y configuración de API se conservan. El dashboard aparece en **Rutinas asignadas → Detalle de rutina**, después de los ejercicios de la pauta. No hay nuevas dependencias ni gráficos externos.

## Uso

1. Mantener Express v1.3.1 ejecutándose en puerto 3000, en un entorno de pruebas con perfiles ficticios. Servir esta carpeta por HTTP local (por ejemplo, `python -m http.server 5501 --bind 127.0.0.1` si el puerto está libre). Abrir `http://127.0.0.1:5501/login.html`.
2. Iniciar sesión como el profesional propietario de la rutina. Abrir la rutina `prueba` o una rutina de pruebas con sesión sincronizada.
3. En RehabTrack Analytics seleccionar una sesión y un ejercicio. El progreso es el de la rutina completa; repeticiones, series y métricas pertenecen al ejercicio de la sesión seleccionada.
4. Elegir una sesión registrada anteriormente para comparar. Actualizar resultados recarga el detalle y el historial. No se modifican las prescripciones ni los resultados.

## Contrato y tratamiento de datos

- El detalle `GET /api/rutinas/:id` existente proporciona el progreso, las prescripciones y las referencias a las sesiones. Se consulta `GET /api/sesiones/:idSesion/resultados` con el Bearer de la sesión profesional existente, solo para la selección y una comparación opcional. Los resultados no se guardan en almacenamiento persistente del portal ni se envían a terceros.
- Se muestra el nombre del catálogo por `IdRutinaEjercicios` y el lado del resultado. No se mezclan movimientos ni lados. El endpoint debe autorizar al profesional; el cliente no sustituye la autorización del servidor.
- Las estadísticas mín., máx. y media se toman de `MetricasBiomecanicas`, no de la curva reducida. Tiempo activo en segundos; el eje angular conserva 0–180°. Se muestra objetivo efectivo solo si fue registrado en `ConfiguracionAplicada.anguloObjetivoEfectivo`. La meta nominal se etiqueta por separado. No se fabrican puntos ni se interpolan pérdidas. Se separan también los saltos superiores a dos intervalos nominales de muestreo.
- Calidad = muestras válidas / (válidas + inválidas). Sin muestras, no hay porcentaje. No equivale a exactitud clínica. No se calcula mejoría clínica.
- Comparación descriptiva dentro de la misma rutina y prescripción, misma lateralidad, pauta, versión, método, intervalo y configuración aplicada. Solo calcula diferencias si ambas ejecuciones del ejercicio están completas y tienen muestras válidas. Se pueden ver valores de ambas cuando las condiciones difieren, pero sin diferencias numéricas. Historial ordenado por fecha de registro, no fecha de ejecución; útil para detectar sincronizaciones tardías sin afirmar que es el orden real de ejecución.
- Una sesión histórica o cancelada sin resultados se muestra como tal, nunca como 0 repeticiones inventadas. Los parciales con resultados sí muestran sus datos. Si hay un error al leer, se presenta un mensaje y no se muestran resultados obsoletos. La comparación se habilita cuando existen sesiones previas; el historial usa las referencias entregadas por la API existente, sin paginación del servidor en este incremento.
- Sin imágenes, vídeo ni landmarks. No incorpora un sistema distribuido de Big Data: es una capa de analítica descriptiva de series temporales sobre PostgreSQL, con carga bajo demanda. Agregaciones masivas, paginación server-side y pruebas de volumen son mejoras posteriores.

## Validación

`node --test tests/*.cjs` desde la raíz: 15 pruebas (3 regresiones v1.1 y 12 nuevas de lógica/DOM simulado). `node --check` para cada JavaScript. La verificación visual en Chromium no fue posible: navegación local bloqueada por política del entorno. No se ha consultado Supabase real ni modificado Render. Verificar en navegador local con sesión sincronizada y, después, comparar dos sesiones reales de prueba.

La consulta real de resultados de Backend v1.3.1 incluye `MetricasBiomecanicas!Metricas_ResultadoEj_fk(*)`. Si la FK real tiene otro nombre, PostgREST podría responder con un error: comprobar el nombre con la consulta SQL de verificación y ajustar ese selector solo si es necesario. El dashboard admite relación de métrica como objeto o arreglo de un elemento. No se ha alterado el backend ni el esquema de BD.

## Antes de desplegar

Cerrar RLS, permisos de tablas y RPC, autorización de profesionales/pacientes, credenciales históricas, protección de datos locales y caché, y validar dispositivo físico, sincronización y consultas con usuarios no autorizados. No publicar el frontend nuevo contra el backend antiguo de Render.
