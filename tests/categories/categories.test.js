
const { after, before, test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const testDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), 'korven-categories-')
)

process.env.DATABASE_PATH = path.join(testDirectory, 'categories.sqlite')

const database = require('../../src/core/database/database')
const categories = require('../../src/modules/categories/categories.public')

before(() => {
  database.connect()
  categories.initialize()
})

after(() => {
  database.close()
  fs.rmSync(testDirectory, { recursive: true, force: true })
})

test('CATEGORIES: reglas y operaciones del módulo', async t => {
  await t.test('inicializa la tabla', () => {
    const table = database.getConnection()
      .prepare(`
        SELECT name
        FROM sqlite_master
        WHERE type = 'table' AND name = 'categories'
      `)
      .get()

    assert.ok(table)
  })

  await t.test('crea una categoría y genera su slug', () => {
    const category = categories.create({
      name: '  Bebidas  ',
      description: 'Productos para beber'
    })

    assert.equal(category.name, 'Bebidas')
    assert.equal(category.slug, 'bebidas')
    assert.equal(category.description, 'Productos para beber')
    assert.equal(category.is_active, 1)
    assert.equal(category.sort_order, 0)
  })

  await t.test('normaliza espacios y rechaza nombres duplicados', () => {
    assert.throws(
      () => categories.create({ name: '  bebidas  ' }),
      error => error.code === 'CATEGORY_NAME_ALREADY_EXISTS'
    )

    assert.throws(
      () => categories.create({ name: '   ' }),
      error => error.code === 'CATEGORY_NAME_REQUIRED'
    )
  })

  await t.test('genera slugs únicos cuando hay colisiones', () => {
    const first = categories.create({ name: 'Almacén' })
    const second = categories.create({ name: 'Almacen' })

    assert.equal(first.slug, 'almacen')
    assert.equal(second.slug, 'almacen-2')
  })

  await t.test('asigna el orden automáticamente', () => {
    const category = categories.create({ name: 'Limpieza' })

    assert.equal(category.sort_order, 3)
  })

  await t.test('permite editar una categoría y actualizar su slug', () => {
    const category = categories.create({ name: 'Congelados' })

    const updated = categories.update(category.id, {
      name: 'Productos congelados',
      description: 'Alimentos congelados',
      sortOrder: 8
    })

    assert.equal(updated.name, 'Productos congelados')
    assert.equal(updated.slug, 'productos-congelados')
    assert.equal(updated.description, 'Alimentos congelados')
    assert.equal(updated.sort_order, 8)
  })

  await t.test('no permite editar una categoría inexistente', () => {
    assert.throws(
      () => categories.update(99999, { name: 'Inexistente' }),
      error => error.code === 'CATEGORY_NOT_FOUND'
    )
  })

  await t.test('no permite duplicar nombres al editar', () => {
    const first = categories.create({ name: 'Perfumería' })
    const second = categories.create({ name: 'Librería' })

    assert.throws(
      () => categories.update(second.id, { name: first.name }),
      error => error.code === 'CATEGORY_NAME_ALREADY_EXISTS'
    )
  })

  await t.test('permite desactivar y activar categorías', () => {
    const category = categories.create({ name: 'Electrónica' })

    const inactive = categories.setActive(category.id, false)

    assert.equal(inactive.is_active, 0)
    assert.equal(
      categories.getActive().some(item => item.id === category.id),
      false
    )

    const active = categories.setActive(category.id, true)

    assert.equal(active.is_active, 1)
    assert.equal(
      categories.getActive().some(item => item.id === category.id),
      true
    )
  })

  await t.test('getAll incluye categorías inactivas', () => {
    const category = categories.create({ name: 'Juguetes' })

    categories.setActive(category.id, false)

    assert.ok(
      categories.getAll().some(item => item.id === category.id)
    )
  })

  await t.test('getById devuelve null cuando no existe', () => {
    assert.equal(categories.getById(99999), null)
    assert.equal(categories.getById('invalid'), null)
  })

  await t.test('rechaza un orden inválido', () => {
    assert.throws(
      () => categories.create({
        name: 'Deportes',
        sortOrder: -1
      }),
      error => error.code === 'CATEGORY_SORT_ORDER_INVALID'
    )
  })
})
