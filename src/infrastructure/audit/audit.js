const database = require('../../core/database/database')
const logger = require('../logger/logger')

let insertAudit = null

function initialize() {
  const db = database.getConnection()

  db.exec(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      actor_type TEXT NOT NULL DEFAULT 'system',
      action TEXT NOT NULL,
      entity TEXT,
      entity_id TEXT,
      details TEXT,
      request_id TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE INDEX IF NOT EXISTS idx_audit_logs_user
    ON audit_logs(user_id);

    CREATE INDEX IF NOT EXISTS idx_audit_logs_action
    ON audit_logs(action);

    CREATE INDEX IF NOT EXISTS idx_audit_logs_created
    ON audit_logs(created_at);
  `)

  insertAudit = db.prepare(`
    INSERT INTO audit_logs (
      user_id,
      actor_type,
      action,
      entity,
      entity_id,
      details,
      request_id
    )
    VALUES (
      @userId,
      @actorType,
      @action,
      @entity,
      @entityId,
      @details,
      @requestId
    )
  `)
}

function log({
  userId = null,
  actorType = 'system',
  action,
  entity = null,
  entityId = null,
  details = null,
  requestId = null
}) {
  if (!insertAudit) {
    throw new Error('El sistema de auditoría no fue inicializado')
  }

  if (!action) {
    throw new Error('La acción de auditoría es obligatoria')
  }

  try {
    insertAudit.run({
      userId,
      actorType,
      action,
      entity,
      entityId: entityId !== null ? String(entityId) : null,
      details: details ? JSON.stringify(details) : null,
      requestId
    })
  } catch (error) {
    logger.error({ err: error, action }, 'No se pudo guardar el registro de auditoría')
  }
}

module.exports = {
  initialize,
  log
}