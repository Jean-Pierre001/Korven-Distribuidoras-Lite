const config = require('../src/core/config/config')
const database = require('../src/core/database/database')
const modules = require('../src/modules')

const categories = require('../src/modules/categories/categories.public')
const products = require('../src/modules/products/products.public')
const settings = require('../src/modules/settings/settings.public')

const CATEGORY_FIXTURES = [
  { name: 'Almacén', description: 'Productos esenciales para todos los días.', sortOrder: 0 },
  { name: 'Bebidas', description: 'Aguas, gaseosas y jugos.', sortOrder: 1 },
  { name: 'Limpieza', description: 'Artículos para el hogar y la higiene.', sortOrder: 2 },
  { name: 'Perfumería', description: 'Cuidado personal y belleza.', sortOrder: 3 },
  { name: 'Mascotas', description: 'Alimentos y accesorios para mascotas.', sortOrder: 4 }
]

const PRODUCT_FIXTURES = [
  { name: 'Yerba Mate Tradicional 1 kg', category: 'Almacén', description: 'Yerba mate con estacionamiento natural.', price: 4200 },
  { name: 'Arroz Largo Fino 1 kg', category: 'Almacén', description: 'Arroz seleccionado, ideal para todos los días.', price: 1800 },
  { name: 'Aceite de Girasol 900 ml', category: 'Almacén', description: 'Aceite vegetal para cocinar.', price: 3200 },
  { name: 'Azúcar 1 kg', category: 'Almacén', description: 'Azúcar blanca refinada.', price: 1600 },
  { name: 'Harina 000 1 kg', category: 'Almacén', description: 'Harina de trigo para panificados.', price: 1400 },
  { name: 'Fideos Tirabuzón 500 g', category: 'Almacén', description: 'Pasta seca de trigo candeal.', price: 1250 },
  { name: 'Gaseosa Cola 2.25 L', category: 'Bebidas', description: 'Bebida cola familiar.', price: 2800 },
  { name: 'Agua Mineral 2 L', category: 'Bebidas', description: 'Agua mineral natural sin gas.', price: 1500 },
  { name: 'Jugo de Naranja 1 L', category: 'Bebidas', description: 'Jugo listo para tomar.', price: 2100 },
  { name: 'Detergente Limón 750 ml', category: 'Limpieza', description: 'Detergente concentrado para vajilla.', price: 1900 },
  { name: 'Lavandina 1 L', category: 'Limpieza', description: 'Lavandina para limpieza del hogar.', price: 1100 },
  { name: 'Jabón en Polvo 800 g', category: 'Limpieza', description: 'Jabón para ropa, fórmula clásica.', price: 2600 },
  { name: 'Shampoo Uso Diario 400 ml', category: 'Perfumería', description: 'Limpieza suave para uso frecuente.', price: 3400 },
  { name: 'Jabón de Tocador Pack x3', category: 'Perfumería', description: 'Pack de tres unidades.', price: 2200 },
  { name: 'Pasta Dental 90 g', category: 'Perfumería', description: 'Higiene bucal para toda la familia.', price: 1750 },
  { name: 'Alimento para Perros 1 kg', category: 'Mascotas', description: 'Alimento balanceado para perros adultos.', price: 3900 },
  { name: 'Alimento para Gatos 1 kg', category: 'Mascotas', description: 'Alimento completo para gatos adultos.', price: 4300 },
  { name: 'Piedras Sanitarias 4 kg', category: 'Mascotas', description: 'Piedras absorbentes para bandeja sanitaria.', price: 3100 }
]

function ensureCategory(fixture) {
  const existing = categories.getAll().find(category => category.name.toLowerCase() === fixture.name.toLowerCase())

  if (!existing) {
    return categories.create({
      name: fixture.name,
      description: fixture.description,
      sortOrder: fixture.sortOrder
    })
  }

  let category = existing

  if (
    category.description !== fixture.description ||
    Number(category.sort_order) !== fixture.sortOrder
  ) {
    category = categories.update(category.id, {
      name: fixture.name,
      description: fixture.description,
      sortOrder: fixture.sortOrder
    })
  }

  if (Number(category.is_active) !== 1) {
    category = categories.setActive(category.id, true)
  }

  return category
}

function ensureProduct(fixture, category) {
  const existing = products.getAll().find(product => product.name.toLowerCase() === fixture.name.toLowerCase())
  const data = {
    name: fixture.name,
    categoryId: category.id,
    description: fixture.description,
    price: fixture.price
  }

  if (!existing) {
    return products.create(data)
  }

  let product = products.update(existing.id, data)

  if (Number(product.is_active) !== 1) {
    product = products.setActive(product.id, true)
  }

  return product
}

function deactivateLegacyFixtures() {
  for (const product of products.getAll()) {
    if (product.name.startsWith('DEMO |')) {
      products.setActive(product.id, false)
    }
  }

  for (const category of categories.getAll()) {
    if (category.name.startsWith('DEMO |')) {
      categories.setActive(category.id, false)
    }
  }
}

function ensureSettings() {
  const current = settings.getAll()
  const isEmpty = !current?.business_name
  const isLegacyDemo = current?.business_name === 'Distribuidora Demo Korven'

  if (!isEmpty && !isLegacyDemo) {
    return false
  }

  settings.update({
    businessName: 'Mercado del Centro',
    phone: '5491100000000',
    whatsapp: '5491100000000',
    description: 'Encontrá productos para tu casa y tu negocio. Elegí lo que necesitás y envianos tu consulta por WhatsApp.',
    catalogTitle: 'Nuestro catálogo',
    catalogDescription: 'Productos seleccionados para vos.',
    primaryColor: '#FFFFFF',
    secondaryColor: '#202329',
    accentColor: '#2563EB'
  })

  return true
}

function seed() {
  if (config.environment === 'production') {
    throw new Error('El seeder de demostración está bloqueado en producción')
  }

  database.connect()

  for (const currentModule of modules) {
    if (currentModule.initialize) {
      currentModule.initialize()
    }
  }

  const settingsCreated = ensureSettings()
  const categoryMap = new Map()

  for (const fixture of CATEGORY_FIXTURES) {
    categoryMap.set(fixture.name, ensureCategory(fixture))
  }

  let productCount = 0

  for (const fixture of PRODUCT_FIXTURES) {
    const category = categoryMap.get(fixture.category)

    if (!category) {
      throw new Error('No se encontró la categoría ' + fixture.category)
    }

    ensureProduct(fixture, category)
    productCount++
  }

  deactivateLegacyFixtures()

  console.log('')
  console.log('Datos de demostración preparados correctamente.')
  console.log('Categorías activas: ' + categoryMap.size)
  console.log('Productos preparados: ' + productCount)
  console.log('Configuración comercial: ' + (settingsCreated ? 'completada' : 'se conservó la configuración existente'))
  console.log('')
  console.log('El seeder es repetible: actualiza los registros de ejemplo sin duplicarlos.')
  console.log('WhatsApp de ejemplo: 5491100000000 (reemplazalo desde Configuración).')
}

try {
  seed()
} catch (error) {
  console.error('No se pudo ejecutar el seeder:', error.message)
  process.exitCode = 1
} finally {
  database.close()
}
