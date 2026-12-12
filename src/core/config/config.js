require('dotenv').config()
const path = require('path')

module.exports = {
  environment: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  sessionSecret: process.env.SESSION_SECRET || '',
  adminEmail: process.env.ADMIN_EMAIL || '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  databasePath: path.resolve(process.env.DATABASE_PATH || './korven.sqlite')
}