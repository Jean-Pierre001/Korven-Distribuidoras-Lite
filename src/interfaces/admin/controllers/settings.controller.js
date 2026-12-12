const fs = require('node:fs')
const path = require('node:path')
const settingsApi = require('../../../modules/settings/settings.public')
const audit = require('../../../infrastructure/audit/audit')
const adminView = require('../admin.view')

function getFormSettings(settings = {}) {
  return {
    businessName: settings.business_name || '',
    whatsapp: settings.whatsapp || '',
    description: settings.description || '',
    logoPath: settings.logo_path || '',
    bannerPath: settings.banner_path || '',
    primaryColor: settings.primary_color || '#FFFFFF',
    secondaryColor: settings.secondary_color || '#343942',
    accentColor: settings.accent_color || '#2563EB'
  }
}

function render(req, res, settings, error = null, status = 200) {
  return adminView.render(req, res, 'admin/settings/index', {
    pageTitle: 'Configuración del comercio',
    activeSection: 'settings',
    breadcrumb: ['Comercio', 'Configuración'],
    settings: getFormSettings(settings),
    error
  }, status)
}

function index(req, res) {
  return render(req, res, settingsApi.getAll() || {})
}

function removeUploadedFiles(files = {}) {
  for (const file of Object.values(files).flat()) {
    if (!file?.path) continue

    try {
      fs.rmSync(file.path, { force: true })
    } catch {
      // La limpieza no debe ocultar el error original.
    }
  }
}

function getUploadedPath(files, field) {
  const file = files?.[field]?.[0]
  if (!file) return undefined

  return `/images/settings/${path.basename(file.filename)}`
}

function update(req, res) {
  if (req.settingsUploadError) {
    removeUploadedFiles(req.files)
    return render(req, res, settingsApi.getAll() || {}, req.settingsUploadError, 400)
  }

  const current = settingsApi.getAll() || {}
  const uploadedLogo = getUploadedPath(req.files, 'logo')
  const uploadedBanner = getUploadedPath(req.files, 'banner')
  const logoPath = uploadedLogo ?? (req.body.removeLogo === '1' ? null : current.logo_path)
  const bannerPath = uploadedBanner ?? (req.body.removeBanner === '1' ? null : current.banner_path)

  try {
    const settings = settingsApi.update({
      businessName: req.body.businessName,
      phone: req.body.whatsapp,
      whatsapp: req.body.whatsapp,
      description: req.body.description,
      logoPath,
      bannerPath,
      primaryColor: req.body.primaryColor,
      secondaryColor: req.body.secondaryColor,
      accentColor: req.body.accentColor
    })

    audit.log({
      userId: req.session.user.id,
      actorType: 'admin',
      action: 'settings.updated',
      entity: 'settings',
      entityId: 1,
      details: { businessName: settings.business_name },
      requestId: req.id
    })

    req.session.flash = {
      type: 'success',
      message: 'La configuración del comercio se guardó correctamente.'
    }

    return res.redirect('/admin/settings')
  } catch (error) {
    removeUploadedFiles(req.files)

    const messages = {
      SETTINGS_BUSINESS_NAME_REQUIRED: 'El nombre del comercio es obligatorio.',
      SETTINGS_PHONE_INVALID: 'El número de WhatsApp debe tener entre 8 y 15 dígitos.',
      SETTINGS_WHATSAPP_INVALID: 'El número de WhatsApp debe tener entre 8 y 15 dígitos.',
      SETTINGS_COLOR_INVALID: 'Uno de los colores ingresados no es válido.',
      SETTINGS_IMAGE_PATH_INVALID: 'La imagen seleccionada no es válida.'
    }

    return render(req, res, {
      ...current,
      business_name: req.body.businessName,
      whatsapp: req.body.whatsapp,
      description: req.body.description,
      primary_color: req.body.primaryColor,
      secondary_color: req.body.secondaryColor,
      accent_color: req.body.accentColor,
      logo_path: current.logo_path,
      banner_path: current.banner_path
    }, messages[error.code] || 'No se pudo guardar la configuración. Revisá los datos ingresados.', 400)
  }
}

module.exports = {
  index,
  update
}