const model = require('./products.model')
const categories = require('../categories/categories.public')

function normalizeText(value) {
  if (typeof value !== 'string') return ''

  return value
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
}

function validateId(id, field = 'ID') {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error(`${field} inválido`)
  }
}

function validateInteger(value, field, minimum = 0) {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new Error(`${field} inválido`)
  }
}

function validatePrice(price) {
  if (typeof price !== 'number' || !Number.isFinite(price) || price < 0) {
    throw new Error('El precio debe ser un número válido mayor o igual a cero')
  }
}

function normalizeDescription(value) {
  if (value === undefined || value === null) return null

  const description = normalizeText(value)

  return description || null
}

function validateName(value) {
  const name = normalizeText(value)

  if (!name) {
    throw new Error('El nombre del producto es obligatorio')
  }

  return name
}

function validateCategory(categoryId) {
  validateId(categoryId, 'Categoría')

  const category = categories.getById(categoryId)

  if (!category) {
    throw new Error('La categoría indicada no existe')
  }

  if (Number(category.is_active) !== 1) {
    throw new Error('La categoría indicada no está activa')
  }

  return category
}

function normalizeProductData(data, current = null) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Los datos del producto son inválidos')
  }

  if (Object.prototype.hasOwnProperty.call(data, 'sku')) {
    throw new Error('El SKU es generado automáticamente por el sistema')
  }

  const categoryId = data.categoryId ?? current?.category_id

  const name = data.name !== undefined
    ? validateName(data.name)
    : current?.name

  const description = data.description !== undefined
    ? normalizeDescription(data.description)
    : current?.description ?? null

  const imagePath = data.imagePath !== undefined
    ? data.imagePath
    : current?.image_path ?? null

  if (
    imagePath !== null &&
    (typeof imagePath !== 'string' || !/^\/images\/products\/[a-f0-9-]+\.(jpg|png|webp)$/i.test(imagePath))
  ) {
    throw new Error('La imagen del producto no es válida')
  }

  const price = data.price !== undefined
    ? data.price
    : current?.price

  const sortOrder = data.sortOrder !== undefined
    ? data.sortOrder
    : current?.sort_order ?? 0

  validateCategory(categoryId)
  validatePrice(price)
  validateInteger(sortOrder, 'El orden')

  return {
    categoryId,
    name,
    description,
    imagePath,
    price,
    sortOrder
  }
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
  validateId(id)
  return model.getById(id)
}

function getByCategory(categoryId) {
  validateId(categoryId, 'Categoría')
  return model.getByCategory(categoryId)
}

function create(data) {
  const product = normalizeProductData(data)

  try {
    return model.create(product)
  } catch (error) {
    if (
      error.code === 'SQLITE_CONSTRAINT_UNIQUE' ||
      error.message?.includes('products_sku_unique')
    ) {
      throw new Error('No se pudo generar un SKU único para el producto')
    }

    throw error
  }
}

function update(id, data) {
  validateId(id)

  const current = model.getById(id)

  if (!current) {
    throw new Error('El producto indicado no existe')
  }

  const product = normalizeProductData(data, current)

  return model.update(id, product)
}

function importBatch(operations) {
  if (!Array.isArray(operations) || operations.length === 0) {
    throw new Error('No hay operaciones para importar')
  }

  const normalizedOperations = operations.map(operation => {
    if (!operation || typeof operation !== 'object') {
      throw new Error('La operación de importación es inválida')
    }

    if (operation.type === 'create') {
      return {
        type: 'create',
        data: normalizeProductData(operation.data)
      }
    }

    if (operation.type === 'update') {
      validateId(operation.id)

      const current = model.getById(operation.id)

      if (!current) {
        throw new Error('El producto indicado ya no existe')
      }

      return {
        type: 'update',
        id: operation.id,
        data: normalizeProductData(operation.data, current)
      }
    }

    throw new Error('El tipo de operación de importación es inválido')
  })

  return model.importBatch(normalizedOperations)
}

function setActive(id, active) {
  validateId(id)

  if (typeof active !== 'boolean') {
    throw new Error('El estado del producto es inválido')
  }

  const current = model.getById(id)

  if (!current) {
    throw new Error('El producto indicado no existe')
  }

  return model.setActive(id, active)
}

module.exports = {
  initialize,
  getAll,
  getActive,
  getById,
  getByCategory,
  create,
  update,
  importBatch,
  setActive
}