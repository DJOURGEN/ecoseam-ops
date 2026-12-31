# Guía técnica de SEAMX

## 1. Arquitectura actual

La aplicación se entrega como sitio estático y PWA. El archivo `index.html` contiene las vistas HTML y gran parte de la lógica JavaScript. Usa módulos complementarios cargados mediante etiquetas `script`, una hoja CSS base, bibliotecas desde CDN y servicios externos. No convertir a un framework ni cambiar el orden de carga sin pruebas de regresión.

### Archivos y responsabilidades

| Archivo | Responsabilidad |
| --- | --- |
| `index.html` | Estructura de la interfaz, navegación, lógica principal y estilos adicionales de módulos. |
| `assets/css/base.css` | Tokens de diseño, tipografía, componentes, disposiciones y estilos base. |
| `liderazgo.js` | Evaluaciones de liderazgo preventivo, historial y puntajes. |
| `firmas-liderazgo.js` | Autenticación y tratamiento de firmas personales en liderazgo. |
| `seamx-ac07.js` | Reprogramación operacional y generación de reportes. |
| `seamx-extras.js` | Ajustes operativos complementarios, radar y planificación. |
| `seamx-nov26.js` | Ajustes históricos de noviembre; existe en el repositorio y la precarga PWA. No figura como script directo en el HTML de referencia: verificar dependencias antes de retirarlo. |
| `seamx-sw.js` | Service worker: caché, estrategias de red y recuperación offline. |
| `manifest.json` | Configuración de instalación PWA. |
| `netlify.toml` | Directorio de publicación del sitio estático. |
| `supabase/functions/seamx-safe-analyze/index.ts` | Implementación de la función de análisis de seguridad. |

## 2. Mapa para ubicar módulos

Buscar en `index.html` por el ID indicado. Los nombres de archivo de la tabla anterior permiten localizar lógica complementaria.

| Módulo | ID de vista |
| --- | --- |
| Centro de comando | `view-comando` |
| Entrega de guardia | `view-entrega` |
| Dashboard | `view-dashboard` |
| Actividades | `view-actividades` |
| Restricciones | `view-restricciones` |
| Control de patios | `view-patios` |
| Ocupabilidad | `view-ocupabilidad` |
| Dashboard operativo | `view-opsdashboard` |
| Habilitado | `view-habilitado` |
| Liderazgo preventivo | `view-liderazgo` |
| Vista Antamina | `view-antamina` |
| Coproductos | `view-coproductos` |
| Gestión de mantenimiento | `view-mantenimiento` |
| Seguridad | `view-seguridad` |
| Programación diaria | `view-programacion` |
| Resumen | `view-resumen` |
| Administración | `view-admin` |

## 3. Ubicación de los cambios

- Ajustes generales de formato: partir de `assets/css/base.css`. Revisar también los bloques de estilos posteriores en `index.html` porque pueden sobreescribir las reglas base.
- Cambios funcionales: localizar la vista y sus manejadores. Verificar los scripts complementarios.
- Roles y permisos: revisar las restricciones de interfaz y las políticas de acceso del backend; ocultar controles en HTML no sustituye la autorización del servidor.
- Configuraciones de integración: identificar servicio y dueño autorizado; documentar nombres de variables y dependencias sin copiar secretos.
- Power BI: revisar la integración del reporte en la vista operativa y comprobar el acceso autorizado al informe.
- PWA: al incorporar o quitar recursos locales, revisar `CORE_ASSETS` y la versión de caché en `seamx-sw.js`.

## 4. Flujo de modificación recomendado

1. Crear una rama desde una versión estable.
2. Hacer cambios acotados por módulo y revisar el diff.
3. Probar navegación, escritorio, móvil, roles y funciones dependientes en ambiente autorizado.
4. Validar que la PWA pueda instalarse y recuperar sus recursos sin red.
5. Registrar los resultados; solicitar revisión antes de integrar.
6. Publicar mediante el mecanismo aprobado y verificar funcionamiento.
7. Disponer de una versión anterior comprobada para recuperación.

## 5. Siguiente etapa de organización

La primera extracción separa únicamente el bloque original de CSS base en un archivo propio, manteniendo el orden respecto de los demás bloques. Los estilos específicos y la lógica inline permanecen en el HTML. Una futura modularización de JavaScript debe identificar funciones globales, eventos inline, dependencias, orden de ejecución, permisos y comportamiento offline antes de trasladar cada grupo.

Esta guía describe el código del repositorio, no certifica las configuraciones ni la disponibilidad de cuentas externas.
