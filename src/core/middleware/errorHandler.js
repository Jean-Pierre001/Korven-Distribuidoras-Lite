const logger = require('../../infrastructure/logger/logger')

module.exports = (error, req, res, next) => {
  const status = error.status || error.statusCode || 500

  logger.error({
    err: error,
    requestId: req.id,
    method: req.method,
    path: req.originalUrl.split('?')[0],
    statusCode: status
  }, 'Error durante una solicitud')

  if (res.headersSent) {
    return next(error)
  }

  res.status(status).render('errors/500', {
    title: 'Error del servidor',
    message: process.env.NODE_ENV === 'development'
      ? error.message
      : 'Ocurrió un error inesperado'
  })
}