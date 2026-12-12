const express = require('express')
const path = require('path')

const config = require('./core/config/config')
const database = require('./core/database/database')

const logger = require('./infrastructure/logger/logger')
const httpLogger = require('./infrastructure/logger/httpLogger')
const audit = require('./infrastructure/audit/audit')

const modules = require('./modules')
const interfaces = require('./interfaces')

const notFound = require('./core/middleware/notFound')
const errorHandler = require('./core/middleware/errorHandler')

const app = express()

app.set('view engine', 'ejs')
app.set('views', path.join(__dirname, '../public/views'))

// Middlewares generales.
app.use(express.urlencoded({ extended: false }))
app.use(express.json())

// Archivos estáticos.
app.use('/assets', express.static(path.join(__dirname, '../public')))

// Registro de solicitudes HTTP.
app.use(httpLogger)

// AUTH proporciona el middleware de sesión.
const auth = modules.find(currentModule => currentModule.middleware)

if (auth) {
  app.use(auth.middleware)
}

// Las interfaces son responsables de las rutas HTTP.
for (const currentInterface of interfaces) {
  app.use(currentInterface.routes)
}

app.use(notFound)
app.use(errorHandler)

if (require.main === module) {
  try {
    database.connect()
    audit.initialize()

    for (const currentModule of modules) {
      if (currentModule.initialize) {
        currentModule.initialize()
      }
    }

    const server = app.listen(config.port, () => {
      logger.info({
        port: config.port,
        environment: config.environment
      }, 'Korven Distribuidoras iniciado')
    })

    server.on('error', error => {
      logger.fatal({ err: error }, 'No se pudo iniciar el servidor')
      process.exit(1)
    })

    process.on('SIGTERM', () => {
      logger.info('Señal SIGTERM recibida')

      server.close(() => {
        database.close()
        logger.info('Servidor detenido correctamente')
        process.exit(0)
      })
    })

    process.on('SIGINT', () => {
      logger.info('Señal SIGINT recibida')

      server.close(() => {
        database.close()
        logger.info('Servidor detenido correctamente')
        process.exit(0)
      })
    })
  } catch (error) {
    logger.fatal({ err: error }, 'Error durante la inicialización')
    database.close()
    process.exit(1)
  }
}

module.exports = app