
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const tempDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), 'korven-products-')
)

process.env.DATABASE_PATH = path.join(tempDirectory, 'test.sqlite')

const database = require('../../src/core/database/database')
const categories = require('../../src/modules/categories/categories.public')
const products = require('../../src/modules/products/products.public')

let category
let product

before(() => {
  database.connect()

  categories.initialize()
  products.initialize()

  category = categories.create({
    name: 'Bebidas'
  })
})

after(() => {
  database.close()
  fs.rmSync(tempDirectory, { recursive: true, force: true })
})

test('PRODUCTS: creación, consulta y reglas de negocio', async (t) => {
  await t.test('crea un producto con los datos iniciales y SKU automático', () => {
    product = products.create({
      categoryId: category.id,
      name: '  Gaseosa   Cola ',
      description: ' Bebida de 2 litros ',
      price: 1500,
      sortOrder: 1
    })

    assert.ok(product.id)
    assert.equal(product.name, 'Gaseosa Cola')
    assert.equal(product.description, 'Bebida de 2 litros')
    assert.equal(product.sku, 'KRV-000001')
    assert.equal(product.price, 1500)
    assert.equal(product.category_id, category.id)
    assert.equal(product.is_active, 1)
  })

  await t.test('el esquema reducido no crea una columna de inventario', () => {
    const columns = database.getConnection().prepare('PRAGMA table_info(products)').all()
    assert.equal(columns.some(column => column.name === 'stock'), false)
  })

  await t.test('consulta productos por ID y listado general', () => {
    assert.equal(products.getById(product.id).id, product.id)
    assert.equal(products.getAll().length, 1)
  })

  await t.test('rechaza nombres vacíos', () => {
    assert.throws(
      () => products.create({
        categoryId: category.id,
        name: '   ',
        price: 100
      }),
      /nombre.*obligatorio/i
    )
  })

  await t.test('rechaza precios negativos o inválidos', () => {
    assert.throws(
      () => products.create({
        categoryId: category.id,
        name: 'Producto inválido',
        price: -10
      }),
      /precio/i
    )

    assert.throws(
      () => products.create({
        categoryId: category.id,
        name: 'Producto inválido',
        price: NaN
      }),
      /precio/i
    )
  })

  await t.test('rechaza categorías inexistentes o inactivas', () => {
    assert.throws(
      () => products.create({
        categoryId: 99999,
        name: 'Producto inválido',
        price: 100
      }),
      /categoría/i
    )

    const inactiveCategory = categories.create({
      name: 'Categoría inactiva'
    })

    categories.setActive(inactiveCategory.id, false)

    assert.throws(
      () => products.create({
        categoryId: inactiveCategory.id,
        name: 'Producto inválido',
        price: 100
      }),
      /categoría/i
    )
  })

  await t.test('genera SKU únicos automáticamente', () => {
    const anotherProduct = products.create({
      categoryId: category.id,
      name: 'Otro producto',
      price: 100
    })

    assert.ok(anotherProduct.sku)
    assert.notEqual(anotherProduct.sku, product.sku)
    assert.match(anotherProduct.sku, /^KRV-\d{6}$/)
  })

  await t.test('genera SKU aunque no se proporcione uno', () => {
    const withoutSku = products.create({
      categoryId: category.id,
      name: 'Agua mineral',
      price: 900
    })

    assert.ok(withoutSku.sku)
    assert.match(withoutSku.sku, /^KRV-\d{6}$/)
  })

  await t.test('impide modificar manualmente el SKU', () => {
    assert.throws(
      () => products.update(product.id, {
        name: 'Producto modificado',
        sku: 'OTRO-001'
      }),
      /SKU.*automáticamente/i
    )

    assert.throws(
      () => products.create({
        categoryId: category.id,
        name: 'Producto con SKU manual',
        price: 100,
        sku: 'MANUAL-001'
      }),
      /SKU.*automáticamente/i
    )

    assert.equal(
      products.getById(product.id).sku,
      product.sku
    )
  })

  await t.test('actualiza los datos del producto sin modificar su SKU', () => {
    const originalSku = product.sku

    const updated = products.update(product.id, {
      name: 'Gaseosa Cola Familiar',
      price: 1800
    })

    assert.equal(updated.name, 'Gaseosa Cola Familiar')
    assert.equal(updated.price, 1800)
    assert.equal(updated.sku, originalSku)
  })

  await t.test('rechaza actualizaciones de productos inexistentes', () => {
    assert.throws(
      () => products.update(99999, {
        name: 'Producto inexistente'
      }),
      /no existe/i
    )
  })

  await t.test('permite cambiar el estado del producto', () => {
    const inactive = products.setActive(product.id, false)

    assert.equal(inactive.is_active, 0)
    assert.equal(
      products.getActive().some(item => item.id === product.id),
      false
    )

    const active = products.setActive(product.id, true)

    assert.equal(active.is_active, 1)
  })

  await t.test('filtra productos por categoría activa', () => {
    const result = products.getByCategory(category.id)

    assert.ok(result.some(item => item.id === product.id))
  })

  await t.test('excluye productos cuya categoría fue desactivada', () => {
    const anotherCategory = categories.create({
      name: 'Almacén'
    })

    const anotherProduct = products.create({
      categoryId: anotherCategory.id,
      name: 'Arroz',
      price: 1200
    })

    categories.setActive(anotherCategory.id, false)

    assert.equal(
      products.getActive().some(item => item.id === anotherProduct.id),
      false
    )

    assert.equal(
      products.getByCategory(anotherCategory.id).length,
      0
    )
  })
})
