const fs = require('node:fs')
const path = require('node:path')
const model = require('./settings.model')

const DEFAULT_SETTINGS = {
  business_name: '',
  phone: '',
  whatsapp: '',
  description: null,
  logo_path: null,
  banner_path: null,
  primary_color: '#FFFFFF',
  secondary_color: '#343942',
  accent_color: '#2563EB',
  catalog_title: 'Catálogo',
  catalog_description: null
}

function createError(code) {
  const error = new Error(code)
  error.code = code
  return error
}

function normalizeText(value, code, required = false) {
  if (value === undefined || value === null) {
    if (required) throw createError(code)
    return null
  }

  if (typeof value !== 'string') throw createError(code)

  const normalized = value.normalize('NFC').trim().replace(/\s+/g, ' ')

  if (required && !normalized) throw createError(code)

  return normalized || null
}

function normalizePhone(value, code) {
  if (typeof value !== 'string') throw createError(code)

  const phone = value.replace(/\D/g, '')
  if (phone.length < 8 || phone.length > 15) throw createError(code)

  return phone
}

function normalizeColor(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw createError('SETTINGS_COLOR_INVALID')
  }

  return value.toUpperCase()
}

function normalizeImagePath(value) {
  if (value === undefined) return undefined
  if (value === null || value === '') return null
  if (typeof value !== 'string' || !/^\/images\/settings\/[^/\\]+\.(jpg|jpeg|png|webp)$/i.test(value)) {
    throw createError('SETTINGS_IMAGE_PATH_INVALID')
  }

  return value
}

function getStoredImageAbsolutePath(imagePath) {
  if (!imagePath) return null

  const normalized = normalizeImagePath(imagePath)
  if (!normalized) return null

  const directory = path.resolve(process.cwd(), 'public', 'images', 'settings')
  const absolutePath = path.resolve(directory, path.basename(normalized))

  if (path.dirname(absolutePath) !== directory) {
    throw createError('SETTINGS_IMAGE_PATH_INVALID')
  }

  return absolutePath
}

function removePreviousImage(previousPath, nextPath) {
  if (!previousPath || previousPath === nextPath) return

  const absolutePath = getStoredImageAbsolutePath(previousPath)
  if (!absolutePath) return

  try {
    fs.rmSync(absolutePath, { force: true })
  } catch {
    throw createError('SETTINGS_IMAGE_CLEANUP_FAILED')
  }
}

function initialize() {
  model.initialize(DEFAULT_SETTINGS)
}

function getAll() {
  return model.getAll()
}

function getPublicSettings() {
  return model.getAll()
}

function update(data = {}) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw createError('SETTINGS_DATA_INVALID')
  }

  const current = model.getAll()
  if (!current) throw createError('SETTINGS_NOT_INITIALIZED')

  const businessName = normalizeText(
    data.businessName ?? current.business_name,
    'SETTINGS_BUSINESS_NAME_REQUIRED',
    true
  )

  const whatsapp = normalizePhone(
    data.whatsapp ?? current.whatsapp,
    'SETTINGS_WHATSAPP_INVALID'
  )

  const logoPath = normalizeImagePath(data.logoPath)
  const bannerPath = normalizeImagePath(data.bannerPath)

  const normalized = {
    business_name: businessName,
    phone: whatsapp,
    whatsapp,
    description: normalizeText(
      data.description !== undefined ? data.description : current.description,
      'SETTINGS_DESCRIPTION_INVALID'
    ),
    logo_path: logoPath === undefined ? current.logo_path : logoPath,
    banner_path: bannerPath === undefined ? current.banner_path : bannerPath,
    primary_color: normalizeColor(data.primaryColor, current.primary_color || DEFAULT_SETTINGS.primary_color),
    secondary_color: normalizeColor(data.secondaryColor, current.secondary_color || DEFAULT_SETTINGS.secondary_color),
    accent_color: normalizeColor(data.accentColor, current.accent_color || DEFAULT_SETTINGS.accent_color)
  }

  const updated = model.update(normalized)

  removePreviousImage(current.logo_path, updated.logo_path)
  removePreviousImage(current.banner_path, updated.banner_path)

  return updated
}

module.exports = { initialize, getAll, getPublicSettings, update }
