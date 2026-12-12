const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const multer = require('multer')

const uploadDirectory = path.join(process.cwd(), 'public', 'images', 'settings')
const MAX_FILE_SIZE = 5 * 1024 * 1024
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

fs.mkdirSync(uploadDirectory, { recursive: true })

const storage = multer.diskStorage({
  destination(req, file, callback) {
    callback(null, uploadDirectory)
  },
  filename(req, file, callback) {
    const extension = path.extname(file.originalname).toLowerCase()
    callback(null, `${crypto.randomUUID()}${extension}`)
  }
})

const parser = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 2,
    fields: 16,
    parts: 20,
    fieldSize: 16 * 1024
  },
  fileFilter(req, file, callback) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return callback(new Error('Solo se permiten imágenes JPG, PNG o WebP'))
    }

    callback(null, true)
  }
}).fields([
  { name: 'logo', maxCount: 1 },
  { name: 'banner', maxCount: 1 }
])

function settingsUpload(req, res, next) {
  parser(req, res, error => {
    if (error) {
      req.settingsUploadError = error.code === 'LIMIT_FILE_SIZE'
        ? 'Cada imagen puede pesar hasta 5 MB.'
        : error.message
    }

    next()
  })
}

module.exports = settingsUpload