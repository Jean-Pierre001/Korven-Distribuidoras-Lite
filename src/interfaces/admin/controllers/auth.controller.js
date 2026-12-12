
const auth = require('../../../modules/auth/auth.public')
const audit = require('../../../infrastructure/audit/audit')

function renderLogin(req, res, error = null, status = 200) {
  req.session.csrfToken = auth.createCsrfToken()

  return res.status(status).render('admin/auth/login', {
    title: 'Iniciar sesión',
    csrfToken: req.session.csrfToken,
    error
  })
}

function loginPage(req, res) {
  if (req.session?.user?.role === 'admin') {
    return res.redirect('/admin')
  }

  return renderLogin(req, res)
}

function login(req, res, next) {
  if (!auth.isValidCsrfToken(req.body?._csrf, req.session?.csrfToken)) {
    return renderLogin(req, res, 'La sesión expiró. Intentá nuevamente.', 403)
  }

  const { email, password } = req.body
  const user = auth.authenticate(email, password)

  if (!user) {
    audit.log({
      actorType: 'admin',
      action: 'auth.login.failed',
      entity: 'admin_user',
      requestId: req.id
    })

    return renderLogin(req, res, 'Correo o contraseña incorrectos.', 401)
  }

  req.session.regenerate(error => {
    if (error) return next(error)

    req.session.user = user
    req.session.csrfToken = auth.createCsrfToken()

    req.session.save(error => {
      if (error) return next(error)

      audit.log({
        userId: user.id,
        actorType: 'admin',
        action: 'auth.login.succeeded',
        entity: 'admin_user',
        entityId: user.id,
        requestId: req.id
      })

      res.redirect('/admin')
    })
  })
}

function logout(req, res, next) {
  const user = req.session.user

  req.session.destroy(error => {
    if (error) return next(error)

    audit.log({
      userId: user?.id || null,
      actorType: 'admin',
      action: 'auth.logout',
      entity: 'admin_user',
      entityId: user?.id || null,
      requestId: req.id
    })

    res.clearCookie('korven.sid')
    res.redirect('/admin/login')
  })
}

module.exports = {
  loginPage,
  login,
  logout
}
