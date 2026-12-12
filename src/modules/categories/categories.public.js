
const service = require('./categories.service')

module.exports = {
  initialize: service.initialize,
  getAll: service.getAll,
  getActive: service.getActive,
  getById: service.getById,
  create: service.create,
  update: service.update,
  setActive: service.setActive
}
