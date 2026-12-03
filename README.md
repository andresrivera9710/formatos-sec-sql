# SIO LAATS — Formatos de Seguridad Operacional (SEC)

Aplicación web corporativa construida sobre **Node.js + Express 5 + EJS + Vanilla JS + Azure SQL (`mssql`)** para la gestión digital, validación estricta en dos capas (Frontend + Backend) y renderizado oficial de **36 formatos SEC** distribuidos en **7 aerolíneas / operadores**:

| Aerolínea / Operador | Formatos Habilitados |
| :--- | :--- |
| **AEROMEXICO** (7) | `amx-cp`, `amx-ciec`, `amx-er`, `amx-eb`, `amx-cec`, `amx-mecd`, `amx-po` |
| **ARAJET** (6) | `ara-cp`, `ara-ciec`, `ara-er`, `ara-eb`, `ara-cec`, `ara-cfr` |
| **DELTA AIR LINES** (9) | `dl-cp`, `dl-cll`, `dl-dal`, `dl-sp`, `dl-sel`, `dl-er`, `dl-cec`, `dl-ciec`, `dl-rx` |
| **AIR CANADA** (7) | `ac-cp`, `ac-er`, `ac-eb`, `ac-cec`, `ac-ass`, `ac-anexoa`, `ac-anexob` |
| **LAN CARGO / LATAM** (3) | `latam-liadc`, `latam-ciec`, `latam-cp` |
| **FEDEX** (1) | `fdx-ccda` |
| **AMERIJET** (3) | `ajt-lisa`, `ajt-cec`, `ajt-ciec` |

---

## Arquitectura, Seguridad y Estándares UI/UX

- **Arquitectura MVC + Service Layer:** `app.js` -> `routes/` -> `middlewares/` -> `controllers/` -> `services/` -> `models/` -> **Azure SQL Server (`mssql`)**.
- **Defensa en Profundidad (Helmet CSP + Anti-IDOR + SQL Parametrizado):**
  - Cero handlers inline (`onclick`, etc.) y cero `<script>` ejecutables inline en las vistas `.ejs`.
  - Consultas parametrizadas estrictamente con `.input()`, cifrado TLS obligatorio (`encrypt: true`) y borrado lógico (`Soft Delete`).
  - Validación de arranque `Boot-Cycle` (`config/validateEnv.js`) y `GET /api/health` sin sesión para monitoreo y Health Checks.
  - Compatibilidad nativa detrás de reverse proxy (`app.set('trust proxy', 1)`, `session.proxy`, origen automático `WEBSITE_HOSTNAME` y apagado controlado `SIGTERM`).
- **Experiencia Visual Corporativa LAATS (Web + Móvil Híbrido):**
  - Paleta institucional (`#0F2744`, `#275B88`, `#D4AF37`, `#F4F7FB`) y tipografía `Montserrat`.
  - **Login Corporativo Paritario y PIN Alfanumérico (`FORMATOS SEC - SQL`)**: Misma identidad corporativa y limpieza visual en escritorio y móvil (`views/login.ejs`, `public/js/login.js`, `controllers/AuthController.js`, `models/LoginModel.js`), habilitado para **PIN alfanumérico** (letras y números hasta 50 caracteres, `inputmode="text"`, sin teclado restringido solo a dígitos, `LTRIM(RTRIM(Password))` parametrizado con `sql.NVarChar(50)`).
  - **Arquitectura RWD Estandarizada (`public/css/styles.css`)**: Clases reutilizables (`.sio-grid-2`, `.sio-grid-auto*`, `.sio-inline-bar`, `.sio-bottom-actions`) con `0 px` de desbordamiento horizontal en `360x800` / `390x844` y tablas al `100%` del contenedor sin scroll horizontal en escritorio (`1366x768`), inputs en móvil sin auto-zoom iOS/Android y `padding-bottom: 120px` sobre el Tab Bar inferior.
  - **Matrices Interactivas Compactas Reutilizables (`public/js/baggage-matrix.js`)**: Visualización completa de las 11 columnas (`#`, `A(1)..J(10)`) en móvil (`table-layout: fixed`) sin cortes horizontales, captura continua automática con teclado móvil (`Enter` / `Sig.` / `Tab` + `enterkeyhint="done"`, manteniendo el foco), selección táctil limpia directa sobre la celda en dorado `#D4AF37` (sin banners superiores), acción **`Retirar / Anular Maleta (✗)`** con validación previa por SweetAlert2, sincronización en IndexedDB y **Soft Delete (`EstaEliminado = 1`)** parametrizado (`POST /api/formatos/matriz/anular-secuencia`) con protección Anti-IDOR.
  - **Inicialización Limpia y Modal Superpuesto de Borrador Local (`IndexedDB`)**: Al abrir cualquier formato nuevo sin `?encabezadoId=`, **todas las matrices inician 100% vacías** (`autoLoadLatest = false` por defecto en `FormatosService.prepararFormato` y verificación obligatoria `/api/formatos/verificar` para Reanudar vs. Crear Nuevo). Si existe un borrador local en IndexedDB, se despliega un **modal superpuesto** (sin banner amarillo incrustado) con **`Continuar donde lo dejé`** (hidratación profunda vía `SioOfflineManager.registerStateAdapter`) o **`Empezar uno de nuevo`**.
  - **Gestión Global de Navegación y BFCache (`public/js/navigation-manager.js`)**: `dismissAllOverlays()` en `pageshow`/`popstate` (protegiendo el modal de decisión de borrador `.sio-draft-swal-container`), cancelación con `AbortController`, cabeceras `Cache-Control: no-store` y `sw.js` (`v18` Network-First con busting `?v=1.0.29` en parciales EJS) para evitar overlays congelados o caché obsoleta al desplegar o retroceder en móvil y escritorio.
  - **Tab Bar Inferior con efecto *Sliding Pill*** unificado en `/operaciones`, `/formatos` y `/formatos/:formatoId` (`views/partials/tab-bar.ejs`, `public/css/tab-bar.css`, `public/js/tab-bar.js`).
  - **Modo Claro y Modo Noche (`[data-theme="dark"]`)** persistente en `localStorage` con inicialización temprana sin parpadeos (`public/js/theme-init.js`).
  - **Diferenciación clara de campos bloqueados / solo lectura** (`.input-locked`, `.er-cell-readonly`, `.form-control[readonly]`) tanto en Modo Claro como en Modo Noche.
  - **Regla de Oro para Documentos Controlados (`FormatosHTML/`):** toda vista preliminar / documento generado (`/formatos/:formatoId/vista-preliminar`) se renderiza siempre sobre fondo blanco puro (`#FFFFFF`) con texto oscuro (`#000000`), sin barra flotante de previsualización.
  - **Flujo Unificado Guardar -> Vista Preliminar Persistida:** al guardar definitivamente en Azure SQL, el sistema genera y muestra automáticamente el documento HTML oficial hidratado con los datos reales recién guardados en base de datos.

---

## Instalación Local (Otra Computadora)

1. **Clonar el repositorio:**
   ```bash
   git clone https://github.com/andresrivera9710/formatos-sec-sql.git
   cd formatos-sec-sql
   ```

2. **Instalar dependencias:**
   ```bash
   npm ci
   ```

