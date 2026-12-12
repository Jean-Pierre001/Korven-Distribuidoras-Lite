
const multer = require('multer')

const MAX_FILE_SIZE = 5 * 1024 * 1024

const parser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
    fields: 2,
    parts: 3,
    fieldSize: 16 * 1024
  },
  fileFilter(req, file, callback) {
    if (!/\.(xlsx|xls)$/i.test(file.originalname)) {
      return callback(
        new Error('Solo se permiten archivos XLS y XLSX')
      )
    }

    callback(null, true)
  }
}).single('file')

function uploadExcel(req, res, next) {
  parser(req, res, error => {
    if (error) {
      req.uploadError = error.code === 'LIMIT_FILE_SIZE'
        ? 'El archivo supera el límite de 5 MB.'
        : error.message
    }

    next()
  })
}

module.exports = uploadExcel
