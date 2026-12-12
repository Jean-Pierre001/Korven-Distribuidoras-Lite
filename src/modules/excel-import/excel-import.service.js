const crypto = require('node:crypto')
const XLSX = require('xlsx')
const products = require('../products/products.public')
const categories = require('../categories/categories.public')

const VALID_MODES = [
  'new_only',
  'update_only',
  'mixed'
]

const MAX_FILE_SIZE = 5 * 1024 * 1024
const PLAN_TTL = 10 * 60 * 1000
const pendingPlans = new Map()

const REQUIRED_HEADERS = [
  'nombre',
  'categoria',
  'precio',
  'descripcion'
]

function normalizeText(value) {
  if (value === undefined || value === null) return ''

  return String(value)
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
}

function normalizeComparison(value) {
  return normalizeText(value).toLowerCase()
}

function normalizeHeader(value) {
  return normalizeComparison(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '')
}

function createError(message, code = 'EXCEL_IMPORT_ERROR') {
  const error = new Error(message)
  error.code = code

  return error
}

function validateFile(buffer, filename) {
  if (!Buffer.isBuffer(buffer) && !(buffer instanceof Uint8Array)) {
    throw createError('El archivo Excel no es válido')
  }

  if (buffer.length === 0) {
    throw createError('El archivo Excel está vacío')
  }

  if (buffer.length > MAX_FILE_SIZE) {
    throw createError('El archivo supera el límite de 5 MB')
  }

  if (
    typeof filename !== 'string' ||
    !/\.(xlsx|xls)$/i.test(filename.trim())
  ) {
    throw createError('Solo se permiten archivos XLS y XLSX')
  }
}

function validateMode(mode) {
  if (!VALID_MODES.includes(mode)) {
    throw createError('La modalidad de importación no es válida')
  }
}

function parseWorkbook(buffer) {
  let workbook

  try {
    workbook = XLSX.read(buffer, {
      type: 'buffer',
      cellDates: false
    })
  } catch {
    throw createError('No se pudo leer el archivo Excel')
  }

  const firstSheet = workbook.SheetNames[0]

  if (!firstSheet) {
    throw createError('El archivo no contiene hojas de cálculo')
  }

  const sheet = workbook.Sheets[firstSheet]

  const rows = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: true,
    blankrows: false
  })

  if (!rows.length) {
    throw createError('La hoja de cálculo está vacía')
  }

  return rows
}

function resolveHeaders(headerRow, mode) {
  const aliases = {
    nombre: ['nombre', 'name', 'producto'],
    sku: ['sku', 'codigo', 'codigoproducto'],
    categoria: ['categoria', 'category'],
    precio: ['precio', 'price'],
    descripcion: ['descripcion', 'description']
  }

  const headers = {}

  headerRow.forEach((value, index) => {
    const normalized = normalizeHeader(value)

    for (const [field, accepted] of Object.entries(aliases)) {
      if (accepted.includes(normalized)) {
        if (headers[field] !== undefined) {
          throw createError(`La columna ${field} está repetida`)
        }

        headers[field] = index
      }
    }
  })

  for (const field of REQUIRED_HEADERS) {
    if (headers[field] === undefined) {
      throw createError(`Falta la columna obligatoria: ${field}`)
    }
  }

  if (
    mode === 'update_only' &&
    headers.sku === undefined
  ) {
    throw createError('La modalidad Actualizar existentes requiere una columna SKU')
  }

  return headers
}

function getCell(row, headers, field) {
  const index = headers[field]

  if (index === undefined) return ''

  return row[index] ?? ''
}

function parseNumber(value, field, rowNumber) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw createError(`Fila ${rowNumber}: ${field} no es válido`)
    }

    return value
  }

  let normalized = normalizeText(value)

  if (!normalized) return null

  normalized = normalized
    .replace(/\$/g, '')
    .replace(/\s/g, '')

  if (normalized.includes(',') && normalized.includes('.')) {
    normalized = normalized
      .replace(/\./g, '')
      .replace(',', '.')
  } else if (normalized.includes(',')) {
    normalized = normalized.replace(',', '.')
  }

  const number = Number(normalized)

  if (!Number.isFinite(number)) {
    throw createError(`Fila ${rowNumber}: ${field} no es válido`)
  }

  return number
}

function parsePrice(value, rowNumber) {
  const price = parseNumber(value, 'el precio', rowNumber)

  if (price === null) return null

  if (price < 0) {
    throw createError(`Fila ${rowNumber}: el precio no puede ser negativo`)
  }

  return price
}

function normalizeSku(value) {
  return normalizeText(value).toUpperCase()
}

function createCategoryMap() {
  const map = new Map()

  for (const category of categories.getActive()) {
    map.set(
      normalizeComparison(category.name),
      category
    )
  }

  return map
}

function createProductMaps() {
  const allProducts = products.getAll()

  const bySku = new Map()
  const byName = new Map()

  for (const product of allProducts) {
    if (product.sku) {
      bySku.set(
        normalizeSku(product.sku),
        product
      )
    }

    byName.set(
      normalizeComparison(product.name),
      product
    )
  }

  return { bySku, byName }
}

