const { before, after, test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const tempDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), 'korven-settings-')
)

process.env.DATABASE_PATH = path.join(tempDirectory, 'test.sqlite')

const database = require('../../src/core/database/database')
const settings = require('../../src/modules/settings/settings.public')

before(() => {
  database.connect()
  settings.initialize()
})

after(() => {
  database.close()
  fs.rmSync(tempDirectory, { recursive: true, force: true })
})

test('SETTINGS: configuración comercial del catálogo', async t => {
  await t.test('crea la configuración predeterminada reducida', () => {
    const result = settings.getAll()

    assert.ok(result)
    assert.equal(result.id, 1)
    assert.equal(result.business_name, '')
    assert.equal(result.whatsapp, '')
    assert.equal(result.primary_color, '#FFFFFF')
    assert.equal(result.secondary_color, '#343942')
    assert.equal(result.accent_color, '#2563EB')
    assert.equal(result.order_mode, undefined)
    assert.equal(result.order_expiration_days, undefined)
  })

  await t.test('actualiza nombre, WhatsApp, presentación e identidad visual', () => {
    const result = settings.update({
      businessName: '  Mercado  del Centro ',
      whatsapp: '5492991234567',
      description: ' Catálogo comercial ',
      primaryColor: '#ffffff',
      secondaryColor: '#202329',
      accentColor: '#2563eb'
    })

    assert.equal(result.business_name, 'Mercado del Centro')
    assert.equal(result.phone, '5492991234567')
    assert.equal(result.whatsapp, '5492991234567')
    assert.equal(result.description, 'Catálogo comercial')
    assert.equal(result.primary_color, '#FFFFFF')
    assert.equal(result.secondary_color, '#202329')
    assert.equal(result.accent_color, '#2563EB')
  })

  await t.test('mantiene los campos no modificados', () => {
    const beforeUpdate = settings.getAll()
    const result = settings.update({ description: 'Nueva presentación' })

    assert.equal(result.business_name, beforeUpdate.business_name)
    assert.equal(result.whatsapp, beforeUpdate.whatsapp)
    assert.equal(result.logo_path, beforeUpdate.logo_path)
    assert.equal(result.description, 'Nueva presentación')
  })

  await t.test('expone únicamente datos comerciales del catálogo', () => {
    const result = settings.getPublicSettings()

    assert.equal(result.business_name, 'Mercado del Centro')
    assert.equal(result.whatsapp, '5492991234567')
    assert.equal(result.order_mode, undefined)
    assert.equal(result.order_whatsapp, undefined)
    assert.equal(result.order_expiration_days, undefined)
  })

  await t.test('rechaza nombre comercial vacío', () => {
    assert.throws(
      () => settings.update({ businessName: '   ' }),
      error => error.code === 'SETTINGS_BUSINESS_NAME_REQUIRED'
    )
  })

  await t.test('rechaza números de WhatsApp inválidos', () => {
    assert.throws(
      () => settings.update({ whatsapp: '123' }),
      error => error.code === 'SETTINGS_WHATSAPP_INVALID'
    )
  })

  await t.test('rechaza colores inválidos sin modificar los datos', () => {
    const beforeUpdate = settings.getAll()

    assert.throws(
      () => settings.update({
        businessName: 'Nombre nuevo',
        primaryColor: 'azul'
      }),
      error => error.code === 'SETTINGS_COLOR_INVALID'
    )

    const afterUpdate = settings.getAll()
    assert.equal(afterUpdate.business_name, beforeUpdate.business_name)
    assert.equal(afterUpdate.primary_color, beforeUpdate.primary_color)
  })

  await t.test('rechaza rutas de imágenes inválidas', () => {
    assert.throws(
      () => settings.update({ logoPath: '../../archivo.png' }),
      error => error.code === 'SETTINGS_IMAGE_PATH_INVALID'
    )

    assert.throws(
      () => settings.update({ bannerPath: '/images/settings/banner.gif' }),
      error => error.code === 'SETTINGS_IMAGE_PATH_INVALID'
    )
  })
})
