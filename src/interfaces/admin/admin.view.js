const settingsApi = require('../../modules/settings/settings.public')

function render(req, res, view, locals = {}, status = 200) {
  const flash = req.session.flash || {}
  const settings = settingsApi.getAll() || {}

  delete req.session.flash

  return res.status(status).render(view, {
    storeName: settings.business_name || 'Korven Admin',
    storeSubtitle: 'Panel de administración',
    storeSettings: settings,
    adminUser: req.session.user?.email || 'Administrador',
    csrfToken: req.session.csrfToken,
    flashMessage: flash.message || '',
    flashType: flash.type || 'info',
    breadcrumb: [],
    ...res.locals,
    ...locals
  })
}

module.exports = {
  render
}
