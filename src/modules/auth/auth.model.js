const database = require('../../core/database/database')

function initialize() {
  const db = database.getConnection()

  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS auth_sessions (
      sid TEXT PRIMARY KEY,
      sess TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_auth_sessions_expiration
    ON auth_sessions(expires_at);
  `)
}

function findAdminByEmail(email) {
  return database.getConnection()
    .prepare('SELECT * FROM admin_users WHERE email = ?')
    .get(email)
}

function createAdmin(email, passwordHash) {
  return database.getConnection()
    .prepare(`
      INSERT INTO admin_users (email, password_hash)
      VALUES (?, ?)
    `)
    .run(email, passwordHash)
}

function getSession(sid) {
  return database.getConnection()
    .prepare('SELECT * FROM auth_sessions WHERE sid = ?')
    .get(sid)
}

function saveSession(sid, sess, expiresAt) {
  return database.getConnection()
    .prepare(`
      INSERT INTO auth_sessions (sid, sess, expires_at)
      VALUES (?, ?, ?)
      ON CONFLICT(sid) DO UPDATE SET
        sess = excluded.sess,
        expires_at = excluded.expires_at
    `)
    .run(sid, sess, expiresAt)
}

function deleteSession(sid) {
  return database.getConnection()
    .prepare('DELETE FROM auth_sessions WHERE sid = ?')
    .run(sid)
}

function touchSession(sid, expiresAt) {
  return database.getConnection()
    .prepare(`
      UPDATE auth_sessions
      SET expires_at = ?
      WHERE sid = ?
    `)
    .run(expiresAt, sid)
}

function cleanExpiredSessions() {
  return database.getConnection()
    .prepare('DELETE FROM auth_sessions WHERE expires_at <= ?')
    .run(Date.now())
}

module.exports = {
  initialize,
  findAdminByEmail,
  createAdmin,
  getSession,
  saveSession,
  deleteSession,
  touchSession,
  cleanExpiredSessions
}