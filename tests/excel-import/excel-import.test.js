
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const XLSX = require('xlsx')

const tempDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), 'korven-excel-import-')
)

process.env.DATABASE_PATH = path.join(tempDirectory, 'test.sqlite')

const database = require('../../src/core/database/database')
const categories = require('../../src/modules/categories/categories.public')
const products = require('../../src/modules/products/products.public')
const excelImport = require('../../src/modules/excel-import/excel-import.public')

const filename = 'productos.xlsx'

let category
let existingProduct

function createWorkbook(rows) {
  const workbook = XLSX.utils.book_new()
  const sheet = XLSX.utils.aoa_to_sheet(rows)

  XLSX.utils.book_append_sheet(workbook, sheet, 'Productos')

  return XLSX.write(workbook, {
    type: 'buffer',
    bookType: 'xlsx'
  })
}

function headers(includeSku = true) {
  const result = [
    'Nombre',
    'Categoría',
    'Precio',
    'Columna heredada',
    'Descripción'
  ]

  if (includeSku) {
    result.splice(1, 0, 'SKU')
  }

  return result
}

before(() => {
  database.connect()

  categories.initialize()
  products.initialize()
  excelImport.initialize()

  category = categories.create({
    name: 'Bebidas'
  })

  existingProduct = products.create({
    categoryId: category.id,
    name: 'Gaseosa Cola',
    price: 1500,
    description: 'Presentación original'
  })
})

after(() => {
  database.close()

  fs.rmSync(tempDirectory, {
    recursive: true,
    force: true
  })
})

