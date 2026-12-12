
const categoriesApi = require('../../../modules/categories/categories.public')
const audit = require('../../../infrastructure/audit/audit')
const adminView = require('../admin.view')

function list(req, res) {
  const q = typeof req.query.q === 'string'
    ? req.query.q.trim().slice(0, 100)
    : ''

  const categories = categoriesApi.getAll()
    .filter(category => {
      if (!q) return true

      return category.name.toLowerCase().includes(q.toLowerCase())
    })
    .map(category => ({
      ...category,
      isActive: Boolean(category.is_active)
    }))

  return adminView.render(req, res, 'admin/categories/index', {
    pageTitle: 'Categorías',
    activeSection: 'categories',
    breadcrumb: ['Catálogo', 'Categorías'],
    categories,
    total: categories.length,
    searchValue: q
  })
}

function createPage(req, res) {
  return adminView.render(req, res, 'admin/categories/form', {
    pageTitle: 'Nueva categoría',
    activeSection: 'categories',
    breadcrumb: ['Catálogo', 'Categorías', 'Nueva categoría'],
    formAction: '/admin/categories',
    formMethod: 'POST',
    error: null,
    category: {
      name: '',
      description: '',
      sort_order: ''
    }
  })
}

function editPage(req, res) {
  const id = Number.parseInt(req.params.id, 10)
  const category = categoriesApi.getById(id)

  if (!category) {
    req.session.flash = {
      type: 'error',
      message: 'La categoría solicitada no existe.'
    }

    return res.redirect('/admin/categories')
  }

  return adminView.render(req, res, 'admin/categories/form', {
    pageTitle: 'Editar categoría',
    activeSection: 'categories',
    breadcrumb: ['Catálogo', 'Categorías', 'Editar'],
    formAction: `/admin/categories/${id}`,
    formMethod: 'POST',
    error: null,
    category
  })
}

function create(req, res) {
  try {
    const category = categoriesApi.create({
      name: req.body.name,
      description: req.body.description,
      sortOrder: req.body.sort_order
    })

    audit.log({
      userId: req.session.user.id,
      actorType: 'admin',
      action: 'categories.created',
      entity: 'category',
      entityId: category.id,
      details: {
        name: category.name
      },
      requestId: req.id
    })

    req.session.flash = {
      type: 'success',
      message: `La categoría "${category.name}" fue creada correctamente.`
    }

    return res.redirect('/admin/categories')
  } catch (error) {
    const messages = {
      CATEGORY_NAME_REQUIRED: 'El nombre de la categoría es obligatorio.',
      CATEGORY_NAME_ALREADY_EXISTS: 'Ya existe una categoría con ese nombre.',
      CATEGORY_DESCRIPTION_INVALID: 'La descripción no es válida.',
      CATEGORY_SORT_ORDER_INVALID: 'El orden debe ser un número entero igual o mayor que cero.'
    }

    return adminView.render(req, res, 'admin/categories/form', {
      pageTitle: 'Nueva categoría',
      activeSection: 'categories',
      breadcrumb: ['Catálogo', 'Categorías', 'Nueva categoría'],
      formAction: '/admin/categories',
      formMethod: 'POST',
      category: req.body,
      error: messages[error.code] || 'No se pudo crear la categoría.'
    }, 400)
  }
}

function update(req, res) {
  const id = Number.parseInt(req.params.id, 10)

  try {
    const category = categoriesApi.update(id, {
      name: req.body.name,
      description: req.body.description,
      sortOrder: req.body.sort_order
    })

    audit.log({
      userId: req.session.user.id,
      actorType: 'admin',
      action: 'categories.updated',
      entity: 'category',
      entityId: id,
      details: {
        name: category.name
      },
      requestId: req.id
    })

    req.session.flash = {
      type: 'success',
      message: `La categoría "${category.name}" fue actualizada correctamente.`
    }

    return res.redirect('/admin/categories')
  } catch (error) {
    const messages = {
      CATEGORY_NOT_FOUND: 'La categoría solicitada no existe.',
      CATEGORY_NAME_REQUIRED: 'El nombre de la categoría es obligatorio.',
      CATEGORY_NAME_ALREADY_EXISTS: 'Ya existe una categoría con ese nombre.',
      CATEGORY_DESCRIPTION_INVALID: 'La descripción no es válida.',
      CATEGORY_SORT_ORDER_INVALID: 'El orden debe ser un número entero igual o mayor que cero.'
    }

    const category = categoriesApi.getById(id)

    return adminView.render(req, res, 'admin/categories/form', {
      pageTitle: 'Editar categoría',
      activeSection: 'categories',
      breadcrumb: ['Catálogo', 'Categorías', 'Editar'],
      formAction: `/admin/categories/${id}`,
      formMethod: 'POST',
      category: {
        ...(category || {}),
        ...req.body
      },
      error: messages[error.code] || 'No se pudo actualizar la categoría.'
    }, 400)
  }
}

function setActive(req, res) {
  const id = Number.parseInt(req.params.id, 10)
  const active = req.body.active === '1'

  try {
    const category = categoriesApi.setActive(id, active)

    audit.log({
      userId: req.session.user.id,
      actorType: 'admin',
      action: 'categories.active.changed',
      entity: 'category',
      entityId: id,
      details: {
        active
      },
      requestId: req.id
    })

    req.session.flash = {
      type: 'success',
      message: `La categoría "${category.name}" ahora está ${active ? 'activa' : 'inactiva'}.`
    }
  } catch (error) {
    req.session.flash = {
      type: 'error',
      message: error.code === 'CATEGORY_NOT_FOUND'
        ? 'La categoría solicitada no existe.'
        : 'No se pudo cambiar el estado de la categoría.'
    }
  }

  return res.redirect('/admin/categories')
}

module.exports = {
  list,
  createPage,
  editPage,
  create,
  update,
  setActive
}
