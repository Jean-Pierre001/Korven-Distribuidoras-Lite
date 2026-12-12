const pinoHttp = require('pino-http')
const logger = require('./logger')
const { randomUUID } = require('crypto')

module.exports = pinoHttp({
  logger,
  genReqId: () => randomUUID(),

  autoLogging: {
    ignore: req => /\.(css|js|png|jpg|jpeg|svg|ico|webp|woff2?)($|\?)/i.test(req.url)
  },

  customProps: req => ({
    requestId: req.id
  }),

  customLogLevel: (req, res, error) => {
    if (error || res.statusCode >= 500) return 'error'
    if (res.statusCode >= 400) return 'warn'
    return 'info'
  },

  customSuccessMessage: (req, res) =>
    `${req.method} ${req.url.split('?')[0]} completado`,

  customErrorMessage: (req, res) =>
    `${req.method} ${req.url.split('?')[0]} falló`,

  serializers: {
    req: req => ({
      method: req.method,
      url: req.url.split('?')[0]
    }),
    res: res => ({
      statusCode: res.statusCode
    })
  }
})