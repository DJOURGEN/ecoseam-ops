# SEAMX · Toda la operación en un solo lugar

Plataforma de gestión operativa de ECOSEAM. Aplicación web progresiva (PWA) basada en HTML, CSS y JavaScript, con integración de Supabase, servicios de informes y bibliotecas web.

## Estructura

- `index.html`: inicio, vistas, scripts de aplicación y estilos específicos aún integrados.
- `assets/css/base.css`: estilos base de la interfaz, separados de `index.html` en la preparación técnica del 31/12/2026.
- `liderazgo.js`, `firmas-liderazgo.js`, `seamx-ac07.js`, `seamx-extras.js`: módulos JavaScript complementarios.
- `seamx-sw.js` y `manifest.json`: PWA y caché de recursos.
- `supabase/functions/`: código de funciones del backend.
- `netlify.toml`: configuración de publicación estática.

## Desarrollo

Para revisar la interfaz, servir el directorio mediante un servidor HTTP local (por ejemplo, `python -m http.server 8080`). El sistema puede conectar a servicios operativos según su configuración: no registrar, editar ni eliminar datos reales en pruebas. Usar un entorno de pruebas autorizado antes de validar funciones que escriben datos.

La publicación debe realizarse tras revisar y aprobar los cambios. No versionar secretos, contraseñas, respaldos de bases de datos ni claves privadas.

## Documentación

- [Guía técnica y mapa de módulos](docs/GUIA_TECNICA.md)
- [Lista de verificación para la entrega](docs/VALIDACION_ENTREGA.md)

La preparación no equivale a una migración de titularidad ni a la validación de servicios en producción.
