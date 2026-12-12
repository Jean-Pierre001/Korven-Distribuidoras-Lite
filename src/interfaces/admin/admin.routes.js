const express = require('express')

const authController = require('./controllers/auth.controller')
const productsController = require('./controllers/products.controller')
const categoriesController = require('./controllers/categories.controller')
const settingsController = require('./controllers/settings.controller')
const excelImportController = require('./controllers/excel-import.controller')

const adminMiddleware = require('./admin.middleware')
const excelImportUpload = require('./excel-import.upload')
const productUpload = require('./products.upload')

const router = express.Router()

router.get('/admin/login', authController.loginPage)
router.post('/admin/login', authController.login)

router.post(
  '/admin/products',
  adminMiddleware.requireAdmin,
  adminMiddleware.ensureCsrfToken,
  productUpload,
  adminMiddleware.verifyCsrfToken,
  adminMiddleware.shareAdminData,
  productsController.create
)

router.post(
  '/admin/products/:id',
  adminMiddleware.requireAdmin,
  adminMiddleware.ensureCsrfToken,
  productUpload,
  adminMiddleware.verifyCsrfToken,
  adminMiddleware.shareAdminData,
  productsController.update
)

router.post(
  '/admin/settings',
  adminMiddleware.requireAdmin,
  adminMiddleware.ensureCsrfToken,
  require('./settings.upload'),
  adminMiddleware.verifyCsrfToken,
  adminMiddleware.shareAdminData,
  settingsController.update
)

router.post(
  '/admin/excel-import/preview',
  adminMiddleware.requireAdmin,
  adminMiddleware.ensureCsrfToken,
  excelImportUpload,
  adminMiddleware.verifyCsrfToken,
  adminMiddleware.shareAdminData,
  excelImportController.preview
)

router.use(
  '/admin',
  adminMiddleware.requireAdmin,
  adminMiddleware.ensureCsrfToken,
  adminMiddleware.verifyCsrfToken,
  adminMiddleware.shareAdminData
)

router.get('/admin', (req, res) => res.redirect('/admin/products'))
router.post('/admin/logout', authController.logout)

router.get('/admin/products', productsController.list)
router.get('/admin/products/new', productsController.createPage)
router.get('/admin/products/:id/edit', productsController.editPage)
router.post('/admin/products/:id/active', productsController.setActive)

router.get('/admin/categories', categoriesController.list)
router.get('/admin/categories/new', categoriesController.createPage)
router.post('/admin/categories', categoriesController.create)
router.get('/admin/categories/:id/edit', categoriesController.editPage)
router.post('/admin/categories/:id', categoriesController.update)
router.post('/admin/categories/:id/active', categoriesController.setActive)

router.get('/admin/excel-import', excelImportController.index)
router.post('/admin/excel-import/execute', excelImportController.execute)

router.get('/admin/settings', settingsController.index)

module.exports = router