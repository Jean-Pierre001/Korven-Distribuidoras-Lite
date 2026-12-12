
const excelImportApi = require('../../../modules/excel-import/excel-import.public')
const audit = require('../../../infrastructure/audit/audit')
const adminView = require('../admin.view')

function render(req, res, options = {}, status = 200) {
  return adminView.render(req, res, 'admin/excel-import/index', {
    pageTitle: 'Importar Excel',
    activeSection: 'excel-import',
    breadcrumb: ['Catálogo', 'Importar Excel'],
    preview: null,
    token: null,
    filename: '',
    error: null,
    ...options
  }, status)
}

function index(req, res) {
  return render(req, res)
}

function preview(req, res) {
  if (req.uploadError) {
    return render(req, res, {
      error: req.uploadError
    }, 400)
  }

  if (!req.file) {
    return render(req, res, {
      error: 'Seleccioná un archivo Excel para continuar.'
    }, 400)
  }

  try {
    const result = excelImportApi.prepare(
      req.file.buffer,
      req.body.mode,
      req.file.originalname
    )

    return render(req, res, {
      preview: result,
      token: result.token,
      filename: req.file.originalname
    })
  } catch (error) {
    return render(req, res, {
      error: error.message || 'No se pudo analizar el archivo.'
    }, 400)
  }
}

function execute(req, res) {
  try {
    const result = excelImportApi.executePrepared(req.body.token)

    audit.log({
      userId: req.session.user.id,
      actorType: 'admin',
      action: 'excel_import.executed',
      entity: 'excel_import',
      entityId: null,
      details: {
        created: result.summary.newProducts,
        updated: result.summary.updates,
        omitted: result.summary.omitted
      },
      requestId: req.id
    })

    req.session.flash = {
      type: 'success',
      message: `Importación completada: ${result.summary.newProducts} creados, ${result.summary.updates} actualizados y ${result.summary.omitted} omitidos.`
    }
  } catch (error) {
    req.session.flash = {
      type: 'error',
      message: error.message || 'No se pudo ejecutar la importación.'
    }
  }

  return res.redirect('/admin/excel-import')
}

module.exports = {
  index,
  preview,
  execute
}