function getProductData(row, headers, mode, rowNumber, existing, categoryMap) {
  const name = normalizeText(getCell(row, headers, 'nombre'))
  const categoryName = normalizeText(getCell(row, headers, 'categoria'))
  const description = normalizeText(getCell(row, headers, 'descripcion'))

  const rawPrice = getCell(row, headers, 'precio')
  const price = parsePrice(rawPrice, rowNumber)

  const isUpdate = Boolean(existing)

  if (!isUpdate) {
    if (!name) {
      throw createError(`Fila ${rowNumber}: el nombre es obligatorio`)
    }

    if (!categoryName) {
      throw createError(`Fila ${rowNumber}: la categoría es obligatoria`)
    }

    if (price === null) {
      throw createError(`Fila ${rowNumber}: el precio es obligatorio para productos nuevos`)
    }
  }

  const data = {}

  if (name) {
    data.name = name
  }

  if (categoryName) {
    const category = categoryMap.get(
      normalizeComparison(categoryName)
    )

    if (!category) {
      throw createError(
        `Fila ${rowNumber}: la categoría "${categoryName}" no existe o está inactiva`
      )
    }

    data.categoryId = category.id
  }

  if (price !== null) {
    data.price = price
  }

  if (description) {
    data.description = description
  }

  if (!isUpdate && !description) {
    data.description = null
  }

  if (isUpdate && Object.keys(data).length === 0) {
    return null
  }

  return data
}

function getBefore(product) {
  return {
    name: product.name,
    categoryId: product.category_id,
    categoryName: categories.getById(product.category_id)?.name || null,
    price: Number(product.price),
    description: product.description || ''
  }
}

function getAfter(product, data, categoryMap) {
  const category = data.categoryId
    ? categories.getById(data.categoryId)
    : categoryMap.get(
      normalizeComparison(product.categoryName)
    )

  return {
    name: data.name ?? product.name,
    categoryId: data.categoryId ?? product.category_id,
    categoryName: category?.name || product.categoryName || null,
    price: data.price ?? Number(product.price),
    description: data.description ?? product.description ?? ''
  }
}

function analyze(buffer, mode, filename) {
  validateFile(buffer, filename)
  validateMode(mode)

  const rows = parseWorkbook(buffer)
  const headers = resolveHeaders(rows[0], mode)

  const categoryMap = createCategoryMap()
  const { bySku, byName } = createProductMaps()

  const seen = new Set()

  const newProducts = []
  const updates = []
  const omitted = []
  const errors = []
  const operations = []

  for (let index = 1; index < rows.length; index++) {
    const row = rows[index]
    const rowNumber = index + 1

    if (!row.some(value => normalizeText(value))) {
      continue
    }

    const name = normalizeText(
      getCell(row, headers, 'nombre')
    )

    const sku = normalizeSku(
      getCell(row, headers, 'sku')
    )

    let identity = null

    if (mode === 'new_only') {
      identity = name
        ? `name:${normalizeComparison(name)}`
        : null
    } else if (mode === 'update_only') {
      identity = sku
        ? `sku:${sku}`
        : null
    } else if (mode === 'mixed') {
      identity = sku
        ? `sku:${sku}`
        : name
          ? `name:${normalizeComparison(name)}`
          : null
    }

    if (!identity) {
      errors.push({
        row: rowNumber,
        message: mode === 'update_only'
          ? 'La fila no contiene SKU'
          : 'La fila no contiene nombre'
      })

      continue
    }

    if (seen.has(identity)) {
      omitted.push({
        row: rowNumber,
        name,
        sku: sku || null,
        reason: 'Fila duplicada dentro del archivo. Se conserva la primera aparición.'
      })

      continue
    }

    seen.add(identity)

    let existing = null

    // SOLO NUEVOS
    // Identifica productos existentes exclusivamente por nombre.
    if (mode === 'new_only') {
      existing = byName.get(
        normalizeComparison(name)
      ) || null

      if (existing) {
        omitted.push({
          row: rowNumber,
          name,
          sku: sku || null,
          reason: 'Ya existe un producto con ese nombre.'
        })

        continue
      }
    }

    // ACTUALIZAR EXISTENTES
    // Identifica productos exclusivamente por SKU.
    if (mode === 'update_only') {
      existing = bySku.get(sku) || null

      if (!existing) {
        omitted.push({
          row: rowNumber,
          name,
          sku,
          reason: 'No se encontró un producto con ese SKU.'
        })

        continue
      }
    }

    // MIXTO
    // Con SKU identifica por SKU.
    // Sin SKU identifica por nombre y crea solamente si no existe.
    if (mode === 'mixed') {
      if (sku) {
        existing = bySku.get(sku) || null

        if (!existing) {
          omitted.push({
            row: rowNumber,
            name,
            sku,
            reason: 'No se encontró un producto con ese SKU.'
          })

          continue
        }
      } else {
        existing = byName.get(
          normalizeComparison(name)
        ) || null

        if (existing) {
          omitted.push({
            row: rowNumber,
            name,
            reason: 'Ya existe un producto con ese nombre.'
          })

          continue
        }
      }
    }

    // Evita que una actualización cambie el nombre de un producto
    // por el nombre de otro producto existente.
    if (existing && name) {
      const productWithSameName = byName.get(
        normalizeComparison(name)
      )

      if (
        productWithSameName &&
        productWithSameName.id !== existing.id
      ) {
        omitted.push({
          row: rowNumber,
          name,
          sku: sku || null,
          reason: 'El nombre ya pertenece a otro producto existente.'
        })

        continue
      }
    }

    try {
      const data = getProductData(
        row,
        headers,
        mode,
        rowNumber,
        existing,
        categoryMap
      )

      if (!data) {
        omitted.push({
          row: rowNumber,
          name,
          sku: sku || null,
          reason: 'No hay datos nuevos para actualizar.'
        })

        continue
      }

      // ACTUALIZACIÓN
      if (existing) {
        const before = getBefore(existing)

        const after = {
          name: data.name ?? before.name,
          categoryId: data.categoryId ?? before.categoryId,
          categoryName: data.categoryId
            ? categories.getById(data.categoryId)?.name || null
            : before.categoryName,
          price: data.price ?? before.price,
          description: data.description ?? before.description
        }

        updates.push({
          row: rowNumber,
          id: existing.id,
          sku: existing.sku,
          before,
          after
        })

        operations.push({
          type: 'update',
          id: existing.id,
          data
        })

        continue
      }

      // PRODUCTO NUEVO
      const category = categories.getById(data.categoryId)

      const after = {
        name: data.name,
        categoryId: data.categoryId,
        categoryName: category?.name || null,
        price: data.price,
        description: data.description || ''
      }

      newProducts.push({
        row: rowNumber,
        after
      })

      operations.push({
        type: 'create',
        data
      })
    } catch (error) {
      errors.push({
        row: rowNumber,
        message: error.message
      })
    }
  }

  return {
    mode,
    newProducts,
    updates,
    omitted,
    errors,
    operations,
    summary: {
      newProducts: newProducts.length,
      updates: updates.length,
      omitted: omitted.length,
      errors: errors.length,
      operations: operations.length
    }
  }
}


