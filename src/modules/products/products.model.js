const database = require('../../core/database/database')
const skuGenerator = require('./products.sku')

function getConnection() {
  return database.getConnection()
}

function generateUniqueSku(id, exists) {
  let attempt = 0
  let sku = skuGenerator.generate(id)

  while (exists(sku)) {
    attempt += 1
    sku = `${skuGenerator.generate(id)}-${attempt + 1}`
  }

  return sku
}

function getNextId(db) {
  return db.prepare(`
    SELECT MAX(
      COALESCE(
        (SELECT seq FROM sqlite_sequence WHERE name = 'products'),
        0
      ),
      COALESCE((SELECT MAX(id) FROM products), 0)
    ) + 1 AS id
  `).get().id
}

function skuExists(db, sku, excludeId = null) {
  const query = excludeId
    ? `
      SELECT 1
      FROM products
      WHERE LOWER(sku) = LOWER(?)
        AND id != ?
      LIMIT 1
    `
    : `
      SELECT 1
      FROM products
      WHERE LOWER(sku) = LOWER(?)
      LIMIT 1
    `

  const result = excludeId
    ? db.prepare(query).get(sku, excludeId)
    : db.prepare(query).get(sku)

  return Boolean(result)
}

function createWithinTransaction(db, data) {
  const id = getNextId(db)

  const sku = generateUniqueSku(
    id,
    value => skuExists(db, value)
  )

  db.prepare(`
    INSERT INTO products (
      id,
      category_id,
      name,
      description,
      image_path,
      sku,
      price,
      sort_order
    )
    VALUES (
      @id,
      @categoryId,
      @name,
      @description,
      @imagePath,
      @sku,
      @price,
      @sortOrder
    )
  `).run({
    ...data,
    id,
    sku
  })

  return getById(id)
}

function updateWithinTransaction(db, id, data) {
  db.prepare(`
    UPDATE products
    SET
      category_id = @categoryId,
      name = @name,
      description = @description,
      image_path = @imagePath,
      price = @price,
      sort_order = @sortOrder,
      updated_at = CURRENT_TIMESTAMP
    WHERE id = @id
  `).run({ ...data, id })

  return getById(id)
}

function initialize() {
  const db = getConnection()

  db.exec(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT,
      sku TEXT,
      price REAL NOT NULL DEFAULT 0 CHECK (price >= 0),
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_id) REFERENCES categories(id)
    );
  `)

  const productColumns = db.prepare('PRAGMA table_info(products)').all()
  if (!productColumns.some(column => column.name === 'image_path')) {
    db.exec('ALTER TABLE products ADD COLUMN image_path TEXT')
  }

  const migrate = db.transaction(() => {
    const missingSkuProducts = db.prepare(`
      SELECT id
      FROM products
      WHERE sku IS NULL OR TRIM(sku) = ''
      ORDER BY id ASC
    `).all()

    const updateSku = db.prepare(`
      UPDATE products
      SET sku = ?
      WHERE id = ?
    `)

    for (const product of missingSkuProducts) {
      const sku = generateUniqueSku(
        product.id,
        value => skuExists(db, value, product.id)
      )

      updateSku.run(sku, product.id)
    }

    db.exec(`
      CREATE UNIQUE INDEX IF NOT EXISTS products_sku_unique
      ON products (LOWER(sku));

      CREATE TRIGGER IF NOT EXISTS products_sku_required_insert
      BEFORE INSERT ON products
      WHEN NEW.sku IS NULL OR TRIM(NEW.sku) = ''
      BEGIN
        SELECT RAISE(ABORT, 'products_sku_required');
      END;

      CREATE TRIGGER IF NOT EXISTS products_sku_required_update
      BEFORE UPDATE OF sku ON products
      WHEN NEW.sku IS NULL OR TRIM(NEW.sku) = ''
      BEGIN
        SELECT RAISE(ABORT, 'products_sku_required');
      END;
    `)
  })

  migrate()
}

function getAll() {
  return getConnection()
    .prepare(`
      SELECT id, category_id, name, description, image_path, sku, price, is_active, sort_order, created_at, updated_at
      FROM products
      ORDER BY sort_order ASC, name COLLATE NOCASE ASC
    `)
    .all()
}

function getActive() {
  return getConnection()
    .prepare(`
      SELECT p.id, p.category_id, p.name, p.description, p.image_path, p.sku, p.price, p.is_active, p.sort_order, p.created_at, p.updated_at
      FROM products p
      INNER JOIN categories c ON c.id = p.category_id
      WHERE p.is_active = 1
        AND c.is_active = 1
      ORDER BY p.sort_order ASC, p.name COLLATE NOCASE ASC
    `)
    .all()
}

function getById(id) {
  return getConnection()
    .prepare('SELECT id, category_id, name, description, image_path, sku, price, is_active, sort_order, created_at, updated_at FROM products WHERE id = ?')
    .get(id) || null
}

function getByCategory(categoryId) {
  return getConnection()
    .prepare(`
      SELECT p.id, p.category_id, p.name, p.description, p.image_path, p.sku, p.price, p.is_active, p.sort_order, p.created_at, p.updated_at
      FROM products p
      INNER JOIN categories c ON c.id = p.category_id
      WHERE p.category_id = ?
        AND p.is_active = 1
        AND c.is_active = 1
      ORDER BY p.sort_order ASC, p.name COLLATE NOCASE ASC
    `)
    .all(categoryId)
}

function create(data) {
  const db = getConnection()
  const transaction = db.transaction(() => createWithinTransaction(db, data))

  return transaction.immediate()
}

function update(id, data) {
  const db = getConnection()

  updateWithinTransaction(db, id, data)

  return getById(id)
}

function importBatch(operations) {
  const db = getConnection()

  const transaction = db.transaction(() => {
    const results = []

    for (const operation of operations) {
      if (operation.type === 'create') {
        results.push(
          createWithinTransaction(db, operation.data)
        )

        continue
      }

      if (operation.type === 'update') {
        results.push(
          updateWithinTransaction(
            db,
            operation.id,
            operation.data
          )
        )

        continue
      }

      throw new Error('Operación de importación desconocida')
    }

    return results
  })

  return transaction.immediate()
}

function setActive(id, active) {
  getConnection()
    .prepare(`
      UPDATE products
      SET
        is_active = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `)
    .run(active ? 1 : 0, id)

  return getById(id)
}

module.exports = {
  initialize,
  getAll,
  getActive,
  getById,
  getByCategory,
  create,
  update,
  importBatch,
  setActive
}