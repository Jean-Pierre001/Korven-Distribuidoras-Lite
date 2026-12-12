
const service = require('./settings.service')

module.exports = {
  initialize: service.initialize,
  getAll: service.getAll,
  getPublicSettings: service.getPublicSettings,
  update: service.update
}
