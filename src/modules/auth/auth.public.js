const config = require('../../core/config/config')
const model = require('./auth.model')
const service = require('./auth.service')
const createSessionMiddleware = require('./auth.session')
const authorization = require('./auth.authorization')
const security = require('./auth.security')

let sessionMiddleware = null

function middleware(req, res, next) {
  if (!sessionMiddleware) {
    return next(new Error('El módulo AUTH no fue inicializado'))
  }

  sessionMiddleware(req, res, next)
}

function initialize() {
  if (config.sessionSecret.length < 32) {
    throw new Error('SESSION_SECRET debe tener al menos 32 caracteres')
  }

  model.initialize()
  service.initializeAdmin()
  model.cleanExpiredSessions()
  sessionMiddleware = createSessionMiddleware(config.sessionSecret, config.environment)
}

module.exports = {
  middleware,
  initialize,
  authenticate: service.authenticate,
  isAuthenticated: authorization.isAuthenticated,
  createCsrfToken: security.createCsrfToken,
  isValidCsrfToken: security.isValidCsrfToken
}