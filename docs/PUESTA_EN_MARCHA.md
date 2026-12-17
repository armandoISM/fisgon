# Puesta en marcha — FISGÓN (módulo Testigos Liverpool)

Todo se hace con **armandobollasism@gmail.com**. Son cuatro partes. La primera vez toma unos 30–40 minutos.

---

## Parte 1 · Cuenta de GitHub y repositorio

1. Entra a **github.com** → **Sign up** y crea la cuenta con `armandobollasism@gmail.com`.
   El nombre de usuario que elijas formará parte del link. Por ejemplo, con el usuario `armandobollas` el link será
   `https://armandoism.github.io/fisgon/`.
2. Arriba a la derecha: **+** → **New repository**.
   - Repository name: `fisgon`
   - Visibilidad: **Public**. El repositorio solo lleva código: las tiendas, las fotos y el seguimiento viven en tu Drive.
   - Da clic en **Create repository**.
3. En el repositorio vacío, da clic en **uploading an existing file**. Arrastra **todo el contenido** de la carpeta del proyecto (index.html, css, js, docs, README.md y .nojekyll) y da clic en **Commit changes**.
   > Si `.nojekyll` no aparece al arrastrar (Windows lo oculta), créalo con **Add file → Create new file**, nombre `.nojekyll`, vacío, y da clic en **Commit**.
4. **Settings** → **Pages** → en *Build and deployment* elige **Deploy from a branch**, rama **main**, carpeta **/ (root)** → **Save**.
   En 1–2 minutos aparece el link de tu página. Cópialo: lo necesitas en la Parte 2.

## Parte 2 · Proyecto de Google Cloud

1. Entra a **console.cloud.google.com** con `armandobollasism@gmail.com`. Acepta los términos si te los pide.
2. Selector de proyecto (arriba) → **Proyecto nuevo** → Nombre: `Testigos Liverpool` → **Crear**. Asegúrate de que quede seleccionado.
3. **APIs y servicios → Biblioteca** → busca **Google Drive API** → **Habilitar**.
4. Menú → **Google Auth Platform** (antes "Pantalla de consentimiento de OAuth") → **Comenzar**:
   - **Branding / Información de la app:** nombre `Testigos Liverpool`; correo de asistencia `armandobollasism@gmail.com`.
   - **Audience / Público:** tipo **Externo**. Deja el estado de publicación en **Prueba (Testing)**. En **Usuarios de prueba** agrega `armandobollasism@gmail.com`.
   - **Data Access / Acceso a datos** → **Agregar o quitar permisos** → marca `https://www.googleapis.com/auth/drive` (o pégalo en "Agregar permisos manualmente") → **Actualizar** → **Guardar**.
5. **Clients / Clientes** → **Crear cliente**:
   - Tipo de aplicación: **Aplicación web**. Nombre: `Testigos web`.
   - **Orígenes autorizados de JavaScript:** agrega `https://TU-USUARIO.github.io`, solo el dominio, sin `/fisgon`.
   - **Crear** y copia el **ID de cliente** (termina en `.apps.googleusercontent.com`).
6. **APIs y servicios → Credenciales** → **Crear credenciales → Clave de API**. Cópiala y luego da clic en **Editar clave**:
   - **Restricciones de aplicaciones:** *Sitios web* → agrega `https://TU-USUARIO.github.io/*`.
   - **Restricciones de API:** *Restringir clave* → solo **Google Drive API** → **Guardar**.

> Como la app queda en modo **Prueba**, cuando inicies sesión Google mostrará el aviso *"Google no verificó esta app"*. Es normal porque la app es tuya: da clic en **Continuar**.

## Parte 3 · Conectar la página con Google

1. En GitHub abre `js/config.js` → ícono del lápiz (**Edit**). Llena:
   ```js
   CLIENT_ID: 'el ID de cliente de la Parte 2, paso 5',
   API_KEY:   'la clave de API de la Parte 2, paso 6',
   ```
   Da clic en **Commit changes**. Espera 1–2 minutos y recarga tu página.
