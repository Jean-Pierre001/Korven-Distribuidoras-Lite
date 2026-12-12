# AGENTS.md — Korven Catálogo

Instrucciones obligatorias para agentes de IA. Leer antes de modificar código.

## 1. Proyecto y stack

Aplicación web modular para catálogos comerciales. En la rama \`version-reducida-catalogo\` se mantiene una variante reducida con administración de productos, categorías, importación Excel, configuración comercial y consultas por WhatsApp. Cada instalación tiene su propia base SQLite; no es multi-tenant.

## Alcance obligatorio de esta rama

- No implementar Dashboard, pedidos persistidos, clientes, pagos, stock visible, cantidades ni gestión de inventario.
- Al entrar a \`/admin\`, redirigir directamente a \`/admin/products\`.
- El panel debe limitarse a Productos, Categorías, Importar Excel y Configuración.
- El catálogo público presenta el comercio y los productos activos con categoría, SKU, descripción, precio obligatorio e imagen opcional.
- El catálogo público incluye búsqueda de productos, filtros por categoría y ordenamiento en cliente.
- La selección de productos no maneja cantidades ni persiste pedidos. Prepara un mensaje con productos, precios y total orientativo para WhatsApp.
- La configuración de esta variante se limita a nombre comercial, WhatsApp, presentación, logo, banner y colores.
- Los productos admiten una imagen opcional JPG/PNG/WebP de hasta 5 MB, almacenada en `public/images/products`. Se muestra en el panel y catálogo público; al reemplazarla o quitarla, eliminar el archivo anterior de forma segura.
- La columna `image_path` debe agregarse mediante migración compatible al inicializar PRODUCTS. Las actualizaciones parciales e importaciones Excel deben conservar imágenes existentes si no reciben un nuevo valor.
- Esta versión no administra stock ni inventario. Las bases SQLite antiguas pueden conservar físicamente la columna heredada, pero la aplicación reducida no debe leerla ni escribirla.
- El seeder \`npm run seed:demo\` prepara categorías, productos y configuración de ejemplo. Debe ser idempotente, no crear pedidos y estar bloqueado en producción.
- No agregar campos, opciones ni pantallas fuera de este alcance sin autorización.

- Node.js 20+, Express 5, EJS, CommonJS.
- SQLite con better-sqlite3.
- HTML, CSS y JavaScript nativo.
- Pino, pino-http y xlsx.
- Sin TypeScript, ORM ni framework frontend.
- JavaScript sin punto y coma.

En esta rama se registran únicamente AUTH, CATEGORIES, PRODUCTS, SETTINGS y EXCEL-IMPORT. No debe existir código de ORDERS ni de Dashboard en esta variante.

## 2. Arquitectura y límites

- \`core\`: configuración, base de datos, middleware y utilidades transversales.
- \`infrastructure\`: logging y auditoría.
- \`modules\`: reglas de negocio y SQL de sus propias tablas.
- \`interfaces/admin\` y \`interfaces/client\`: rutas, controladores, autorización, adaptación HTTP y renderizado.
- \`public\`: vistas EJS, CSS, JS e imágenes.

Reglas:

1. Cada módulo expone su API mediante \`<module>.public.js\`; nunca importar archivos internos de otro módulo.
2. Las interfaces consumen solo APIs públicas de módulos y no importan archivos internos entre ADMIN y CLIENT.
3. CORE no depende de módulos ni interfaces.
4. SQL únicamente en el model propietario de cada tabla. Controllers no ejecutan SQL.
5. Services contienen reglas de negocio; módulos no conocen HTTP, EJS ni navegación.
6. Evitar dependencias circulares y mantener los contratos públicos.
7. Inicialización de módulos en \`src/modules/index.js\`, interfaces en \`src/interfaces/index.js\` y configuración Express en \`src/app.js\`.

## 3. Reglas funcionales

### AUTH
- Solo hay autenticación administrativa; clientes no se registran ni inician sesión.
- Contraseñas con scrypt, sesión regenerada al autenticar y limpieza de sesiones vencidas.
- \`SESSION_SECRET\` debe tener al menos 32 caracteres.
- \`ADMIN_EMAIL\` y \`ADMIN_PASSWORD\` deben estar configurados para inicializar el administrador.
- Proteger rutas ADMIN y mutaciones con autorización backend y CSRF.

### CATEGORIES
- Nombre obligatorio, normalizado y único sin distinguir mayúsculas/minúsculas.
- Slug automático; orden configurable.
- Activación/desactivación lógica, sin eliminación física.
- Categorías inactivas no se publican.

### PRODUCTS
- Precio no negativo. No existe gestión de stock ni inventario.
- SKU automático \`KRV-000001\`; nunca editable ni asignable desde formularios o Excel.
- Categoría existente y activa; activación lógica, sin eliminación física ni historial de movimientos.

- \`importBatch\` ejecuta operaciones de importación en una transacción.

### SETTINGS
- Un único registro por instalación.
- En esta rama solo se exponen nombre comercial, WhatsApp, presentación, logo, banner y colores principales.
- Imágenes JPG/PNG/WebP hasta 5 MB; al reemplazar logo/banner eliminar el anterior.

### EXCEL-IMPORT
- XLS/XLSX hasta 5 MB; columnas nombre, SKU, categoría, precio y descripción. Las columnas ajenas al catálogo se ignoran.
- No importa imágenes ni crea categorías; categoría debe existir y estar activa.
- Vista previa: altas, actualizaciones, omitidos y motivo, errores y valores anteriores/nuevos.
- Errores reales cancelan toda la ejecución; duplicados y SKU no encontrados son omitidos informados.
- Sin almacenamiento de archivos ni historial.
- \`new_only\`, \`update_only\` y \`mixed\` se mantienen disponibles.
- SKU nunca se asigna/modifica desde Excel. Delegar escrituras a \`products.importBatch()\`.
- Preview no escribe; ejecución vuelve a validar y aplica todo en transacción.

## 4. Interfaces y consistencia visual

- Las pantallas ADMIN reutilizan los parciales compartidos y el sistema visual común.
- El catálogo CLIENT mantiene identidad del comercio desde SETTINGS y se adapta a escritorio, tablet y móvil.
- El catálogo incluye búsqueda, filtro por categorías, ordenamiento, selección sin cantidades y consulta por WhatsApp.
- Las tarjetas muestran la fotografía del producto cuando existe; si no hay imagen, mantienen un recurso visual alternativo tipográfico.
- Mantener contraste, estados de foco visibles, etiquetas accesibles y soporte para \`prefers-reduced-motion\`.
- Los estilos compartidos pertenecen a CSS base; los particulares, a la hoja de página correspondiente.

## 5. Frontend, datos y seguridad

- EJS, HTML, CSS y JavaScript nativo; sin React/Vue/Angular/Tailwind/Bootstrap sin autorización.
- No poner SQL ni reglas de negocio en vistas o navegador.
- SQLite centralizada en \`src/core/database\`; claves foráneas y consultas parametrizadas.
- No recrear \`data/\` ni \`uploads/\`.
- Secretos en entorno; nunca subir \`.env\`.
- Validar en servidor, aplicar CSRF y comprobar autorización en backend.
- Nunca registrar contraseñas, hashes, cookies, tokens, secretos ni cuerpos completos de formularios.

## 6. Pruebas y finalización

1. Inspeccionar implementación y pruebas relacionadas.
2. Mantener contratos, arquitectura y reglas funcionales.
3. Agregar/actualizar pruebas para el comportamiento cambiado.
4. Ejecutar pruebas específicas y luego \`npm test\`.
5. Para cambios visuales, verificar desktop y móvil si el entorno lo permite.
6. Informar archivos modificados y pruebas realmente ejecutadas. No afirmar validaciones no realizadas.

## 7. Colaboración y Git

- Avanzar por etapas y validar decisiones funcionales con el usuario.
- No ampliar el alcance ni agregar dependencias/funciones sin autorización.
- No descartar ni sobrescribir cambios existentes.
- No realizar commits, pushes, merges, pull requests ni despliegues sin autorización explícita.
- Entregar archivos completos cuando el usuario los solicite.
