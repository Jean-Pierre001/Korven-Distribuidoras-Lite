
const auth = require('../../modules/auth/auth.public')

function requireAdmin(req, res, next) {
  if (!auth.isAuthenticated(req.session, 'admin')) {
    return res.redirect('/admin/login')
  }

  next()
}

function ensureCsrfToken(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = auth.createCsrfToken()
  }

  res.locals.csrfToken = req.session.csrfToken

  next()
}

function verifyCsrfToken(req, res, next) {
  const protectedMethods = ['POST', 'PUT', 'PATCH', 'DELETE']

  if (!protectedMethods.includes(req.method)) {
    return next()
  }

  const isValid = auth.isValidCsrfToken(
    req.body?._csrf,
    req.session?.csrfToken
  )

  if (!isValid) {
    return res.status(403).send('Solicitud no válida')
  }

  next()
}

function shareAdminData(req, res, next) {
  res.locals.adminUser = req.session.user?.email || 'Administrador'
  res.locals.storeName = 'Korven Admin'
  res.locals.storeSubtitle = 'Panel de administración'

  next()
}

module.exports = {
  requireAdmin,
  ensureCsrfToken,
  verifyCsrfToken,
  shareAdminData
}