2. En tu página: **Iniciar sesión** → elige `armandobollasism@gmail.com` → **Continuar** → marca el permiso de Google Drive → **Continuar**.
3. La app te lleva a **Configuración**:
   1. **Crear carpetas.** Se crean en tu Drive:
      - **Testigos Liverpool**: aquí suben los operadores; cualquiera con el link puede subir fotos.
      - **Testigos Liverpool · Sistema**: privada; guarda los datos del panel, la plantilla y el catálogo.
   2. Copia el **ID del archivo de datos** que aparece y pégalo en `js/config.js` → `DATA_FILE_ID: '...'` → **Commit**. Con esto tu equipo puede ver el panel sin iniciar sesión.
   3. **Plantilla:** sube tu "Plantilla Presentación de Testigos" (.pptx).
   4. **Catálogo:** sube el Catálogo Admira (.xlsx) que exportas de SIGNAM.

## Parte 4 · Primera prueba con OREO (8/12)

1. En SIGNAM → **Campañas** → OREO → **Descargas → Descargar desglose Excel**.
2. En tu página → **Nueva campaña** → sube el desglose. Revisa la lista contra **Ver detalle** de SIGNAM y quita o agrega pantallas → **Crear carpetas y dar de alta**.
3. Comparte con los operadores el link de la carpeta de la campaña (botón **Abrir carpeta** → Compartir → copiar vínculo).
4. Cuando suban fotos, abre la campaña: la app revisa Drive sola al abrirla, o usa **Sincronizar**. Aprueba **la mejor foto de cada pantalla**.
5. Cuando aparezca el aviso de shot, da clic en **Generar PPT**, envíalo y después da clic en **Registrar envío**.

---

## Uso diario (resumen)

| Qué | Dónde |
|---|---|
| Ver avance de todas las campañas del mes | **Panel** |
| Dar de alta una campaña | **Nueva campaña** → subir desglose de SIGNAM |
| Revisar y aprobar fotos | Abrir la campaña (revisa Drive sola cada 5 min) o **Sincronizar** |
| Marcar "Regresar" (ninguna foto sirve) o "No hay" (terminó sin foto) | Botones de cada pantalla |
| Fotos que el operador dejó en la carpeta de la tienda | Recuadro **Fotos fuera de la carpeta de pantalla** → **Mover** |
| Presentación (1er shot, 2º shot, entrega) | **Generar PPT** dentro de la campaña |
| Llevar control de shots enviados | **Registrar envío** en cada shot |
| Tu Excel de seguimiento | **Exportar a Excel** (por campaña o por mes) |
| Qué fotos llegaron, se borraron o se aprobaron | **Registro** |

## Cosas que conviene saber

- **El panel público muestra lo último que se revisó.** La página no revisa Drive por su cuenta: las fotos nuevas aparecen cuando tú abres la campaña o das clic en **Sincronizar**.
- **Tu sesión dura una hora.** Si expira, la app te pide **Iniciar sesión** otra vez.
- **"Cualquiera con el link puede editar"** también permite borrar. Si alguien borra una foto, el **Registro** lo anota y, si era la aprobada, la pantalla vuelve a "Por revisar".
- **Mover fotos:** a veces Drive no deja mover una foto que subió otra persona. En ese caso, ábrela en Drive y arrástrala a su carpeta.
- **Nombres de carpetas:** `2026-12 Diciembre / OREO (08-12 al 28-12) / 072 L PUEBLA ANGELOPOLIS / VIDEO WALL CRIUS · HAUS`. El nombre de la pantalla solo aparece cuando la tienda tiene más de una pantalla del mismo soporte, y sale del "Nombre en plataforma" de SIGNAM.
- **Si cambias la plantilla**, súbela de nuevo en Configuración. Cada base debe seguir diciendo `CAMPAÑA`, `TIENDA NO.` y el nombre de su categoría (Videowall, Megamupi Digital, Banner Digital, Espectacular In-Store, Espectacular Out-Store).


## Navegación de FISGÓN

- **Inicio** (`#/`): tarjetas de módulos. Testigos Liverpool muestra campañas activas, avance general y shots por enviar.
- **Menú ☰** (arriba a la izquierda): Inicio · Testigos Liverpool (Panel, Nueva campaña, Registro, Configuración) · Próximamente.
- Los links viejos (`#/c/…`, `#/panel`) siguen funcionando y llevan al módulo de Liverpool.
