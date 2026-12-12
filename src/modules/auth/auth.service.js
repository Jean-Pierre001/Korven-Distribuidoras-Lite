const crypto = require('crypto')
const config = require('../../core/config/config')
const model = require('./auth.model')

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex')
  const hash = crypto.scryptSync(password, salt, 64).toString('hex')

  return `scrypt$${salt}$${hash}`
}

function verifyPassword(password, storedHash) {
  const [algorithm, salt, originalHash] = storedHash.split('$')

  if (algorithm !== 'scrypt' || !salt || !originalHash) {
    return false
  }

  const hash = crypto.scryptSync(password, salt, 64)
  const original = Buffer.from(originalHash, 'hex')

  if (hash.length !== original.length) return false

  return crypto.timingSafeEqual(hash, original)
}

function initializeAdmin() {
  const email = config.adminEmail.trim().toLowerCase()
  const password = config.adminPassword

  if (!email || !email.includes('@')) {
    throw new Error('ADMIN_EMAIL no tiene un formato válido')
  }

  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD debe tener al menos 12 caracteres')
  }

  const existingAdmin = model.findAdminByEmail(email)

  if (existingAdmin) return

  model.createAdmin(email, hashPassword(password))

  console.log('Administrador inicial creado correctamente')
}

function authenticate(email, password) {
  if (!email || !password) return null

  const admin = model.findAdminByEmail(email.trim().toLowerCase())

  if (!admin || !verifyPassword(password, admin.password_hash)) {
    return null
  }

  return {
    id: admin.id,
    email: admin.email,
    role: 'admin'
  }
}

module.exports = {
  initializeAdmin,
  authenticate
}