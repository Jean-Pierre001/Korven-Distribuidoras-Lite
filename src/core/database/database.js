const Database = require('better-sqlite3')
const config = require('../config/config')

let connection = null

function connect() {
  if (connection) return connection

  connection = new Database(config.databasePath)
  connection.pragma('foreign_keys = ON')
  connection.pragma('journal_mode = WAL')

  return connection
}

function getConnection() {
  if (!connection) throw new Error('La base de datos todavía no fue inicializada')
  return connection
}

function close() {
  if (!connection) return

  connection.close()
  connection = null
}

module.exports = { connect, getConnection, close }
