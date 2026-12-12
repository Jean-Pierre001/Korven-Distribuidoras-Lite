
const database = require('../../core/database/database')

function initialize() {
  const db = database.getConnection()

  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      normalized_name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_categories_active_order
    ON categories(is_active, sort_order);
  `)
}

function getAll() {
  return database.getConnection()
    .prepare(`
      SELECT
        id,
        name,
        slug,
        description,
        is_active,
        sort_order,
        created_at,
        updated_at
      FROM categories
      ORDER BY sort_order ASC, name COLLATE NOCASE ASC, id ASC
    `)
    .all()
}

function getActive() {
  return database.getConnection()
    .prepare(`
      SELECT
        id,
        name,
        slug,
        description,
        is_active,
        sort_order,
        created_at,
        updated_at
      FROM categories
      WHERE is_active = 1
      ORDER BY sort_order ASC, name COLLATE NOCASE ASC, id ASC
    `)
    .all()
}

function getById(id) {
  return database.getConnection()
    .prepare(`
      SELECT
        id,
        name,
        slug,
        description,
        is_active,
        sort_order,
        created_at,
        updated_at
      FROM categories
      WHERE id = ?
    `)
    .get(id) || null
}

function findByNormalizedName(normalizedName) {
  return database.getConnection()
    .prepare(`
      SELECT id
      FROM categories
      WHERE normalized_name = ?
    `)
    .get(normalizedName) || null
}

function slugExists(slug, excludeId = null) {
  return Boolean(database.getConnection()
    .prepare(`
      SELECT id
      FROM categories
      WHERE slug = ?
      AND (? IS NULL OR id != ?)
    `)
    .get(slug, excludeId, excludeId))
}

function getNextSortOrder() {
  const result = database.getConnection()
    .prepare(`
      SELECT COALESCE(MAX(sort_order), -1) + 1 AS next_order
      FROM categories
    `)
    .get()

  return result.next_order
}

function create(data) {
  const result = database.getConnection()
    .prepare(`
      INSERT INTO categories (
        name,
        normalized_name,
        slug,
        description,
        sort_order
      )
      VALUES (
        @name,
        @normalizedName,
        @slug,
        @description,
        @sortOrder
      )
    `)
    .run(data)

  return getById(result.lastInsertRowid)
}

function update(id, data) {
  database.getConnection()
    .prepare(`
      UPDATE categories
      SET
        name = @name,
        normalized_name = @normalizedName,
        slug = @slug,
        description = @description,
        sort_order = @sortOrder,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = @id
    `)
    .run({ ...data, id })

  return getById(id)
}

function setActive(id, active) {
  database.getConnection()
    .prepare(`
      UPDATE categories
      SET
        is_active = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `)
    .run(active ? 1 : 0, id)

  return getById(id)
}

function transaction(callback) {
  return database.getConnection().transaction(callback)()
}

module.exports = {
  initialize,
  getAll,
  getActive,
  getById,
  findByNormalizedName,
  slugExists,
  getNextSortOrder,
  create,
  update,
  setActive,
  transaction
}
