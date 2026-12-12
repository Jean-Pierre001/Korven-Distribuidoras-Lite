
const fs = require('node:fs')
const path = require('node:path')
const productsApi = require('../../../modules/products/products.public')
const categoriesApi = require('../../../modules/categories/categories.public')
const audit = require('../../../infrastructure/audit/audit')
const adminView = require('../admin.view')

const PAGE_SIZE = 10

function readFilters(source) {
  const q = typeof source.q === 'string' ? source.q.trim().slice(0, 100) : ''
  const category = Number.parseInt(source.category, 10)
  const page = Number.parseInt(source.page, 10)

  return {
    q,
    category: Number.isInteger(category) && category > 0 ? category : null,
    page: Number.isInteger(page) && page > 0 ? page : 1
  }
}

function buildQuery(filters, overrides = {}) {
  const merged = { ...filters, ...overrides }
  const params = new URLSearchParams()

  if (merged.q) params.set('q', merged.q)
  if (merged.category) params.set('category', String(merged.category))
  if (merged.page > 1) params.set('page', String(merged.page))

  const query = params.toString()

  return query ? `?${query}` : ''
}

function buildPageItems(filters, currentPage, totalPages) {
  const numbers = new Set([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1
  ])

  const sorted = [...numbers]
    .filter(number => number >= 1 && number <= totalPages)
    .sort((a, b) => a - b)

  const items = []
  let previous = 0

  for (const number of sorted) {
    if (previous && number - previous > 1) {
      items.push({ isEllipsis: true })
    }

    items.push({
      label: number,
      href: `/admin/products${buildQuery(filters, { page: number })}`,
      isCurrent: number === currentPage
    })

    previous = number
  }

  return items
}

function formatPrice(value) {
  return '$' + Number(value).toLocaleString('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  })
}

function getActiveCategories() {
  return categoriesApi.getAll()
    .filter(category => Boolean(category.is_active))
}

function getFormProduct(product = {}) {
  return {
    id: product.id || null,
    sku: product.sku || '',
    name: product.name || '',
    description: product.description || '',
    category_id: product.category_id || '',
    price: product.price ?? '',
    sort_order: product.sort_order ?? 0,
    image_path: product.image_path || ''
  }
}

function renderForm(req, res, options, status = 200) {
  return adminView.render(req, res, 'admin/products/form', {
    activeSection: 'products',
    categories: getActiveCategories(),
    error: null,
    ...options
  }, status)
}

function matchesFilters(product, filters) {
  if (
    filters.category &&
    Number(product.category_id) !== filters.category
  ) {
    return false
  }

  if (filters.q) {
    const needle = filters.q.toLowerCase()
    const name = String(product.name).toLowerCase()
    const sku = String(product.sku).toLowerCase()

    if (!name.includes(needle) && !sku.includes(needle)) {
      return false
    }
  }

  return true
}

function list(req, res) {
  const filters = readFilters(req.query)
  const categories = categoriesApi.getAll()

  const categoryNames = new Map(
    categories.map(category => [category.id, category.name])
  )

  const filtered = productsApi.getAll()
    .filter(product => matchesFilters(product, filters))

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const page = Math.min(filters.page, totalPages)
  const start = (page - 1) * PAGE_SIZE

  const rows = filtered.slice(start, start + PAGE_SIZE).map(product => ({
    id: product.id,
    sku: product.sku,
    name: product.name,
    initial: String(product.name).charAt(0).toUpperCase(),
    imagePath: product.image_path || '',
    categoryName: categoryNames.get(product.category_id) || 'Sin categoría',
    priceLabel: formatPrice(product.price),
    isActive: Boolean(product.is_active)
  }))

  const currentFilters = { ...filters, page }
  return adminView.render(req, res, 'admin/products/index', {
    pageTitle: 'Productos',
    activeSection: 'products',
    breadcrumb: ['Catálogo', 'Productos'],
    filters: currentFilters,
    categories,
    rows,
    total,
    from: total === 0 ? 0 : start + 1,
    to: Math.min(start + PAGE_SIZE, total),
    page,
    totalPages,
    pageItems: buildPageItems(currentFilters, page, totalPages),
    prevHref: page > 1
      ? `/admin/products${buildQuery(currentFilters, { page: page - 1 })}`
      : null,
    nextHref: page < totalPages
      ? `/admin/products${buildQuery(currentFilters, { page: page + 1 })}`
      : null,
    returnQuery: buildQuery(currentFilters)
  })
}

function createPage(req, res) {
  return renderForm(req, res, {
    pageTitle: 'Nuevo producto',
    breadcrumb: ['Catálogo', 'Productos', 'Nuevo producto'],
    formAction: '/admin/products',
    formMethod: 'POST',
    formMode: 'create',
    product: getFormProduct()
  })
}

function editPage(req, res) {
  const id = Number.parseInt(req.params.id, 10)
  if (!Number.isSafeInteger(id) || id <= 0) {
    req.session.flash = {
      type: 'error',
      message: 'El identificador del producto no es válido.'
    }

    return res.redirect('/admin/products')
  }

  const product = productsApi.getById(id)

  if (!product) {
    req.session.flash = {
      type: 'error',
      message: 'El producto solicitado no existe.'
    }

    return res.redirect('/admin/products')
  }

  return renderForm(req, res, {
    pageTitle: 'Editar producto',
    breadcrumb: ['Catálogo', 'Productos', 'Editar'],
    formAction: `/admin/products/${id}`,
    formMethod: 'POST',
    formMode: 'edit',
    product: getFormProduct(product)
  })
}

function getProductData(body, reqFile = null) {
  return {
    name: body.name,
    description: body.description,
    categoryId: Number(body.category_id),
    price: body.price === '' ? NaN : Number(body.price),
    sortOrder: body.sort_order === '' ? 0 : Number(body.sort_order),
    ...(body.remove_image === '1' ? { imagePath: null } : {}),
    ...(reqFile ? { imagePath: '/images/products/' + path.basename(reqFile.filename) } : {})
  }
}

function removeProductImage(imagePath) {
  if (typeof imagePath !== 'string' || !imagePath.startsWith('/images/products/')) return
  const filename = path.basename(imagePath)
  const filePath = path.join(process.cwd(), 'public', 'images', 'products', filename)
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath)
}

