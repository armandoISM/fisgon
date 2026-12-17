# FISGÓN — contexto para Claude Code

## Cómo trabajar conmigo (Armando)
- Háblame en **español**. Tengo poca experiencia con la terminal y git: explícame en palabras simples qué vas a hacer antes de correr comandos.
- **No des nada por sentado.** Si algo no está claro, pregúntame **antes** de construir, borrar o publicar.
- Antes de un `git push`, muéstrame qué archivos cambiaron y espera mi visto bueno. Mensajes de commit en español.
- Este repositorio es **público**: nunca agregues archivos de la empresa (desgloses de SIGNAM, catálogos, plantillas .pptx, fotos de testigos, Excel de seguimiento) ni secretos. `js/config.js` sí va: su CLIENT_ID y API_KEY son públicos por diseño (la clave está restringida a `https://armandoism.github.io/*` y a Google Drive API).

## Qué es
FISGÓN es una plataforma web interna de In-Store Media para vigilar los testigos (fotos de evidencia) de campañas en pantallas digitales.
- Página: https://armandoism.github.io/fisgon/ (GitHub Pages, rama `main`, carpeta raíz). Repo: `armandoISM/fisgon`.
- Sitio **estático** sin servidor ni build: HTML + CSS + JavaScript con módulos ES. Los cambios se publican al hacer push a `main` (tarda 1–2 min).
- Módulo activo: **Testigos Liverpool**. Próximamente: **Copetes digitales** (Chedraui, La Comer) y **Mupi digital Chedraui** (aparecen como tarjetas "Próximamente" en `MODULOS_PROXIMOS` de `js/app.js`).

## Estructura
```
index.html            barra superior, menú lateral (#menu), fondo animado, <main id="app">
css/styles.css        tema oscuro: cian #22d3ee + toques rosa Liverpool #fb29a4 dentro del módulo
js/config.js          CLIENT_ID, API_KEY, DATA_FILE_ID, ADMIN_EMAIL, nombres de carpetas, umbrales 30 % / 75 %
js/app.js             interfaz: rutas, Inicio, menú, panel, campaña, nueva campaña, configuración, registro
js/intro.js           presentación: el ojo se abre y se desliza al Inicio (solo al cargar en `#/`)
js/auth.js            inicio de sesión con Google Identity Services (token en el navegador, dura 1 h)
js/drive.js           Google Drive API v3 por fetch (listar, crear carpetas, subir/actualizar JSON, permisos, mover)
js/desglose.js        lee el "desglose Excel" de SIGNAM V2 y el Catálogo Admira; nombres de carpetas
js/store.js           modelo de datos, estados de pantalla, % de avance, sincronización con Drive, registro
js/ppt.js             genera el PPT de evidencias a partir de la plantilla del usuario (JSZip + XML)
js/xlsx.js            lector/escritor mínimo de .xlsx (sin dependencias)
js/vendor/jszip.min.js  JSZip 3.10.1 (MIT)
docs/PUESTA_EN_MARCHA.md  guía de configuración de GitHub y Google Cloud
```
Rutas (hash): `#/` Inicio · `#/liverpool` Panel · `#/liverpool/c/<id>` Campaña · `#/liverpool/nueva` · `#/liverpool/registro` · `#/liverpool/config`. Los links viejos (`#/c/…`, `#/panel`) se redirigen.

## Cómo funciona Testigos Liverpool
1. **Alta:** el admin sube el *desglose Excel* de SIGNAM (Campañas → Descargas → Descargar desglose Excel). Solo campañas de **proveedor** que estén en *Seguimiento operativo* de SIGNAM. Se revisa a mano contra "Ver detalle" de SIGNAM; se pueden quitar o agregar pantallas (del Catálogo Admira).
2. **Carpetas en Drive** (cuenta armandobollasism@gmail.com): `Testigos Liverpool / 2026-12 Diciembre / OREO (08-12 al 28-12) / 072 L PUEBLA ANGELOPOLIS / VIDEO WALL CRIUS · HAUS`.
   - El mes es el del **inicio** de la campaña.
   - Una subcarpeta por soporte; si un soporte se repite en la tienda, se agrega el nombre de pantalla sacado de "Nombre en plataforma" (lo que distingue a cada una).
   - "Testigos Liverpool" está compartida como *cualquiera con el link puede editar* (ahí suben los operadores). "Testigos Liverpool · Sistema" es privada: guarda `testigos-data.json` (compartido solo lectura para la vista pública), `catalogo-admira.json` y `plantilla-testigos.pptx`.
3. **Panel:** el admin aprueba **la mejor foto de cada pantalla**. Estados: Sin foto, Por revisar, Completa (cuentan para el %), Regresar y No hay (marcas manuales). % = pantallas completas / total. "Compartido" = fecha de la foto aprobada. Avisos: 1er shot ≥ 30 %, 2º shot > 75 %, Entrega = 100 %; el admin registra cada envío.
4. **Generar PPT:** usa la plantilla del usuario (portada + bases Videowall, Megamupi Digital, Banner Digital, Espectacular In-Store, Espectacular Out-Store; cada base dice `CAMPAÑA`, `TIENDA NO.` y su categoría). Una diapositiva por pantalla con la foto aprobada (estilo rectángulo biselado, sin recortar); sin foto → recuadro gris "TRABAJANDO EN ELLO". Textos: campaña, "L PUEBLA ANGELOPOLIS", "Tienda 72" y la categoría. Archivo: `Evidencias_<CAMPAÑA>_dd-mm-aaaa_al_dd-mm-aaaa.pptx`.
   - Soporte → base: VIDEO WALL CRIUS / VIDEO WALL POSTER LED / PANTALLAS CUADRADAS → Videowall · MEGA MUPI DIGITAL → Megamupi · BANNER DIGITAL → Banner · COLUMNA DIGITAL / LED ALTABRISA / LED VALLARTA → In-Store · APARADOR INSURGENTES / APARADOR POLANCO / C&C MTY / PANTALLAS LED ANTEA → Out-Store (tabla en `js/desglose.js`).
5. **Permisos:** solo `ADMIN_EMAIL` da de alta, aprueba y registra shots. Cualquiera con el link ve el panel sin iniciar sesión (lee `testigos-data.json` con la API key). La vista pública muestra lo último que sincronizó el admin.

## Cuidados al programar
- Mantén el sitio sin build ni dependencias nuevas salvo que lo pida. Nada de frameworks.
- Google Cloud: proyecto "Testigos Liverpool", app OAuth en modo **Prueba**, alcance `https://www.googleapis.com/auth/drive`, origen autorizado `https://armandoism.github.io`. Es gratis (nivel estándar de Drive API); no aceptar pruebas con tarjeta.
- En `ppt.js`: al limpiar la plantilla se quitan diapositivas, notas, secciones (`p14:sectionLst`) y fotos huérfanas para que PowerPoint no pida "reparar". El ancho de un cuadro de texto está en `a:xfrm/a:ext` (no en `a:extLst/a:ext`).
- Respeta `prefers-reduced-motion` en animaciones nuevas.
- Para probar sin tocar el Drive real se puede usar Playwright con Drive simulado (interceptando `www.googleapis.com`); los archivos de prueba de la empresa **no** van en este repo.
