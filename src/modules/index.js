// app.js es el único archivo que registra y conoce todos los módulos.
module.exports = [
  require('./auth/auth.public'),
  require('./categories/categories.public'),
  require('./products/products.public'),
  require('./excel-import/excel-import.public'),
  require('./settings/settings.public')
]
