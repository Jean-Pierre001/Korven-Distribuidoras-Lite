const crypto = require('crypto')

function createCsrfToken() {
  return crypto.randomBytes(32).toString('hex')
}

function isValidCsrfToken(submitted, original) {
  if (typeof submitted !== 'string' || typeof original !== 'string') {
    return false
  }

  const submittedBuffer = Buffer.from(submitted)
  const originalBuffer = Buffer.from(original)

  return submittedBuffer.length === originalBuffer.length &&
    crypto.timingSafeEqual(submittedBuffer, originalBuffer)
}

module.exports = {
  createCsrfToken,
  isValidCsrfToken
}