3. **Configurar variables de entorno (`.env`):**
   - Copia `.env.example` hacia `.env`:
     ```bash
     cp .env.example .env
     ```
     *(En PowerShell: `Copy-Item .env.example .env`)*
   - Completa las credenciales reales de Azure SQL (`DB_SERVER`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE`) y un `SESSION_SECRET` seguro (mínimo 32 caracteres).
   - Verifica el arranque del entorno antes de iniciar:
     ```bash
     npm run check:env
     ```

4. **Ejecutar verificaciones locales (CI) y levantar servidor:**
   ```bash
   npm test
   npm start
   ```
   El servidor quedará disponible en `http://localhost:3000`.

   > **Regla Obligatoria de Pruebas:** Para cualquier prueba de inicio de sesión, navegación en Chrome o verificación funcional en el sistema:
   > - Utilizar siempre el login/PIN **`9710`** (**`ANDRES RIVERA`**, rol `SUPERVISOR`).
   > - Seleccionar siempre las **tarjetas de operaciones del 1 de enero de 2026 (`2026-01-01`)** en `/operaciones`.

---

## Cliente AEROMEXICO — Estado de Formatos Trabajados (7/7 Completados)

Todos los formatos de **AEROMEXICO** fueron auditados de extremo a extremo (SQL / Stored Procedures -> `FormatosModel` -> `FormatoValidationService` -> `FormatosService` -> `HtmlPreviewService` -> EJS/JS -> Vista Preliminar / PDF oficial -> Repositorio de Firmas GitHub) tomando como guía las plantillas reales exportadas desde Power Automate:

| ID | Nombre Oficial del Formato | Plantilla HTML Controlada (`FormatosHTML/AEROMEXICO/`) | Nomenclatura de Documento Generado (`<Vuelo>_<Matrícula>_<Formato>_<Id\|PRELIMINAR>.html`) | Fecha en Plantilla | Ajustes Clave y Correcciones Aplicadas |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`amx-cp`** | Control de Perimétrica (unificado) | `Control de Perimétrica (unificado).html` | `672_673_NA_Control de Perimétrica (unificado)_<Id\|PRELIMINAR>.html` | `MM/dd/yyyy` | `Nombre` y empresa externa forzados a **MAYÚSCULAS** en tiempo real (`.sio-input-uppercase` + `normalizeCpNombre`) y en Backend, catálogo de `Empresa` (`ODA`, `ODA (Combustible)`, `AEROEXPRESS`, `OIRSA`, `AEROMEXICO`, `LAATS`, **`OTROS`**) con campo condicional obligatorio `"Especifique otra empresa"` en MAYÚSCULAS (conservando `OTROS` + último nombre al agregar consecutivos), guardado automático al dar `Enter`/`Sig.` en `Motivo` con **auto-scroll suave hacia `Persona` (`Nombre`) enfocada**, **edición in-place con icono de lápiz** (Web + Móvil, preservando `DetalleCPId` e IndexedDB), validación numérica estricta en `NoTIA`, Aleros 1/2 (`AlerosCP`), Tractorista/Unidad, `25` filas mínimas, `Observaciones` multilínea y estado `Pendiente` en rojo si falta hora de salida. |
| **`amx-ciec`** | Control de ingreso y egreso cabina aeronave | `Control Ingreso y Egreso Cabina.html` | `672_673_NA_Control de ingreso y egreso cabina aeronave_<Id\|PRELIMINAR>.html` | `MM/dd/yyyy` | Separación de vista en vivo vs persistida para `Equipaje en Puerta` (`TOTAL EQ. 0` cuando está vacío), matriz interactiva completa en móvil (`SioBaggageMatrix` con selección `#D4AF37`, superposición de **`X` roja `#DC2626` sobre el número de secuencia** en matriz e HTML oficial vía `EquipajePuertaHTML`, `Retirar / Anular Maleta (✗)` + IndexedDB), **bloqueo total de scroll (`0px` de desplazamiento) al dar `Enter`/`Sig.`** tanto en personas como en secuencias de Equipaje en Puerta, `NoTIA` numérico, Aleros + Tractorista/Unidad, `32` filas mínimas `.grid-row` y `@media print` sin `height: 100vh`. |
| **`amx-eb`** | Control de Equipajes en Banda de Salida (Rayos X) | `Control de Equipajes en Banda de Salida (rayos x).html` | `678_679_NA_Control de Equipajes en Banda de Salida (Rayos X)_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | Orden 1:1 Power Apps (incluyendo lectura bloqueada sincronizada de `Total Equipajes`), matriz 11 columnas completa en móvil con `SioBaggageMatrix`, **scroll 100% fijo (`0px`) al ingresar secuencias con `Enter`/`Sig.`** (Web + Móvil), superposición de **`X` roja (`#DC2626`) encima del número** en celda e HTML oficial (`MatrizHTML`) preservando el conteo real de activos, Soft Delete parametrizado en Azure SQL (`EstaEliminado = 1` sin `DELETE` físico), contadores nulos en `0` (`stat-box`) y resolución desde `LoginSEC`. |
| **`amx-cec`** | Control de Equipajes en Compartimentos | `Control de Equipajes en Compartimentos.html` | `672_673_NA_Control de Equipajes en Compartimentos_<Id\|PRELIMINAR>.html` | `MM/dd/yyyy` | Reordenamiento 1:1 Power Apps (`Datos Generales -> Personal en Plataforma -> Desembarque -> Embarque -> COMP. Cerrado / Observaciones`), matriz interactiva 11 columnas `SioBaggageMatrix` con **`X` roja `#DC2626` superpuesta sobre el número** en pantalla e HTML oficial + Soft Delete, **scroll 100% fijo (`0px`) al presionar `Enter`/`Sig.`** en secuencias de Embarque y campos de Desembarque/Equipajes Dañados, validación numérica estricta en los 5 campos `TIA`, separación automática de vuelos (`672/673` -> `672` y `673`) y `Observaciones` multilínea. |
| **`amx-po`** | Puestos por Operación | `Puestos por Operación.html` | `672_673_NA_Puestos por Operación_<Id\|PRELIMINAR>.html` | `yyyy-MM-dd` | Alias SQL `PosicionesPOId AS PosicionId` / `Posiciones AS Posicion` en `FormatosModel`, preselección de Supervisor (`LoginId`), validación obligatoria de **Firma Digital del Supervisor**, `@page A4 landscape`, `table-layout: fixed` y firma persistente/bloqueada en GitHub. |
| **`amx-er`** | Control de Equipaje en Revisión AVSEC/SGDAIA Banda de Salida (rayos x) | `Control de Equipaje en Revisión AVSECSGDAIA Banda de Salida (rayos x) AMX.html` | `671_NA_Control de Equipaje en Revisión AVSEC_SGDAIA Banda de Salida (rayos x)_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | Auditoría **1:1 contra `ControlEquipajeAVSECAMX`** (orden exacto de 19 controles, `Fecha` y `NoVuelo` `.input-locked`, flujo `/api/formatos/verificar` para Reanudar vs. Crear Nuevo e inicio 100% vacío sin precargas SQL); **bloqueo total de scroll (`0px`) al presionar `Enter`/`Sig.`** en captura de pasajeros y matriz; **tarjetas apiladas de 2 columnas con `data-label`** en móvil (`360x800` / `390x844`, `0px` overflow) y tabla de 10 columnas al `100%` sin scroll horizontal en escritorio (`1366x768`); cero estilos inline (Helmet CSP); orden determinístico `DetalleControlERId ASC`; hidratación completa en IndexedDB (`format:er`), `@page A4 landscape`, `Observaciones` multilínea y firma bloqueada en GitHub (`firmaBase64`). |
| **`amx-mecd`** | Equipajes en mal estado y carga dañada | `Equipaje en mal estado.html` | `671_NA_Equipajes en mal estado y carga dañada_<Id\|PRELIMINAR>.html` | `yyyy-MM-dd` | Auditoría **1:1 contra `EquipajeMalEstadoAMX`** (26 controles: `Fecha` y `NoVuelo` `.input-locked` -> *1. Equipaje en Revisión* -> *2. Maleta CON Firma* -> *3. Maleta SIN Firma* -> *Responsables y Firmas* reuniendo cada selector sobre su lienzo: `FIRMA CCO` filtrado vía `dbo.EmpleadosView` `DepartamentoInterno = 'CCO'` -> `AGENTE DE SECURITY, LAATS` -> `SUPERVISOR SECURITY LAATS`); en móvil **Matriz 1** en tabla compacta `table-layout: fixed` (`100%` visible sin recortes) y **Matrices 2 y 3** en tarjetas estructuradas de 2 columnas con `data-label`; en escritorio las 3 tablas al `100%` sin scroll horizontal; cero estilos inline (Helmet CSP); orden ascendente por ID SQL en las 3 colecciones; hidratación completa en IndexedDB (`format:mecd`), fecha ISO `yyyy-MM-dd`, fondo `#ffffff` y captura/bloqueo independiente de las **3 firmas** (`firmaCCO`, `firmaAgente`, `firmaSupervisor`) en GitHub. |

### Estándar de Referencia AEROMEXICO (Guía de Réplica para Otros Clientes)

Todas las correcciones aplicadas y auditadas sobre los 7 formatos de **AEROMEXICO** constituyen el **estándar base obligatorio** para replicar en **ARAJET, DELTA AIR LINES, AIR CANADA, LAN CARGO / LATAM, FEDEX, AMERIJET y futuros clientes**:

1. **Inicialización 100% Limpia de Matrices y Tablas (Cero Datos Precargados / Mock):**
   - `FormatosService.prepararFormato` mantiene `autoLoadLatest = false` por defecto en todas las familias de formatos: abrir un formato nuevo sin `?encabezadoId=` entrega siempre matrices/tablas **100% vacías** (`"No hay registros agregados aún"`), sin precargar registros históricos de Azure SQL ni datos de prueba hardcodeados.
   - `public/js/app.js` ejecuta `/api/formatos/verificar` para **todos** los formatos sin excepciones (incluidos `*-er`), presentando el modal **Reanudar vs. Crear Nuevo** idéntico a `scrFormatos.pa.yaml` en Power Apps.
   - Toda consulta de detalles desde Azure SQL debe aplicar orden ascendente determinístico por llave primaria (`*Id ASC`) para preservar exactamente el orden de inserción de Power Apps.
2. **Recuperación de Borrador Local (`IndexedDB`) mediante Modal Superpuesto (`Full State Hydration`):**
   - Sin banner amarillo incrustado en el DOM ni botón redundante de vista previa offline en cabecera.
   - Al entrar a cualquier formato con borrador local pendiente en `sio_laats_offline_db`, `public/js/offline-manager.js` despliega un modal superpuesto (`SweetAlert2`, compatible con Modo Claro y Modo Noche) con únicamente dos acciones: **`Continuar donde lo dejé`** (restauración completa en sitio sin recarga) y **`Empezar uno de nuevo`** (limpieza de IndexedDB y reinicio limpio del formulario).
   - Cada controlador de formato (`formato-*.js`) y `baggage-matrix.js` debe registrar su adaptador mediante `SioOfflineManager.registerStateAdapter(...)` e invocar `SioOfflineManager.notifyStateChange()` al agregar, editar o retirar registros para garantizar hidratación al 100% de inputs, selects, checkboxes/radios, firmas, matrices de secuencias y tablas dinámicas sin sobrescribir campos `.input-locked`.
3. **Patrón Responsivo Obligatorio de Matrices (`0px` de Overflow en `360x800`, `390x844` y `1366x768`):**
   - **Matrices de Secuencias 11 columnas (`#`, `A..J` — `eb`, `cec`, `ciec`):** usar `SioBaggageMatrix` (`public/js/baggage-matrix.js`) con `table-layout: fixed`, entrada continua por teclado móvil, selección en dorado `#D4AF37`, acción **`Retirar / Anular Maleta (✗)`** y Soft Delete parametrizado.
   - **Matrices Compactas (2 a 4 columnas — ej. *1. Equipaje en Revisión* de `amx-mecd`):** mantener vista tabular en móvil con `table-layout: fixed; width: 100%; min-width: 0` y anchos porcentuales equilibrados para que encabezados y celdas quepan completos incluso a `360px`.
   - **Matrices Multi-Atributo (5+ columnas — ej. *PASAJEROS* de `amx-er`, *Maleta CON/SIN Firma* de `amx-mecd`):** transformar cada `<tr>` en móvil (`@media (max-width: 768px)`) en una **tarjeta apilada estructurada de 2 columnas** (`display: grid; grid-template-columns: repeat(2, minmax(0, 1fr))`) con cabecera (`Pasajero/Registro #N` + botón `Retirar`) y etiquetas `td[data-label]::before` legibles en Modo Claro y Modo Noche.
   - **Escritorio (`> 768px`, probado a `1366x768`):** tablas con `table-layout: fixed; width: 100%; min-width: 0`, anchos porcentuales simétricos y encabezados multilínea (`white-space: normal`) para desplegar todas las columnas simultáneamente sin scroll horizontal (`scrollWidth <= clientWidth`).
   - **Despeje del Tab Bar inferior:** conservar `padding-bottom: 120px` en `.content-body` en móvil para que ningún botón o tarjeta quede cubierto.
4. **Fidelidad 1:1 contra Power Apps (`FORMAT SEC - SQL/Src/`) y Cumplimiento Estricto de Seguridad:**
   - Auditar sección por sección, campo por campo y orden de colecciones frente al `.pa.yaml` del cliente (ej. selectores de responsables junto a su lienzo de firma en `amx-mecd`, orden de 19 controles en `amx-er`).
   - **Fechas y vuelo del itinerario siempre bloqueados** (`.input-locked`, `readonly`, `disabled`) en Frontend y forzados desde sesión en Backend.
   - **Helmet CSP estricto:** cero `<script>` ejecutables inline, cero handlers `on*=` y cero atributos `style="..."` inline en vistas `.ejs` o plantillas JS.
   - **Vista Preliminar limpia:** fondo blanco `#FFFFFF`, texto negro `#000000`, sin barra flotante, apertura síncrona de pestaña previa al `fetch` y verificación automatizada en `scripts/ci-check.js` (`npm test`).

### Trazabilidad de Correcciones Recientes en AEROMEXICO y Checklist de Réplica por Cliente

Esta sección documenta las correcciones puntuales implementadas y verificadas en **AEROMEXICO** (commits `d566971` y `5b08bdb`) para replicarlas de forma idéntica en cualquier otro cliente que comparta las mismas familias de formatos (`*-cp`, `*-ciec`, `*-eb`, `*-cec`, `*-mecd`, `*-er`, `*-rx`, etc.):

1. **`X` Roja (`#DC2626`) Superpuesta Encima del Número al Retirar / Anular Maleta (`amx-ciec`, `amx-eb`, `amx-cec`):**
   - **Problema corregido:** Al retirar o anular una maleta, el número original quedaba oculto o era reemplazado únicamente por `"X"`, y existía una condición de carrera donde `reindex()` clonaba el objeto en `items` antes de confirmar `await persistSoftDeleteIfSaved(...)` en `withdrawSelected()`.
   - **Capa UI / CSS (`public/css/styles.css`):**
     - Cada celda ocupada de matriz usa `.sio-mx-cell-inner` (`position: relative; display: flex; align-items: center; justify-content: center; min-height: 32px`), `.sio-mx-seq-val` (`z-index: 1`) y `.sio-mx-x-overlay` (`z-index: 2`, `pointer-events: none`).
     - `.sio-mx-x-overlay` dibuja la `X` de forma geométrica mediante `::before` y `::after` (`rotate(45deg)` / `rotate(-45deg)`, color `#DC2626` en Modo Claro y `#EF4444` en `[data-theme="dark"]`, con `font-size: 0` para no depender de glifos de fuente y mantener siempre legible el número debajo).
   - **Controlador de Matriz y Soft Delete (`public/js/baggage-matrix.js`, `models/FormatosModel.js`, `controllers/FormatosController.js`):**
     - `render()` mantiene `Secuencia > 0` visible dentro de `.sio-mx-seq-val` junto a `data-secuencia`, `data-valor`, `data-anulado="true|false"` y `data-motivo`.
     - `parseRawItem()` soporta tanto objetos (`Valor === 'X'`, `EstaEliminado`, `anulado`) como cadenas heredadas `X:<secuencia>`.
     - `reindex()` muta los objetos existentes en sitio (`items.forEach(...)`) y `withdrawSelected()` re-resuelve `items[targetIdx]` después de `await persistSoftDeleteIfSaved(target)` y dispara `notifyChange(true)`.
     - En Backend (`FormatosModel.js`), los registros anulados en matrices `eb` y `cec` se persisten o marcan con **Soft Delete (`EstaEliminado = 1`)** sin ejecutar `DELETE` físico, excluyéndose del conteo de activos (`getActiveCount()`).
   - **Borrador Offline (`public/js/offline-manager.js`):**
     - Preserva `data-anulado`, `anulado` y `motivoRetiro` en `structuredClone` dentro de `sio_laats_offline_db` y renderiza el mismo tache rojo `✗` superpuesto en la Vista Preliminar offline de `*-ciec`, `*-eb` y `*-cec`.
   - **Documento HTML Oficial (`services/HtmlPreviewService.js`, `services/FormatoValidationService.js`, `services/SharePointSyncQueueService.js`):**
     - `FormatoValidationService.js` conserva `Secuencia` numérica junto a `Valor: 'X'` y `Motivo`/`motivoRetiro`.
     - `HtmlPreviewService.js` genera un contenedor relativo con la secuencia en `#000000` (`z-index: 1`) y `<span ...>✗</span>` en `#DC2626` (`z-index: 2`) dentro de `EquipajePuertaHTML` (`*-ciec`), `MatrizHTML` (`*-eb`) y las celdas de embarque (`*-cec`), cubriendo tanto **Vista Preliminar** como el **HTML subido a SharePoint**.
   - **Cómo replicar en otro cliente:** Verificar que el parcial `views/partials/formato_*.ejs` y su controlador JS usen `window.SioBaggageMatrix.create({ family, idField, ... })` (como ya ocurre en `formato-eb.js`, `formato-cec.js` y `formato-ciec.js`) y que `HtmlPreviewService.js` + `FormatoValidationService.js` utilicen el sufijo de familia (`-ciec`, `-eb`, `-cec`).

2. **Reglas de Negocio, Auto-Scroll, Edición con Lápiz y Opción `OTROS` en Control de Perimétrica (`amx-cp` y `dl-cp`):**
   - **`Nombre` y Empresa Externa (`OTROS`) siempre en MAYÚSCULAS:**
     - UI: `views/partials/formato_cp.ejs` aplica `.sio-input-uppercase` (`text-transform: uppercase`) y `autocapitalize="characters"` para `amx-cp` y `dl-cp`; `public/js/formato-cp.js` normaliza en tiempo real (`input`) y al guardar mediante `normalizeCpNombre`.
     - Backend: `services/FormatoValidationService.js` y `services/FormatosService.js` normalizan `Nombre` y la empresa personalizada de `OTROS` a MAYÚSCULAS y rechazan con HTTP `400` el valor literal genérico `"OTROS"`.
   - **Catálogo de `Empresa` + Campo Condicional `OTROS`:**
     - **AEROMEXICO (`amx-cp`):** `['ODA', 'ODA (Combustible)', 'AEROEXPRESS', 'OIRSA', 'AEROMEXICO', 'LAATS', 'OTROS']` (`FormatosService.EMPRESAS_CP_AMX`).
     - **DELTA (`dl-cp` y `dl-ciec`):** `['LAATS', 'DELTA', 'SAG', 'ODA', 'GODARD', 'OIRSA', 'DGAC (Operaciones)', 'OTROS']` (`FormatosService.EMPRESAS_CP_DELTA`).
     - Al elegir `OTROS`, se despliega debajo el campo obligatorio `#cpRegEmpresaOtra` en MAYÚSCULAS (ocultándose y limpiándose con cualquier otra empresa); en la matriz, IndexedDB, Azure SQL, Vista Preliminar HTML y SharePoint se guarda el **nombre real escrito por el usuario**.
   - **Guardado Automático con `Enter` / `Sig.` en `Motivo` + Auto-Scroll Suave hacia `Persona` + Reseteo Selectivo:**
     - `public/js/formato-cp.js` ejecuta `agregarRegistroCP()`, conserva la última `Empresa` seleccionada (incluyendo `OTROS` + el nombre externo para registros consecutivos) y realiza un **scroll suave (`scrollIntoView({ behavior: 'smooth', block: 'center' })`) enfocando `#cpRegNombre`** en Web y Móvil.
   - **Edición In-Place con Icono de Lápiz (Web + Móvil, 100% CSP-safe):**
     - Cada tarjeta de persona registrada incluye el botón táctil `.btn-cp-edit` (icono lápiz, sin `onclick` inline). Al tocarlo carga la fila en el formulario superior en modo edición (*"Guardar Cambios"* + *"Cancelar Edición"*), detectando automáticamente empresas externas para preseleccionar `OTROS` + precargar su texto, actualiza el registro en su posición exacta preservando `DetalleCPId` (cero duplicados, cero `DELETE` físico) y sincroniza IndexedDB.

3. **Bloqueo Total de Scroll (`0px` en `Enter`/`Sig.`), Validación Numérica TIA, Catálogos `SioSearchableSelect` y Caché:**
   - **Scroll inmóvil (`0px` de desplazamiento) al agregar con `Enter` / `Sig.`:** `public/js/formato-validator.js` expone `Validator.preserveScroll(fn, lockedPos)`, `Validator.lockScrollPosition(sx, sy)` (restauración instantánea multi-frame con cancelación automática ante gesto del usuario), `Validator.focusWithoutScroll(el)` (`focus({ preventScroll: true })`) y `bindGlobalEnterScrollGuard()` para frenar submits implícitos y saltos de foco en todos los formatos (`baggage-matrix.js`, `formato-ciec.js`, `formato-er.js`, `formato-eb.js`, `formato-cec.js`, `formato-mecd.js`, `formato-rx.js`, `formato-cll.js`, `formato-sp.js`, `formato-dal.js`, `formato-sel.js` y `formato-anexoa.js`).
   - **Solo dígitos en `No. TIA` / IDs / Colillas / Unidades:** Delegación global `[data-numeric-only="true"]` en `public/js/formato-validator.js` (`keydown`, `beforeinput`, `input`, `paste`) y validación servidor `/^\d+$/` en `services/FormatoValidationService.js`.
   - **Selectores buscables y empleados CCO (`dbo.EmpleadosView`):** `public/js/searchable-select.js` + `public/css/searchable-select.css` (`SioSearchableSelect`, compatible con `resolveVisibleTrigger` en errores de validación) y consultas `FormatosModel.obtenerEmpleadosActivos()` / `obtenerEmpleadosCCO()` filtrando `EstaBaja IN ('FALSE', '0')` y `EstaEliminado = 0` (`DepartamentoInterno = 'CCO'` para firma CCO).
   - **Busting de caché en despliegues y limpieza Git:** Cada cambio en `public/js/` o `public/css/` incrementa `?v=` en `views/partials/head.ejs`, `views/partials/footer.ejs` y `views/formato_detalle.ejs` (actualmente `?v=1.0.29`), actualiza `public/sw.js` (`sio-laats-static-v18` / `sio-laats-pages-v18`), excluye `.agents/` y `skills-lock.json` en `.gitignore` + `scripts/ci-check.js` y se valida con `npm test`.

### Repositorio Permanente de Firmas Digitales (GitHub + Bloqueo Inmutable)
Dado que las tablas históricas de los formatos en Azure SQL (`EncabezadoPO`, `EncabezadoControlER`, `EncabezadoEquipMECD`, etc.) no almacenan binarios de firmas digitales, se implementó `services/SignatureRepositoryService.js` y `public/js/signature-pad.js` cubriendo las **10 familias con firma del sistema** (`po`, `er`, `mecd`, `cll`, `dal`, `sel`, `ass`, `anexob`, `liadc`, `lisa`):
- **Persistencia atómica en GitHub**: al guardar por primera vez cada firma, se sube como PNG binario + `manifest.json` a `firmas/<familia>/<encabezadoId>/<firmaKey>.png` en `andresrivera9710/formatos-sec-sql` (`main`, con commit `[skip ci]`), usando `.firmas-cache/` local (excluida en `.gitignore`).
- **Bloqueo permanente**: al consultar, reanudar o generar Vista Preliminar/PDF, el sistema recupera la firma desde GitHub/caché (con respaldo de registros legados SQL), reemplaza el lienzo `<canvas>` por la vista bloqueada con enlace a GitHub y rechaza en Backend cualquier intento de sobrescritura o borrado, permitiendo completar en sesiones posteriores únicamente las firmas opcionales que aún permanezcan vacías.

### Cliente DELTA AIR LINES — Estado de Formatos Trabajados (9/9 Completados con Paridad AEROMEXICO)

Todos los formatos de **DELTA AIR LINES (`dl-*`)** fueron auditados 1:1 contra Power Apps (`FORMAT SEC - SQL/Src/scrDELTA.pa.yaml`), los documentos controlados oficiales (`FormatosHTML/DELTA/*.txt`), el estándar visual/UX pulido en AEROMEXICO (cero estilos inline Helmet CSP, `0px` overflow en `390x844` y `1366x768`, Modo Claro/Noche, bloqueo de scroll `Enter`/`Sig.`, IndexedDB offline y sincronización SharePoint en carpeta `DELTA`), respetando cada variación propia de DELTA:

| ID | Nombre Oficial del Formato | Plantilla HTML Controlada (`FormatosHTML/DELTA/`) | Nomenclatura de Documento Generado (`<Vuelo>_<Matrícula>_<Formato>_<Id\|PRELIMINAR>.html`) | Fecha en Plantilla | Ajustes Clave, Paridad AMX y Variaciones DELTA Aplicadas |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`dl-cp`** | Control de Perimétrica (unificado) | `Control de Perimétrica (unificado) DL.txt` | `1830_1831_N695DL_Control de Perimétrica (unificado)_<Id\|PRELIMINAR>.html` | `MM/dd/yyyy` | **Paridad completa con `amx-cp`**: `Nombre` y empresa externa en **MAYÚSCULAS** (Frontend + Backend), catálogo DELTA de 8 opciones (`LAATS`, `DELTA`, `SAG`, `ODA`, `GODARD`, `OIRSA`, `DGAC (Operaciones)`, **`OTROS`**) con campo condicional obligatorio en MAYÚSCULAS, auto-scroll suave a `Persona` al dar `Enter`/`Sig.` en `Motivo` conservando `Empresa`, **edición in-place con icono de lápiz**, `Aleros` multilínea (`<textarea>`), `Observaciones` con `white-space: pre-wrap`, `25` filas mínimas y logo `delta.png`. |
| **`dl-ciec`** | Control de ingreso y egreso cabina aeronave | `Control Ingreso y Egreso Cabina DL.txt` | `1830_1831_N695DL_Control de ingreso y egreso cabina aeronave_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | Catálogo `EMPRESAS_CP_DELTA` (8 opciones con `OTROS` en MAYÚSCULAS y clase `.sio-field-hidden` sin `style.display`), **scroll fijo (`0px`) en `Enter`/`Sig.`** en personas y `Equipaje en Puerta` (`_secuenciasTexto` separado por comas en HTML), `No. Maquinaria` numérico, `Aleros` multilínea (`<textarea>`), `Observaciones` con `white-space: pre-wrap`, `32` filas mínimas `.grid-row` y bloqueo `.input-locked`. |
| **`dl-er`** | Control de Equipaje en Revisión AVSEC/SGDAIA Banda de Salida (rayos x) | `Control de Equipaje en Revisión AVSEC SGDAIA Banda de Salida (rayos x) DL.txt` | `1830_1831_N695DL_Control de Equipaje en Revisión AVSEC_SGDAIA Banda de Salida (rayos x)_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | **Variación DELTA (8 columnas sin `Secuencia`)**: ocultación de `Secuencia` en UI y HTML, `Colilla` con validación numérica estricta (`data-numeric-only="true"`), `Destino` prellenado y bloqueado (`.input-locked`) desde itinerario, `N/A` en `DESTINO` en filas vacías (`1..15`), tarjetas móviles 2-col, **scroll fijo (`0px`) en `Enter`/`Sig.`**, `Observaciones` con `white-space: pre-wrap` y firma bloqueada en GitHub (`firmaBase64`). |
| **`dl-cec`** | Control de Equipajes en Compartimentos | `Control de Equipajes en Compartimentos DL.txt` | `1830_1831_N695DL_Control de Equipajes en Compartimentos_<Id\|PRELIMINAR>.html` | `MM/dd/yyyy` | **Variación DELTA (Sin matriz de secuencias)**: tabla `TablaEmbarqueHTML` de 8 filas (`EQUIPAJE MOSTRADOR`, `EQUIPAJE POR PUERTA`, `CARGA:`, `TOTAL EQ.`, `TOTAL CARGA`) en `dbo.EmbarqueDelta` y `TablaDesembarqueHTML` de 6 filas (`EQUIPAJES`, `CARRUAJES`, `CARGA`) con **contadores en vivo** (`#cecDeltaDesEqTotal`, `#cecDeltaDesCargaTotal`, `#cecDeltaEmbCargaTotal`), `Operadores en Rampa` multilínea (`<textarea>`), `No. Unidad` de combustible y cocinas numéricos, **scroll fijo (`0px`) en `Enter`/`Sig.`**, `Observaciones` con `white-space: pre-wrap` y sin sección `EQUIPAJES DAÑADOS LLEGANDO`. |
| **`dl-rx`** | Control de Equipajes en Rayos X | `Control de Equipaje en Rayos X DELTA.txt` | `1830_1831_N695DL_Control de Equipaje en Rayos X DELTA_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | **Orden 1:1 `scrDELTA.pa.yaml`** (`Apertura -> Inicio RX -> Personal SAG / Personal LAATS -> Cierre RX -> Observaciones`), cero estilos inline (Helmet CSP), `SioSearchableSelect` en Supervisor y Agente LAATS, `ID / TIA` numéricos (`data-numeric-only="true"`), tarjetas móviles 2-col (`data-label`), **scroll fijo (`0px`) en `Enter`/`Sig.`** en SAG/LAATS + sincronización IndexedDB (`notifyStateChange`), `Observacion` desde `dbo.ObservacionDRayosX` y nombre oficial SharePoint `Control de Equipaje en Rayos X DELTA`. |
| **`dl-cll`** | Cargo Loading Log | `Cargo Loading Log.txt` | `1830_1831_N695DL_Cargo Loading Log_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | **Orden 1:1 Power Apps** (cada responsable junto a su firma), cero estilos inline (Helmet CSP), corrección de persistencia `AgenteDelta, TiaLD` en `dbo.EncabezadoCLL.AgenteDelta` para no perder `TIA # (DL Agent)` al reanudar, `TIA #` numéricos, tarjetas móviles 2-col (`dl-stacked-table`), **scroll fijo (`0px`) con cadena `Enter`/`Sig.` (`Guia -> Contents -> Pieces -> BIN`)** + IndexedDB, `21` filas HTML sin `onerror` y bloqueo en GitHub de `firmaSecurity` + `firmaLD`. |
| **`dl-sp`** | Selected Passenger | `Selected Passenger.txt` | `1830_1831_N695DL_Selected Passenger_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | Cero estilos inline (Helmet CSP), `Supervisor` filtrado con `SioSearchableSelect`, tarjetas móviles 2-col (`dl-stacked-table`), **scroll fijo (`0px`) con cadena `Enter`/`Sig.` (`Last Name -> First Name -> Seat -> BCN -> Screener`)** + IndexedDB, contadores en vivo `R Random`, `S Selected`, `I Interview` y `TOTAL`, formato Carta horizontal (`15` filas) y bloqueo en GitHub de `firmaScreener`. |
| **`dl-dal`** | Daily Activity Log | `Daily Activity Log.txt` | `1830_1831_N695DL_Daily Activity Log_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | Cero estilos inline (Helmet CSP), `Route` bloqueado `.input-locked` cuando el itinerario provee destino, `Guard Supervisor` con `SioSearchableSelect`, `inputmode="numeric"` en todos los contadores, avance con `Enter` sin salto de scroll, corrección de token de firma condicional en `HtmlPreviewService.js` (sin fugas `src="BLANK_IMG"` cuando la firma está vacía), `white-space: pre-wrap` y bloqueo en GitHub de `firmaGuardSup` + `firmaDLAgent`. |
| **`dl-sel`** | Sequence of Events Log | `Sequence of Events Log.txt` | `1830_1831_N695DL_Sequence of Events Log_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | Cero estilos inline (Helmet CSP), bloqueo `.input-locked` de `Date`, `Flight #`, `Aircraft Arrived` y `Guard`, `Supervisor` con `SioSearchableSelect`, botón rápido `Ahora` también en evento `6. Passengers Arrived at Boarding Gate`, avance con `Enter` sin salto de scroll, `Comments` con `white-space: pre-wrap` sin fuga `SEL_META` ni `src="BLANK_IMG"` y bloqueo en GitHub de `firmaSupervisor`. |

- **Validación HTML + SharePoint para DELTA:** `SharePointService.js` enruta automáticamente los 9 formatos `dl-*` hacia la carpeta `Documentos Compartidos/DELTA/{AÑO}/{MES}/{DD-MM-YYYY}/{VUELO}/{ARCHIVO}.html`, respetando `delta.png` embebido en base64, sobrescritura en reanudación (`conflictBehavior: 'replace'`) y diferimiento automático `PENDIENTE_MATRICULA` cuando el vuelo aún no tiene matrícula asignada.

### Cliente ARAJET — Estado de Formatos Trabajados (6/6 Completados con Paridad AEROMEXICO)

Todos los formatos de **ARAJET (`ara-*`)** fueron auditados 1:1 contra Power Apps (`FORMAT SEC - SQL/Src/scrARAJET.pa.yaml`), sus 6 plantillas HTML controladas (`FormatosHTML/ARAJET/`), el estándar UI/UX pulido en AEROMEXICO (cero estilos inline Helmet CSP, `0px` overflow en `390x844` y `1366x768`, Modo Claro/Noche, scroll-lock en `Enter`/`Sig.`, IndexedDB offline y sincronización SharePoint en carpeta `ARAJET`):

| ID | Nombre Oficial del Formato | Plantilla HTML Controlada (`FormatosHTML/ARAJET/`) | Nomenclatura de Documento Generado (`<Vuelo>_<Matrícula>_<Formato>_<Id\|PRELIMINAR>.html`) | Fecha en Plantilla | Ajustes Clave, Paridad AMX y Variaciones ARAJET Aplicadas |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **`ara-cp`** | Control de Perimétrica (unificado) | `Control Perimetrica.txt` | `DM101_HI1078_Control de Perimétrica (unificado)_<Id\|PRELIMINAR>.html` | `MM/dd/yyyy` | **Paridad completa con `amx-cp`**: catálogo oficial ARAJET de 6 opciones (`LAATS`, `GODARD(Cocinas)`, `ODA (Combustible)`, `OIRSA`, `DGAC (Operaciones)`, **`OTROS`**) en `FormatosService.EMPRESAS_CP_ARAJET`, `Nombre` y empresa externa en **MAYÚSCULAS** (Frontend + Backend, rechazando literal `"OTROS"`), auto-scroll suave a `Persona` al dar `Enter`/`Sig.` en `Motivo` conservando `Empresa`, **edición in-place con icono de lápiz**, fondo `#ffffff`, `alt="Logo Arajet"` y `Observaciones` con `white-space: pre-wrap`. |
| **`ara-ciec`** | Control de ingreso y egreso cabina aeronave | `Control Ingreso y Egreso Cabina.txt` | `DM101_HI1078_Control de ingreso y egreso cabina aeronave_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | Catálogo `EMPRESAS_CP_ARAJET` (6 opciones con `OTROS` en MAYÚSCULAS + rechazo backend de `"OTROS"` literal), matriz interactiva `SioBaggageMatrix` con `X` roja sobre secuencias anuladas, **scroll fijo (`0px`) en `Enter`/`Sig.`**, fondo `#ffffff`, `Observaciones` con `white-space: pre-wrap` y `@media print` sin `height: 100vh`. |
| **`ara-er`** | Control de Equipaje en Revisión AVSEC/SGDAIA Banda de Salida (rayos x) | `Control de Equipaje en Revisión AVSECSGDAIA Banda de Salida (rayos x).txt.txt` | `DM101_HI1078_Control de Equipaje en Revisión AVSEC_SGDAIA Banda de Salida (rayos x)_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | **Corrección crítica en plantilla HTML**: encabezado de columna 9 corregido de `DL` a **`AGENTE DE SEGURIDAD ARAJET DURANTE LA INSPECCIÓN`**, `Observaciones` con `white-space: pre-wrap`, `Agente de Seguridad` editable por fila (según `scrARAJET.pa.yaml`) con etiqueta de validación dinámica ARAJET, tarjetas móviles 2-col, **scroll fijo (`0px`)** y firma bloqueada en GitHub (`firmaBase64`). |
| **`ara-eb`** | Control de Equipajes en Banda de Salida (Rayos X) | `Control de Equipajes en Banda de Salida (rayos x).txt` | `DM101_HI1078_Control de Equipajes en Banda de Salida (Rayos X)_<Id\|PRELIMINAR>.html` | `dd/MM/yyyy` | **Corrección crítica de hidratación en edición (`formato_eb.ejs`)**: lectura correcta de `CorreosCantidad`, `ComatCantidad`, `EqTransitoCantidad` y `Observaciones` desde `ConsultarComplementosControlEB`; matriz interactiva 11 columnas `SioBaggageMatrix` con `X` roja + Soft Delete + scroll fijo (`0px`); plantilla HTML corregida con fondo `#ffffff`, `alt="Logo Arajet"` (antes `Logo Aeromexico`), `white-space: pre-wrap` y sin `overflow: hidden` para >15 filas. |
| **`ara-cec`** | Control de Equipajes en Compartimentos | `Control de Equipajes en Compartimentos.txt` | `DM101_HI1078_Control de Equipajes en Compartimentos_<Id\|PRELIMINAR>.html` | `MM/dd/yyyy` | Matriz interactiva 11 columnas `SioBaggageMatrix` con `X` roja + Soft Delete + **scroll fijo (`0px`) en `Enter`/`Sig.`**, validación numérica estricta en Backend para los 5 campos `TIA` (igual que `amx-cec`), fondo `#ffffff`, `alt="Logo Arajet"` y `Observaciones` con `white-space: pre-wrap`. |
| **`ara-cfr`** | Control de Flejes en Rayos X *(Exclusivo ARAJET)* | `Control de Flejes Rayos X.txt` | `DM101_HI1078_Control de Flejes en Rayos X_<Id\|PRELIMINAR>.html` | `DIA / MES / AÑO` | **Reescritura 1:1 `scrARAJET.pa.yaml` + correcciones críticas**: cero estilos inline (Helmet CSP), metadatos de itinerario `.input-locked` (`Fecha`, `Vuelo`, `Destino`, `Matrícula`, `Agente AVSEC`) + fecha forzada en Backend, `Hora de Cierre` al pie después de la cuadrícula (`Y=2964`), `SioSearchableSelect` en Supervisor/Carreta/Unidad/Operador, `Fleje 1/2` numéricos, tarjetas móviles 2-col (`dl-stacked-table`), scroll fijo en `Enter`/`Sig.`, corrección del validador frontend (`validateFluidGridFormat`), hidratación completa persistida en `HtmlPreviewService` (sin IDs crudos en SharePoint/vista directa) y typo corregido en plantilla (`ENVIADA A PLATAFORMA`, fondo `#ffffff`, `alt="Logo Arajet"`). |

- **Validación HTML + SharePoint para ARAJET:** `SharePointService.js` enruta automáticamente los 6 formatos `ara-*` hacia `Documentos Compartidos/ARAJET/{AÑO}/{MES}/{DD-MM-YYYY}/{VUELO}/{ARCHIVO}.html`, embebiendo `arajet.png` en base64, sobrescribiendo al actualizar (`conflictBehavior: 'replace'`) y difiriendo automáticamente en `PENDIENTE_MATRICULA` cuando falta matrícula.

### Cliente AIR CANADA — Formatos Compartidos con Paridad AEROMEXICO (4/4 Completados)

Los 4 formatos compartidos de **AIR CANADA (`ac-cp`, `ac-er`, `ac-eb`, `ac-cec`)** fueron alineados 1:1 con la estructura oficial y todas las validaciones/UX de **AEROMEXICO**, sustituyendo únicamente el logotipo corporativo por `air-canada.png` (`varLogoAirCanada`) y respetando el enrutamiento en SharePoint (`Documentos Compartidos/AIR CANADA/{AÑO}/{MES}/{DD-MM-YYYY}/{VUELO}/{ARCHIVO}.html`):

| ID | Nombre Oficial del Formato | Plantilla HTML Controlada (`FormatosHTML/AIR CANADA/`) | Fecha en Plantilla | Paridad 1:1 AEROMEXICO Aplicada |
| :--- | :--- | :--- | :---: | :--- |
| **`ac-cp`** | Control de Perimétrica (unificado) | `Control de Perimétrica (unificado) AC.txt` | `MM/dd/yyyy` | Estructura HTML 1:1 AMX con fondo `#ffffff` y logo `air-canada.png`; `Nombre` y empresa externa (`OTROS`) forzados a **MAYÚSCULAS** en Frontend + Backend (rechazando literal `"OTROS"` con HTTP `400`); catálogo `EMPRESAS_CP_AIRCANADA` (`LAATS`, `AIR CANADA`, `GODARD(Cocinas)`, `ODA (Combustible)`, `OIRSA`, `DGAC (Operaciones)`, `OTROS`); guardado con `Enter`/`Sig.` + auto-scroll suave a `Persona`, edición in-place con lápiz, `25` filas mínimas, `Observaciones` multilínea (`white-space: pre-line`) y estado `Pendiente` en rojo. |
| **`ac-er`** | Control de Equipaje en Revisión AVSEC/SGDAIA Banda de Salida (rayos x) | `Control de Equipaje en Revisión AVSEC SGDAIA Banda de Salida (rayos x) AC.txt` | `dd/MM/yyyy` | Estructura HTML 1:1 AMX (`@page A4 landscape`, fondo `#ffffff`, `table-layout: fixed`, columna 9 `AGENTE DE SEGURIDAD AC DURANTE LA INSPECCIÓN`, logo `air-canada.png`, `Observaciones` multilínea sin `height: 100vh`); `Agente de seguridad AC` bloqueado (`.input-locked`) e impuesto desde sesión autenticada en Frontend y Backend (1:1 `ControlEquipajeAVSECAC`); tarjetas móviles 2-col, scroll fijo (`0px`) en `Enter`/`Sig.` y firma bloqueada en GitHub (`firmaBase64`). |
| **`ac-eb`** | Control de Equipajes en Banda de Salida (Rayos X) | `Control de Equipajes en Banda de Salida (rayos x) AC.txt` | `dd/MM/yyyy` | Estructura HTML 1:1 AMX (`@page A4 portrait`, fondo `#ffffff`, logo `air-canada.png`, sin `overflow: hidden` ni `height: 100vh`, `Observaciones` multilínea); matriz interactiva 11 columnas `SioBaggageMatrix` con `X` roja `#DC2626` superpuesta sobre el número en UI/IndexedDB/HTML + Soft Delete parametrizado (`EstaEliminado = 1`), conteo exclusivo de activos y scroll fijo (`0px`) en `Enter`/`Sig.`. |
| **`ac-cec`** | Control de Equipajes en Compartimentos | `Control de Equipajes en Compartimentos AC.txt` | `MM/dd/yyyy` | Estructura HTML 1:1 AMX (`@page A4 portrait`, fondo `#ffffff`, logo `air-canada.png`, sin `height: 100vh`, `Observaciones` multilínea); matriz interactiva 11 columnas `SioBaggageMatrix` con `X` roja superpuesta + Soft Delete + scroll fijo (`0px`), validación numérica estricta (`/^\d+$/`) en Backend y Frontend para los 5 campos `TIA` y separación automática de vuelos (`llegada/salida`). |

---

## Arquitectura Offline-First, Caché IndexedDB y Sincronización Automática

El sistema cuenta con resiliencia nativa ante pérdida de señal en rampa o terminal para **AEROMEXICO, los 7 clientes actuales y cualquier integración futura**:

1. **Detección Real de Señal + Indicador en el Tab Bar (*Sliding Pill*)**:
   - `public/js/offline-manager.js` combina eventos `online`/`offline` con un **Heartbeat real** contra `GET /api/health` (`timeout` de `3s`, `cache: 'no-store'`).
   - El **Tab Bar** (`views/partials/tab-bar.ejs`, `public/css/tab-bar.css`, `public/js/tab-bar.js`) incorpora el ítem `#btnTabNetworkStatus` en Web y Móvil:
     - **En línea**: Ícono Wi-Fi verde (`--success` `#16A34A`) y etiqueta `"En línea"`.
     - **Sin conexión**: Ícono Wi-Fi tachado en ámbar/rojo (`#F59E0B` / `#DC2626`), etiqueta `"Sin conexión (Modo Caché)"` y contador `#tabNetworkPendingBadge` de formatos pendientes por sincronizar.
2. **Almacenamiento Persistente en IndexedDB (`sio_laats_offline_db`) + Service Worker (`public/sw.js`)**:
   - **`drafts`**: Autoguardado continuo en tiempo real indexado por `correlativo::cliente::codigoFormato::encabezadoId` (campos, selectores, cuadrículas dinámicas y firmas trazadas en `<canvas>`). Si el operador cierra o recarga la página, al volver a entrar aparece un **modal superpuesto** (`Continuar donde lo dejé` / `Empezar uno de nuevo`) que restaura por completo campos, firmas, matrices y filas dinámicas, o descarta el borrador y deja el formulario en blanco (sin banner incrustado).
   - **`pending_sync_queue`**: Cuando el operador presiona **Guardar / Crear Formato** sin conexión, se ejecuta primero la validación estricta de campos obligatorios en Frontend, se encola el payload con `clientMutationId` idempotente, se confirma con **SweetAlert2** y se habilita la **Vista Preliminar limpia Offline** sobre hoja blanca `#FFFFFF` usando la plantilla controlada almacenada en **`templates`** (`GET /api/offline/plantilla/:formatoId`).
   - **`Auto-Sync`**: Al recuperar conectividad real (`GET /api/health` -> `HTTP 200`), `offline-manager.js` envía automáticamente la cola pendiente en orden cronológico a `/api/formatos/guardar` o `/api/formatos/procesar`, limpia la cola y el borrador tras confirmar la persistencia en Azure SQL, bloquea las firmas registradas en GitHub y notifica discretamente al usuario.
3. **Herencia Automática para Nuevos Módulos**:
   - Todo formulario renderizado en `views/formato_detalle.ejs` recibe `#sioOfflineContextJson` y canaliza sus peticiones por el interceptor `window.fetch` de `offline-manager.js`, heredando autoguardado, cola offline, vista preliminar local y sincronización automática sin duplicar lógica.

---

## Configuración y Despliegue en Azure App Service (Producción)

El proyecto está **100% preparado** para desplegarse en **Azure App Service (Linux — Node.js 20 LTS)** sin modificaciones adicionales en el código fuente.

### 1. Especificaciones Recomendadas del Recurso en Azure

| Parámetro de App Service | Valor Recomendado / Configurado |
| :--- | :--- |
| **Sistema Operativo** | `Linux` *(las 36 rutas de `FormatosHTML/` están validadas con sensibilidad exacta a mayúsculas/minúsculas en CI)* |
| **Runtime Stack** | `NODE\|20-lts` (`engines.node >= 20.0.0` en `package.json`) |
| **Plan / SKU Sugerido** | `B1` (Basic) para pruebas/QA o `P0v3` / `P1v3` (Premium v3) para operación productiva |
| **Startup Command** | `npm start` *(o `node app.js`)* |
| **Build en Despliegue (`.deployment`)** | `SCM_DO_BUILD_DURING_DEPLOYMENT=true` *(archivo `.deployment` ya incluido en la raíz)* |
| **HTTPS Only** | `Activado` *(obligatorio para cookies de sesión con `secure: true` en producción)* |
| **Always On** | `Activado` *(evita cold starts y pérdida del pool de Azure SQL)* |
| **ARR Affinity (Session Affinity)** | `Activado` *(requerido mientras `express-session` utilice almacenamiento en memoria)* |
| **Health Check Path** | `/api/health` *(responde HTTP `200` JSON sin requerir autenticación)* |
| **TLS Mínimo** | `1.2` |

### 2. Application Settings (Variables de Entorno en Azure Portal / CLI)

Configura estas claves en **Azure Portal -> App Service -> Settings -> Environment variables (App settings)**:

| Variable | Valor en Producción (Azure App Service) | Obligatoria | Descripción |
| :--- | :--- | :---: | :--- |
| `NODE_ENV` | `production` | Sí | Activa cookies `secure`, caché estática (`7d`), ocultamiento de stack traces y validación estricta de `SESSION_SECRET`. |
| `PORT` | `8080` | Recomendada | Puerto HTTP interno escuchado por Express (Azure App Service Linux usa `8080` por defecto). |
| `WEBSITES_PORT` | `8080` | Recomendada | Indica explícitamente al contenedor de App Service el puerto expuesto por Node.js. |
| `SCM_DO_BUILD_DURING_DEPLOYMENT` | `true` | Sí | Instruye a Oryx/Kudu instalar dependencias de producción (`npm install --omit=dev`) si se despliega sin `node_modules`. |
| `DB_SERVER` | `<servidor>.database.windows.net` | Sí | FQDN del servidor Azure SQL Server. |
| `DB_PORT` | `1433` | Sí | Puerto TCP de Azure SQL Server. |
| `DB_USER` | `<usuario_sql>` | Sí | Usuario SQL con permisos sobre los SPs y tablas de SEC. |
| `DB_PASSWORD` | `<password_seguro>` | Sí | Contraseña de Azure SQL (preferir **Azure Key Vault Reference** en producción). |
| `DB_DATABASE` | `<nombre_bd>` | Sí | Base de datos operativa SIO. |
| `DB_ENCRYPT` | `true` | Sí | Cifrado TLS obligatorio hacia Azure SQL. |
| `DB_TRUST_SERVER_CERT` | `false` | Sí | Validación estricta del certificado TLS de Azure SQL en producción. |
| `SESSION_SECRET` | `<cadena_aleatoria_>=32_chars>` | Sí | Clave criptográfica para firmar `sio_session` (mínimo 32 caracteres; `validateEnv.js` bloquea arranque si es débil). |
| `ALLOWED_ORIGINS` | `https://sio.laats.net,https://sio-prod.azurewebsites.net` | Sí | Lista blanca CORS separada por comas (`app.js` incluye automáticamente `https://sio.laats.net`, `https://sio-prod.azurewebsites.net` y `https://${WEBSITE_HOSTNAME}`). |

> **Nota de Seguridad:** Nunca subas `.env`, `GEMINI.md` ni `readmegithub.md` al repositorio ni dentro del paquete ZIP de despliegue.

### 3. Checklist de Red y Firewall de Azure SQL

Antes de desplegar y probar el inicio de sesión en Azure App Service:
1. En **Azure SQL Server -> Security -> Networking**:
   - Activar la opción **"Allow Azure services and resources to access this server"** *(o bien agregar las Outbound IP Addresses del App Service / configurar Private Endpoint + VNet Integration)*.
2. Confirmar que **Minimum TLS Version** en Azure SQL sea `TLS 1.2`.
3. Verificar que las tablas/SPs de seguridad operativa y el usuario de prueba `9710` existan en la base configurada en `DB_DATABASE`.

### 4. Opción A — Despliegue Directo con Azure CLI (`az`)

Requisitos: Azure CLI instalado (`az --version`) y sesión iniciada (`az login`).

```powershell
# 1. Definir nombres reales del entorno productivo Azure LAATS (sio.laats.net)
$AZ_CMD         = "C:\Program Files\Microsoft SDKs\Azure\CLI2\wbin\az.cmd"
$RESOURCE_GROUP = "app-laats-prod"
$WEBAPP_NAME    = "laats-prod"   # Dominio personalizado: https://sio.laats.net (laats-prod-ekfbekf6bmada5en.eastus-01.azurewebsites.net)

# 2. Verificar sesión activa en Azure CLI (programadorit@laats.net / Azure LAATS ISS)
& $AZ_CMD account show

# 3. Validar CI local y generar paquete ZIP limpio (excluyendo .git, node_modules, .env, GEMINI.md, readmegithub.md)
npm test
git archive --format=zip --output=../sio-formatos-sec-azure.zip HEAD

# 4. Desplegar el ZIP hacia Azure App Service (Oryx ejecuta npm install --omit=dev automáticamente)
& $AZ_CMD webapp deploy --resource-group $RESOURCE_GROUP --name $WEBAPP_NAME --src-path ../sio-formatos-sec-azure.zip --type zip

# 5. Verificar salud en producción
curl.exe "https://sio.laats.net/api/health"
```

### 5. Opción B — Despliegue Automatizado con GitHub Actions

El repositorio incluye el workflow listo para ejecutar en `.github/workflows/deploy-azure-app-service.yml`:

1. En **Azure Portal -> Tu App Service -> Overview**, haz clic en **Download publish profile** (descarga un archivo `.PublishSettings`).
2. En **GitHub -> Settings -> Secrets and variables -> Actions**:
   - **Secret** `AZURE_WEBAPP_PUBLISH_PROFILE`: pegar el contenido completo XML del Publish Profile.
   - **Variable** `AZURE_WEBAPP_NAME`: nombre exacto del App Service (ej. `sio-formatos-sec-laats`).
3. Ejecuta el workflow **"Deploy - Azure App Service (Linux Node.js)"** desde la pestaña **Actions -> Run workflow** (permite indicar `webapp_name` y `slot_name` opcional como `staging`).
4. El workflow valida `npm test` (seguridad, CSP, sintaxis y tests unitarios), limpia devDependencies, empaqueta sin archivos sensibles, despliega con `azure/webapps-deploy@v3` y ejecuta smoke test contra `/api/health`.

### 6. Nota sobre Escalamiento Horizontal

- Con **1 instancia** (o múltiples instancias con **ARR Affinity** habilitado), `express-session` funciona directamente.
- Si en el futuro se escala a múltiples instancias **sin** ARR Affinity o se requiere persistencia de sesión entre reinicios, migrar el store de `express-session` a **Azure Cache for Redis (`connect-redis`)** o a una tabla dedicada en Azure SQL (`connect-mssql-v2`).

---

## Procesos CI/CD en GitHub Actions

Los workflows se encuentran en `.github/workflows/`:

- **CI (`.github/workflows/ci.yml`):** Se ejecuta automáticamente en cada `push` o `pull_request` hacia `main` (matriz Node `20.x` y `24.x`):
  - `npm run ci:security`: verifica exclusiones de `.gitignore`, ausencia de archivos sensibles rastreados (`.env`, `readmegithub.md`, `GEMINI.md`), escaneo de tokens y cumplimiento estricto de Helmet CSP en todas las vistas `.ejs`.
  - `npm run ci:syntax`: valida sintaxis JS (`node --check`) y compila todas las plantillas `.ejs`.
  - `npm run ci:unit`: ejecuta pruebas unitarias offline de catálogo dinámico por aerolínea, validación backend (`400` / Anti-IDOR), sensibilidad exacta a mayúsculas/minúsculas para Linux y renderizado anti-XSS de las **36 plantillas** en `FormatosHTML/`.
  - `dependency-audit`: ejecuta `npm audit --omit=dev --audit-level=high`.

- **CD Release (`.github/workflows/cd.yml`):** Se ejecuta automáticamente cuando `CI` termina en éxito sobre `main` (o manualmente desde *Actions*):
  - Valida el arranque productivo (`config/validateEnv.js`) y empaqueta un artefacto portable (`formatos-sec-sql-release`) descargable desde GitHub Actions listo para Azure App Service (`sio-prod` / `https://sio.laats.net`).

- **Deploy Azure App Service (`.github/workflows/deploy-azure-app-service.yml`):** Workflow manual (`workflow_dispatch`) listo para desplegar a producción (`sio-prod` / `https://sio.laats.net`) o slot en Azure App Service con validación previa y smoke test en `/api/health`.
