# FISGÓN

Plataforma de In-Store Media para vigilar testigos de campañas. Primer módulo: **Testigos Liverpool**, herramienta web para organizar los testigos fotográficos de las campañas de proveedor en Liverpool (In-Store Media).

- **Alta de campaña** desde el *desglose Excel* de SIGNAM V2. Crea en Google Drive las carpetas
  `Mes → Campaña → Tienda → Soporte (· pantalla)` para que los operadores solo suban fotos.
- **Panel de avance:** % de pantallas con testigo aprobado, avisos al 30 %, al pasar del 75 % y al 100 %, y registro de shots enviados.
- **Aprobación** de la mejor foto por pantalla, con estados *Sin foto, Por revisar, Completa, Regresar y No hay*.
- **Generar PPT** con la plantilla de Liverpool: una diapositiva por pantalla y "TRABAJANDO EN ELLO" en las que aún no tienen foto.
- **Exportar a Excel** y **Registro** de todo lo que pasa en Drive.

Es un sitio estático (GitHub Pages). Los datos viven en el Google Drive del administrador; este repositorio solo tiene código.

**Puesta en marcha:** ver [docs/PUESTA_EN_MARCHA.md](docs/PUESTA_EN_MARCHA.md).

## Estructura

```
index.html
css/styles.css
js/config.js      ← CLIENT_ID, API_KEY y DATA_FILE_ID
js/app.js         interfaz (inicio, menú, módulo Testigos Liverpool)
js/drive.js       Google Drive API v3
js/auth.js        inicio de sesión (Google Identity Services)
js/desglose.js    lectura del desglose de SIGNAM y del Catálogo Admira
js/store.js       modelo de datos y sincronización
js/ppt.js         generador de la presentación
js/xlsx.js        lector/escritor de Excel
js/vendor/        JSZip 3.10.1 (MIT)
```

Página: https://armandoism.github.io/fisgon/