function writeAudit(entry, req) {
  try {
    audit.log(entry)
  } catch (error) {
    req.log?.error({ err: error }, 'No se pudo registrar la auditoría del producto')
  }
}

function getProductErrorMessage(error) {
  return error.message || 'No se pudo guardar el producto.'
}

function create(req, res) {
  try {
    if (req.productUploadError) throw new Error(req.productUploadError)
    const product = productsApi.create(getProductData(req.body, req.file))

    writeAudit({
      userId: req.session.user.id,
      actorType: 'admin',
      action: 'products.created',
      entity: 'product',
      entityId: product.id,
      details: {
        name: product.name,
        sku: product.sku
      },
      requestId: req.id
    }, req)

    req.session.flash = {
      type: 'success',
      message: `El producto "${product.name}" fue creado correctamente.`
    }

    return res.redirect('/admin/products')
  } catch (error) {
    if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path)
    return renderForm(req, res, {
      pageTitle: 'Nuevo producto',
      breadcrumb: ['Catálogo', 'Productos', 'Nuevo producto'],
      formAction: '/admin/products',
      formMethod: 'POST',
      formMode: 'create',
      product: getFormProduct(req.body),
      error: getProductErrorMessage(error)
    }, 400)
  }
}

function update(req, res) {
  const id = Number.parseInt(req.params.id, 10)

  if (!Number.isSafeInteger(id) || id <= 0) {
    req.session.flash = {
      type: 'error',
      message: 'El identificador del producto no es válido.'
    }

    return res.redirect('/admin/products')
  }

  const current = productsApi.getById(id)
  if (!current) {
    req.session.flash = { type: 'error', message: 'El producto solicitado no existe.' }
    return res.redirect('/admin/products')
  }

  try {
    if (req.productUploadError) throw new Error(req.productUploadError)
    const product = productsApi.update(id, getProductData(req.body, req.file))
    if (req.file || req.body.remove_image === '1') removeProductImage(current.image_path)

    writeAudit({
      userId: req.session.user.id,
      actorType: 'admin',
      action: 'products.updated',
      entity: 'product',
      entityId: id,
      details: {
        name: product.name,
        sku: product.sku
      },
      requestId: req.id
    }, req)

    req.session.flash = {
      type: 'success',
      message: `El producto "${product.name}" fue actualizado correctamente.`
    }

    return res.redirect('/admin/products')
  } catch (error) {
    if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path)

    if (!current) {
      req.session.flash = {
        type: 'error',
        message: 'El producto solicitado no existe.'
      }

      return res.redirect('/admin/products')
    }

    return renderForm(req, res, {
      pageTitle: 'Editar producto',
      breadcrumb: ['Catálogo', 'Productos', 'Editar'],
      formAction: `/admin/products/${id}`,
      formMethod: 'POST',
      formMode: 'edit',
      product: getFormProduct({
        ...current,
        ...req.body,
        category_id: req.body.category_id
      }),
      error: getProductErrorMessage(error)
        }, 400)
  }
}

function getReturnUrl(req) {
  const params = new URLSearchParams(
    String(req.body.returnTo || '').replace(/^\?/, '')
  )

  return `/admin/products${buildQuery(readFilters(Object.fromEntries(params)))}`
}

function setActive(req, res) {
  const id = Number.parseInt(req.params.id, 10)
  const active = req.body.active === '1'

  try {
    const product = productsApi.setActive(id, active)

    writeAudit({
      userId: req.session.user.id,
      actorType: 'admin',
      action: 'products.active.changed',
      entity: 'product',
      entityId: id,
      details: { active },
      requestId: req.id
    }, req)

    req.session.flash = {
      type: 'success',
      message: `"${product.name}" ahora está ${active ? 'visible' : 'oculto'} en el catálogo.`
    }
  } catch (error) {
    req.session.flash = {
      type: 'error',
      message: error.message || 'No se pudo cambiar el estado del producto.'
    }
  }

  return res.redirect(getReturnUrl(req))
}

module.exports = {
  list,
  createPage,
  editPage,
  create,
  update,
  setActive
}