test('EXCEL-IMPORT: lectura, vista previa y ejecución', async t => {
  await t.test('rechaza archivos inválidos', () => {
    assert.throws(
      () => excelImport.preview(null, 'new_only'),
      /archivo Excel/i
    )

    assert.throws(
      () => excelImport.preview(Buffer.alloc(0), 'new_only'),
      /vacío/i
    )

    assert.throws(
      () => excelImport.preview(
        Buffer.from('archivo'),
        'invalid',
        filename
      ),
      /modalidad/i
    )
  })

  await t.test('rechaza archivos superiores a 5 MB', () => {
    const oversized = Buffer.alloc(5 * 1024 * 1024 + 1)

    assert.throws(
      () => excelImport.preview(
        oversized,
        'new_only',
        filename
      ),
      /5 MB/i
    )
  })

  await t.test('crea una vista previa de productos nuevos', () => {
    const buffer = createWorkbook([
      headers(false),
      [
        'Agua mineral',
        'Bebidas',
        900,
        25,
        'Botella de 2 litros'
      ]
    ])

    const result = excelImport.preview(
      buffer,
      'new_only',
      filename
    )

    assert.equal(result.canExecute, true)
    assert.equal(result.summary.newProducts, 1)
    assert.equal(result.summary.updates, 0)
    assert.equal(result.summary.errors, 0)

    assert.equal(
      result.newProducts[0].after.name,
      'Agua mineral'
    )
  })

  await t.test('ejecuta la creación y genera el SKU automáticamente', () => {
    const buffer = createWorkbook([
      headers(false),
      [
        'Agua mineral',
        'Bebidas',
        900,
        25,
        'Botella de 2 litros'
      ]
    ])

    const result = excelImport.execute(
      buffer,
      'new_only',
      filename
    )

    assert.equal(result.executed, true)
    assert.equal(result.created.length, 1)

    const created = products.getById(result.created[0].id)

    assert.equal(created.name, 'Agua mineral')
    assert.equal(created.price, 900)
    assert.match(created.sku, /^KRV-\d{6}$/)
  })

  await t.test('omite productos existentes por nombre en Solo nuevos', () => {
    const buffer = createWorkbook([
      headers(false),
      [
        '  Gaseosa   Cola ',
        'Bebidas',
        2000,
        30,
        'Descripción diferente'
      ],
      [
        'Jugo de naranja',
        'Bebidas',
        1200,
        15,
        ''
      ]
    ])

    const result = excelImport.preview(
      buffer,
      'new_only',
      filename
    )

    assert.equal(result.summary.newProducts, 1)
    assert.equal(result.summary.omitted, 1)

    assert.match(
      result.omitted[0].reason,
      /ya existe/i
    )
  })

  await t.test('actualiza productos exclusivamente por SKU y conserva su imagen', () => {
    const imagePath = '/images/products/550e8400-e29b-41d4-a716-446655440000.webp'
    products.update(existingProduct.id, { imagePath })

    const buffer = createWorkbook([
      headers(true),
      [
        '',
        existingProduct.sku,
        '',
        1800,
        35,
        ''
      ]
    ])

    const preview = excelImport.preview(
      buffer,
      'update_only',
      filename
    )

    assert.equal(preview.summary.updates, 1)
    assert.equal(preview.summary.errors, 0)

    assert.equal(
      preview.updates[0].before.price,
      1500
    )

    assert.equal(
      preview.updates[0].after.price,
      1800
    )

    const result = excelImport.execute(
      buffer,
      'update_only',
      filename
    )

    assert.equal(result.updated.length, 1)

    const updated = products.getById(existingProduct.id)

    assert.equal(updated.price, 1800)
    assert.equal(updated.name, 'Gaseosa Cola')
    assert.equal(updated.description, 'Presentación original')
    assert.equal(updated.sku, existingProduct.sku)
    assert.equal(updated.image_path, imagePath)
  })

  await t.test('omite SKU inexistentes en Actualizar existentes', () => {
    const buffer = createWorkbook([
      headers(true),
      [
        'Producto inexistente',
        'KRV-999999',
        'Bebidas',
        100,
        5,
        ''
      ]
    ])

    const result = excelImport.preview(
      buffer,
      'update_only',
      filename
    )

    assert.equal(result.summary.updates, 0)
    assert.equal(result.summary.omitted, 1)
    assert.equal(result.summary.errors, 0)
  })

  await t.test('Mixto crea productos sin SKU y actualiza por SKU', () => {
    const buffer = createWorkbook([
      headers(true),
      [
        'Gaseosa Cola',
        existingProduct.sku,
        '',
        2100,
        '',
        ''
      ],
      [
        'Leche entera',
        '',
        'Bebidas',
        1600,
        12,
        'Caja de un litro'
      ]
    ])

    const preview = excelImport.preview(
      buffer,
      'mixed',
      filename
    )

    assert.equal(preview.summary.newProducts, 1)
    assert.equal(preview.summary.updates, 1)
    assert.equal(preview.summary.errors, 0)

    const result = excelImport.execute(
      buffer,
      'mixed',
      filename
    )

    assert.equal(result.created.length, 1)
    assert.equal(result.updated.length, 1)

    const updated = products.getById(existingProduct.id)

    assert.equal(updated.price, 2100)

    const created = products.getById(result.created[0].id)

    assert.equal(created.name, 'Leche entera')
    assert.match(created.sku, /^KRV-\d{6}$/)
  })

  await t.test('omite filas repetidas conservando la primera aparición', () => {
    const buffer = createWorkbook([
      headers(false),
      [
        'Galletitas',
        'Bebidas',
        1000,
        5,
        ''
      ],
      [
        ' Galletitas ',
        'Bebidas',
        1500,
        10,
        'Segunda aparición'
      ]
    ])

    const result = excelImport.preview(
      buffer,
      'new_only',
      filename
    )

    assert.equal(result.summary.newProducts, 1)
    assert.equal(result.summary.omitted, 1)

    assert.match(
      result.omitted[0].reason,
      /duplicada dentro del archivo/i
    )
  })

  await t.test('compara categorías ignorando mayúsculas y espacios', () => {
    const buffer = createWorkbook([
      headers(false),
      [
        'Yerba',
        '  bEBIDAS  ',
        2500,
        8,
        ''
      ]
    ])

    const result = excelImport.preview(
      buffer,
      'new_only',
      filename
    )

    assert.equal(result.summary.newProducts, 1)
    assert.equal(result.summary.errors, 0)
  })

  await t.test('cancela toda la importación si existe un error real', () => {
    const buffer = createWorkbook([
      headers(false),
      [
        'Producto válido',
        'Bebidas',
        1000,
        5,
        ''
      ],
      [
        'Producto inválido',
        'Categoría inexistente',
        1500,
        5,
        ''
      ]
    ])

    const preview = excelImport.preview(
      buffer,
      'new_only',
      filename
    )

    assert.equal(preview.canExecute, false)
    assert.equal(preview.summary.newProducts, 1)
    assert.equal(preview.summary.errors, 1)

    assert.throws(
      () => excelImport.execute(
        buffer,
        'new_only',
        filename
      ),
      error => {
        assert.equal(
          error.code,
          'EXCEL_IMPORT_VALIDATION_FAILED'
        )

        assert.equal(error.details.errors.length, 1)

        return true
      }
    )

    assert.equal(
      products.getAll().some(
        product => product.name === 'Producto válido'
      ),
      false
    )
  })

  await t.test('rechaza categorías inexistentes o inactivas', () => {
    const inactive = categories.create({
      name: 'Categoría temporal'
    })

    categories.setActive(inactive.id, false)

    const buffer = createWorkbook([
      headers(false),
      [
        'Producto temporal',
        'Categoría temporal',
        1000,
        5,
        ''
      ]
    ])

    const result = excelImport.preview(
      buffer,
      'new_only',
      filename
    )

    assert.equal(result.canExecute, false)
    assert.equal(result.summary.errors, 1)
  })

  await t.test('exige SKU en Actualizar existentes', () => {
    const buffer = createWorkbook([
      headers(false),
      [
        'Producto',
        'Bebidas',
        1000,
        5,
        ''
      ]
    ])

    assert.throws(
      () => excelImport.preview(
        buffer,
        'update_only',
        filename
      ),
      /columna SKU/i
    )
  })

  await t.test('prepara y ejecuta una importación mediante un token de un solo uso', () => {
    const buffer = createWorkbook([
      headers(false),
      ['Producto preparado', 'Bebidas', 1200, 10, 'Prueba']
    ])
  
    const prepared = excelImport.prepare(
      buffer,
      'new_only',
      filename
    )
  
    assert.equal(prepared.canExecute, true)
    assert.ok(prepared.token)
  
    const result = excelImport.executePrepared(prepared.token)
  
    assert.equal(result.executed, true)
    assert.equal(result.created.length, 1)
    assert.equal(result.created[0].name, 'Producto preparado')
  
    assert.throws(
      () => excelImport.executePrepared(prepared.token),
      /expiró o ya fue utilizada/i
    )
  })
})
