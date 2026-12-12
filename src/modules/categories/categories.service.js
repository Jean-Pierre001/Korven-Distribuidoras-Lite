
const model = require('./categories.model')

function createError(code) {
  const error = new Error(code)
  error.code = code

  return error
}

function normalizeName(name) {
  if (typeof name !== 'string') {
    throw createError('CATEGORY_NAME_REQUIRED')
  }

  const normalized = name
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')

  if (!normalized) {
    throw createError('CATEGORY_NAME_REQUIRED')
  }

  return normalized
}

function normalizeDescription(description) {
  if (description === undefined || description === null) {
    return null
  }

  if (typeof description !== 'string') {
    throw createError('CATEGORY_DESCRIPTION_INVALID')
  }

  return description.trim() || null
}

function normalizeSortOrder(sortOrder, fallback) {
  if (sortOrder === undefined || sortOrder === null || sortOrder === '') {
    return fallback
  }

  const value = Number(sortOrder)

  if (!Number.isSafeInteger(value) || value < 0) {
    throw createError('CATEGORY_SORT_ORDER_INVALID')
  }

  return value
}

function normalizeNameForComparison(name) {
  return name.toLowerCase()
}

function generateSlug(name) {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')

  return slug || 'categoria'
}

function generateUniqueSlug(name, excludeId = null) {
  const baseSlug = generateSlug(name)
  let slug = baseSlug
  let suffix = 2

  while (model.slugExists(slug, excludeId)) {
    slug = `${baseSlug}-${suffix}`
    suffix++
  }

  return slug
}

function validateId(id) {
  const value = Number(id)

  if (!Number.isSafeInteger(value) || value <= 0) {
    return null
  }

  return value
}

function initialize() {
  model.initialize()
}

function getAll() {
  return model.getAll()
}

function getActive() {
  return model.getActive()
}

function getById(id) {
  const categoryId = validateId(id)

  if (!categoryId) return null

  return model.getById(categoryId)
}

function create(data = {}) {
  const name = normalizeName(data.name)
  const normalizedName = normalizeNameForComparison(name)
  const description = normalizeDescription(data.description)

  return model.transaction(() => {
    if (model.findByNormalizedName(normalizedName)) {
      throw createError('CATEGORY_NAME_ALREADY_EXISTS')
    }

    const sortOrder = normalizeSortOrder(
      data.sortOrder,
      model.getNextSortOrder()
    )

    const slug = generateUniqueSlug(name)

    return model.create({
      name,
      normalizedName,
      slug,
      description,
      sortOrder
    })
  })
}

function update(id, data = {}) {
  const categoryId = validateId(id)

  if (!categoryId) {
    throw createError('CATEGORY_NOT_FOUND')
  }

  const name = normalizeName(data.name)
  const normalizedName = normalizeNameForComparison(name)
  const description = normalizeDescription(data.description)

  return model.transaction(() => {
    const current = model.getById(categoryId)

    if (!current) {
      throw createError('CATEGORY_NOT_FOUND')
    }

    const existingName = model.findByNormalizedName(normalizedName)

    if (existingName && existingName.id !== categoryId) {
      throw createError('CATEGORY_NAME_ALREADY_EXISTS')
    }

    const sortOrder = normalizeSortOrder(
      data.sortOrder,
      current.sort_order
    )

    const slug = current.name === name
      ? current.slug
      : generateUniqueSlug(name, categoryId)

    return model.update(categoryId, {
      name,
      normalizedName,
      slug,
      description,
      sortOrder
    })
  })
}

function setActive(id, active) {
  const categoryId = validateId(id)

  if (!categoryId) {
    throw createError('CATEGORY_NOT_FOUND')
  }

  if (typeof active !== 'boolean') {
    throw createError('CATEGORY_STATUS_INVALID')
  }

  const current = model.getById(categoryId)

  if (!current) {
    throw createError('CATEGORY_NOT_FOUND')
  }

  return model.setActive(categoryId, active)
}

module.exports = {
  initialize,
  getAll,
  getActive,
  getById,
  create,
  update,
  setActive
}