function preview(buffer, mode, filename) {
  const result = analyze(buffer, mode, filename)

  return {
    mode: result.mode,
    canExecute: result.errors.length === 0,
    newProducts: result.newProducts,
    updates: result.updates,
    omitted: result.omitted,
    errors: result.errors,
    summary: result.summary
  }
}

function cleanExpiredPlans() {
  const now = Date.now()

  for (const [token, plan] of pendingPlans) {
    if (plan.expiresAt <= now) {
      pendingPlans.delete(token)
    }
  }
}

function prepare(buffer, mode, filename) {
  cleanExpiredPlans()

  const result = analyze(buffer, mode, filename)
  let token = null

  if (result.errors.length === 0) {
    token = crypto.randomUUID()

    pendingPlans.set(token, {
      result,
      expiresAt: Date.now() + PLAN_TTL
    })
  }

  return {
    mode: result.mode,
    canExecute: result.errors.length === 0,
    token,
    newProducts: result.newProducts,
    updates: result.updates,
    omitted: result.omitted,
    errors: result.errors,
    summary: result.summary
  }
}

function executeAnalysis(result) {
  if (result.errors.length > 0) {
    const error = createError(
      'La importación fue cancelada porque existen errores de validación',
      'EXCEL_IMPORT_VALIDATION_FAILED'
    )

    error.details = {
      newProducts: result.newProducts,
      updates: result.updates,
      omitted: result.omitted,
      errors: result.errors,
      summary: result.summary
    }

    throw error
  }

  const imported = result.operations.length
    ? products.importBatch(result.operations)
    : []

  const created = []
  const updated = []

  imported.forEach((product, index) => {
    const operation = result.operations[index]

    if (operation.type === 'create') {
      created.push(product)
    } else {
      updated.push(product)
    }
  })

  return {
    executed: true,
    created,
    updated,
    omitted: result.omitted,
    summary: {
      newProducts: created.length,
      updates: updated.length,
      omitted: result.omitted.length,
      errors: 0,
      operations: imported.length
    }
  }
}

function execute(buffer, mode, filename) {
  const result = analyze(buffer, mode, filename)

  return executeAnalysis(result)
}

function executePrepared(token) {
  cleanExpiredPlans()

  const plan = pendingPlans.get(token)

  if (!plan) {
    throw createError(
      'La vista previa expiró o ya fue utilizada. Volvé a cargar el archivo.',
      'EXCEL_IMPORT_PLAN_EXPIRED'
    )
  }

  pendingPlans.delete(token)

  return executeAnalysis(plan.result)
}

function initialize() {
  cleanExpiredPlans()
}

module.exports = {
  initialize,
  preview,
  prepare,
  execute,
  executePrepared
}
