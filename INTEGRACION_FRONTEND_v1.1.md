# RehabTrack FrontEnd v1.1 — Compatibilidad con Backend v1.3.1

Base: ZIP rehabtrack-frontend-main aportado por el equipo. Cambios limitados a asignación, lateralidad, configuración local, separación de sesión y progreso. No se cambian los servicios de autenticación del backend ni el motor de cámara.

## Ejecución local

Mantén Express v1.3.1 activo en el puerto 3000 y conectado a una base aislada con datos ficticios. Desde esta carpeta, abre PowerShell y ejecuta `python -m http.server 8080 --bind 127.0.0.1`. Abre `http://127.0.0.1:8080/login.html` en el navegador. También es posible usar Live Server en localhost o 127.0.0.1. Inicia sesión como profesional de prueba. La API del portal será `http://127.0.0.1:3000/api`; el emulador sigue utilizando `http://10.0.2.2:3000/api`.

No publicar esta versión todavía: en un host no local el archivo api-config.js conserva la URL de Render, cuyo backend anterior no admite el contrato nuevo. No utilices el portal alojado para las pruebas de asignación. No se ha desplegado nada.

## Asignación

Selecciona un paciente y un ejercicio compatible del catálogo. Indica derecha o izquierda en cada tarjeta, series y repeticiones. Se admite el mismo ejercicio en varias pautas, incluida la bilateral. No se asigna lateralidad por defecto. La API recibe IdEjercicio, Lateralidad, Series, Repeticiones y Orden. El profesional se identifica por el token; los parámetros angulares, descanso y mantenimiento son responsabilidad de Backend v1.3.1. Los históricos permanecen visibles, con lado sin definir cuando corresponde.

## Pruebas

`node --test tests/contrato-portal.test.cjs` ejecuta pruebas de lógica usando un DOM y API simulados, sin dependencias ni red. No equivale a una prueba visual del navegador o con Supabase real.

Pendiente: asignación y sesión física en RT Integrada con datos ficticios, consulta de las cuatro tablas de resultados, métricas en el portal, validación en teléfono físico y seguridad previa a despliegue.
