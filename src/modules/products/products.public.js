const service = require('./products.service')

module.exports = {
  initialize: service.initialize,
  getAll: service.getAll,
  getActive: service.getActive,
  getById: service.getById,
  getByCategory: service.getByCategory,
  create: service.create,
  update: service.update,
  importBatch: service.importBatch,
  setActive: service.setActive
}