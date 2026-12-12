const SKU_CONFIG = {
  prefix: 'KRV',
  separator: '-',
  padding: 6
}

function generate(id) {
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new Error('No se puede generar un SKU para el producto indicado')
  }

  const number = String(id).padStart(SKU_CONFIG.padding, '0')

  return `${SKU_CONFIG.prefix}${SKU_CONFIG.separator}${number}`
}

module.exports = {
  generate
}
