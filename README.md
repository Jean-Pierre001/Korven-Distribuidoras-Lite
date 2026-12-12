# Korven Distribuidoras Lite

Aplicación independiente para comercios que necesitan administrar un catálogo digital y recibir consultas por WhatsApp. Cada instalación funciona con su propia base SQLite.

## Alcance del proyecto

El proyecto contiene los flujos necesarios para administrar y publicar un catálogo comercial:

- Panel privado para administrar productos.
- Categorías simples para organizar el catálogo.
- Importación y actualización de productos mediante Excel.
- Configuración del nombre, WhatsApp, presentación, logo, banner y colores del comercio.
- Catálogo público responsive, con búsqueda, filtros por categoría y ordenamiento.
- Selección de varios productos sin cantidades y envío de una consulta por WhatsApp con nombres, códigos, precios y total de referencia.

No hay carrito de compra, pedidos persistidos, clientes registrados, cantidades ni gestión de inventario. El total del mensaje es orientativo y no representa una compra ni reserva.

El código y el esquema de nuevas instalaciones no incluyen pedidos ni inventario. Para no destruir información de instalaciones anteriores, la aplicación no elimina físicamente tablas o columnas heredadas de bases SQLite existentes; deja de inicializarlas, consultarlas y modificarlas.

## Tecnologías

- Node.js 20 o superior.
- Express 5 y EJS.
- JavaScript CommonJS, HTML, CSS y JavaScript nativo.
- SQLite mediante better-sqlite3.
- Multer para imágenes y archivos Excel.
- xlsx para lectura de XLS/XLSX.
- Pino y pino-http.

No se utiliza TypeScript, ORM ni framework frontend.

## Instalación

\`\`\`bash
npm install
npm run dev
npm start
npm test
\`\`\`

La aplicación se inicia normalmente en \`http://localhost:3000\`.

## Preparar datos de demostración

Con las variables de entorno configuradas y una base local, ejecutar:

\`\`\`bash
npm run seed:demo
\`\`\`

El comando inicializa la base y los módulos, crea el administrador inicial si todavía no existe, prepara la configuración comercial de ejemplo y carga cinco categorías y dieciocho productos.

El seeder es idempotente: se puede ejecutar varias veces y actualiza los mismos registros sin duplicarlos. No elimina registros. Si encuentra datos heredados con el prefijo \`DEMO |\`, los desactiva para que no contaminen el catálogo público. Si ya existe una configuración comercial propia, la conserva.

El WhatsApp de ejemplo es \`5491100000000\`; reemplazalo desde Configuración antes de usar el enlace público. El seeder está bloqueado en producción.

## Variables de entorno

| Variable | Uso |
|---|---|
| \`NODE_ENV\` | Entorno de ejecución. |
| \`PORT\` | Puerto HTTP. |
| \`SESSION_SECRET\` | Secreto de sesión de al menos 32 caracteres. |
| \`ADMIN_EMAIL\` | Correo del administrador inicial. |
| \`ADMIN_PASSWORD\` | Contraseña inicial de al menos 12 caracteres. |
| \`DATABASE_PATH\` | Ruta de la base SQLite. |
| \`LOG_LEVEL\` | Nivel de logging. |

En producción, la base de datos debe estar en almacenamiento persistente. No subir secretos ni archivos \`.env\`.

## Arquitectura

\`\`\`text
src/
├── app.js
├── core/               # Configuración, DB, middleware y utilidades
├── infrastructure/     # Logging y auditoría
├── interfaces/
│   ├── admin/          # Panel privado y controladores
│   └── client/         # Catálogo público
└── modules/
    ├── auth/
    ├── categories/
    ├── products/
    ├── settings/
    └── excel-import/

public/
├── css/
├── js/
├── images/
└── views/
    ├── admin/
    ├── client/
    └── errors/
\`\`\`

Los módulos de negocio exponen sus contratos mediante \`<module>.public.js\`. El SQL permanece en el model propietario y los controladores no ejecutan consultas.

## Productos y Excel

Los productos tienen nombre, SKU automático, categoría, descripción, precio obligatorio e imagen opcional. Desde el formulario se pueden subir imágenes JPG, PNG o WebP de hasta 5 MB, reemplazarlas o quitarlas. Se guardan en `public/images/products` y se muestran en el listado administrativo y en el catálogo público. Los productos sin imagen conservan una presentación tipográfica alternativa.

Al inicializar PRODUCTS se agrega automáticamente la columna `image_path` si la base SQLite ya existía; no hace falta borrar ni recrear la base. Las actualizaciones por Excel conservan la imagen actual del producto.

La importación Excel admite XLS/XLSX de hasta 5 MB. La vista previa no modifica datos; la ejecución vuelve a validar y aplica las operaciones en una transacción. No se importan imágenes ni se crean categorías. Las columnas ajenas al catálogo se ignoran. La aplicación no administra ni consulta stock.

## Identidad comercial

Desde Configuración se administra el nombre del comercio, WhatsApp, texto de presentación, logo, banner y tres colores principales. Las imágenes admitidas son JPG, PNG y WebP, hasta 5 MB cada una.

## Consulta por WhatsApp

Los clientes pueden seleccionar productos sin indicar cantidades. El mensaje preparado incluye el nombre del comercio, nombre y SKU de cada producto, precio individual y total de referencia. La aplicación no registra pedidos ni procesa pagos.

## Seguridad y validación

- Autenticación exclusiva del administrador.
- Contraseñas con scrypt, sesiones regeneradas al autenticar y protección CSRF.
- Validación de datos en servidor y autorización backend.
- Consultas SQLite parametrizadas y claves foráneas.
- No registrar contraseñas, hashes, cookies, tokens ni secretos.

Ejecutar \`npm test\` antes de cerrar cambios. Para cambios visuales, revisar desktop y móvil. Informar siempre las pruebas que realmente se ejecutaron.

## Repositorio

Korven Distribuidoras Lite se mantiene como un repositorio independiente. Este README describe la aplicación de este repositorio y no una variante de una rama de otro proyecto.
