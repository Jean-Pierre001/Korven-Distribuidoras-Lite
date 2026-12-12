const database = require('../../core/database/database')

function getConnection() {
  return database.getConnection()
}

function initialize(defaults) {
  const db = getConnection()

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      business_name TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      whatsapp TEXT NOT NULL DEFAULT '',
      description TEXT,
      logo_path TEXT,
      banner_path TEXT,
      primary_color TEXT NOT NULL DEFAULT '#FFFFFF',
      secondary_color TEXT NOT NULL DEFAULT '#343942',
      accent_color TEXT NOT NULL DEFAULT '#2563EB',
      catalog_title TEXT NOT NULL DEFAULT 'Catálogo',
      catalog_description TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `)

  db.prepare(`
    INSERT OR IGNORE INTO settings (
      id,
      business_name,
      phone,
      whatsapp,
      description,
      logo_path,
      banner_path,
      primary_color,
      secondary_color,
      accent_color,
      catalog_title,
      catalog_description
    )
    VALUES (
      1,
      @business_name,
      @phone,
      @whatsapp,
      @description,
      @logo_path,
      @banner_path,
      @primary_color,
      @secondary_color,
      @accent_color,
      @catalog_title,
      @catalog_description
    )
  `).run(defaults)
}

function getAll() {
  return getConnection()
    .prepare(`
      SELECT
        id,
        business_name,
        phone,
        whatsapp,
        description,
        logo_path,
        banner_path,
        primary_color,
        secondary_color,
        accent_color,
        catalog_title,
        catalog_description,
        created_at,
        updated_at
      FROM settings
      WHERE id = 1
    `)
    .get() || null
}

function update(data) {
  getConnection()
    .prepare(`
      UPDATE settings
      SET
        business_name = @business_name,
        phone = @phone,
        whatsapp = @whatsapp,
        description = @description,
        logo_path = @logo_path,
        banner_path = @banner_path,
        primary_color = @primary_color,
        secondary_color = @secondary_color,
        accent_color = @accent_color,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = 1
    `)
    .run(data)

  return getAll()
}

module.exports = { initialize, getAll, update }
