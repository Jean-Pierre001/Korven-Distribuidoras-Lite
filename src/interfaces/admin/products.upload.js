const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const multer = require('multer')

const uploadDirectory = path.join(process.cwd(), 'public', 'images', 'products')
const MAX_FILE_SIZE = 5 * 1024 * 1024
const EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp'
}

fs.mkdirSync(uploadDirectory, { recursive: true })

const parser = multer({
  storage: multer.diskStorage({
    destination(req, file, callback) {
      callback(null, uploadDirectory)
    },
    filename(req, file, callback) {
      callback(null, crypto.randomUUID() + EXTENSIONS[file.mimetype])
    }
  }),
  limits: { fileSize: MAX_FILE_SIZE, files: 1, fields: 16, parts: 18, fieldSize: 16 * 1024 },
  fileFilter(req, file, callback) {
    if (!EXTENSIONS[file.mimetype]) {
      return callback(new Error('La imagen debe ser JPG, PNG o WebP.'))
    }

    callback(null, true)
  }
}).single('image')

function matchesImageSignature(filePath, mimeType) {
  const buffer = fs.readFileSync(filePath)

  if (mimeType === 'image/jpeg') {
    return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff
  }

  if (mimeType === 'image/png') {
    return buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  }

  if (mimeType === 'image/webp') {
    return buffer.length > 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
  }

  return false
}

function productUpload(req, res, next) {
  parser(req, res, error => {
    if (error) {
      req.productUploadError = error.code === 'LIMIT_FILE_SIZE'
        ? 'La imagen puede pesar hasta 5 MB.'
        : error.message
      return next()
    }

    if (req.file && !matchesImageSignature(req.file.path, req.file.mimetype)) {
      fs.unlinkSync(req.file.path)
      req.file = undefined
      req.productUploadError = 'El archivo seleccionado no contiene una imagen válida.'
    }

    next()
  })
}

module.exports = productUpload
