const productsApi = require('../../../modules/products/products.public')
const categoriesApi = require('../../../modules/categories/categories.public')
const settingsApi = require('../../../modules/settings/settings.public')

function formatPrice(value) {
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(Number(value) || 0)
}

function showHome(req, res) {
  const storedSettings = settingsApi.getPublicSettings() || {}
  const categories = categoriesApi.getActive()
  const allProducts = productsApi.getActive()
  const categoryNames = new Map(categories.map(category => [category.id, category.name]))
  const categoryCounts = new Map()

  for (const product of allProducts) {
    categoryCounts.set(
      product.category_id,
      (categoryCounts.get(product.category_id) || 0) + 1
    )
  }

  const selectedCategory = Number.parseInt(req.query.category, 10)
  const hasCategoryFilter = Number.isSafeInteger(selectedCategory) && selectedCategory > 0

  const products = allProducts
    .filter(product => !hasCategoryFilter || Number(product.category_id) === selectedCategory)
    .map(product => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description || '',
      imagePath: product.image_path || '',
      categoryId: product.category_id,
      categoryName: categoryNames.get(product.category_id) || 'General',
      price: Number(product.price),
      priceLabel: formatPrice(product.price)
    }))

  const settings = {
    businessName: storedSettings.business_name || 'Catálogo',
    catalogTitle: storedSettings.catalog_title || 'Nuestro catálogo',
    description: storedSettings.description || '',
    logoPath: storedSettings.logo_path || '',
    bannerPath: storedSettings.banner_path || '',
    whatsapp: String(storedSettings.whatsapp || '').replace(/\D/g, ''),
    primaryColor: storedSettings.primary_color || '#FFFFFF',
    secondaryColor: storedSettings.secondary_color || '#343942',
    accentColor: storedSettings.accent_color || '#2563EB'
  }

  const categoryItems = categories.map(category => ({
    ...category,
    productCount: categoryCounts.get(category.id) || 0
  }))

  return res.render('client/layout/main', {
    page: 'home',
    title: settings.catalogTitle,
    pageCss: ['home'],
    pageJs: ['home'],
    settings,
    categories: categoryItems,
    products,
    totalProducts: allProducts.length,
    selectedCategory: hasCategoryFilter ? selectedCategory : null
  })
}

module.exports = { showHome }