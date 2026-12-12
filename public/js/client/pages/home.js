document.addEventListener('DOMContentLoaded', () => {
  const config = document.body.dataset
  const cart = document.getElementById('catalog-cart')
  const backdrop = document.querySelector('[data-cart-backdrop]')
  const openButton = document.querySelector('[data-cart-open]')
  const itemsContainer = document.querySelector('[data-cart-items]')
  const countElement = document.querySelector('[data-cart-count]')
  const totalElement = document.querySelector('[data-cart-total]')
  const sendButton = document.querySelector('[data-send-whatsapp]')
  const searchInput = document.querySelector('[data-catalog-search]')
  const sortSelect = document.querySelector('[data-catalog-sort]')
  const productGrid = document.querySelector('[data-catalog-grid]')
  const productCount = document.querySelector('[data-product-count]')
  const emptyFiltered = document.querySelector('[data-catalog-empty]')
  const selected = new Map()
  let previousFocus = null

  const formatPrice = value => new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 2
  }).format(value)

  const openCart = () => {
    previousFocus = document.activeElement
    cart.classList.add('is-open')
    cart.setAttribute('aria-hidden', 'false')
    cart.removeAttribute('inert')
    backdrop.hidden = false
    openButton.setAttribute('aria-expanded', 'true')
    document.body.classList.add('cart-is-open')
    cart.querySelector('[data-cart-close]').focus()
  }

  const closeCart = () => {
    if (!cart.classList.contains('is-open')) return

    cart.classList.remove('is-open')
    cart.setAttribute('aria-hidden', 'true')
    cart.setAttribute('inert', '')
    backdrop.hidden = true
    openButton.setAttribute('aria-expanded', 'false')
    document.body.classList.remove('cart-is-open')

    if (previousFocus && typeof previousFocus.focus === 'function') {
      previousFocus.focus()
    } else {
      openButton.focus()
    }
  }

  const updateProductButtons = () => {
    document.querySelectorAll('[data-product-id]').forEach(card => {
      const button = card.querySelector('[data-add-product]')
      const label = button.querySelector('[data-add-label]')
      const isSelected = selected.has(card.dataset.productId)

      label.textContent = isSelected ? 'Agregado' : 'Agregar'
      button.classList.toggle('is-selected', isSelected)
      button.setAttribute('aria-pressed', String(isSelected))
    })
  }

  const renderCart = () => {
    const selectedProducts = [...selected.values()]
    const total = selectedProducts.reduce((sum, product) => sum + product.price, 0)

    countElement.textContent = String(selectedProducts.length)
    totalElement.textContent = 'Total de referencia: ' + formatPrice(total)
    sendButton.disabled = selectedProducts.length === 0 || !config.whatsapp

    if (!selectedProducts.length) {
      itemsContainer.innerHTML = '<p class="catalog-cart__empty">Todavía no agregaste productos.</p>'
      return
    }

    itemsContainer.replaceChildren()

    selectedProducts.forEach(product => {
      const row = document.createElement('article')
      row.className = 'catalog-cart-item'

      const info = document.createElement('div')
      info.className = 'catalog-cart-item__info'

      const name = document.createElement('strong')
      name.textContent = product.name

      const details = document.createElement('span')
      details.textContent = product.sku + ' · ' + product.priceLabel

      info.append(name, details)

      const remove = document.createElement('button')
      remove.type = 'button'
      remove.className = 'catalog-cart-item__remove'
      remove.textContent = 'Quitar'
      remove.setAttribute('aria-label', 'Quitar ' + product.name)
      remove.addEventListener('click', () => {
        selected.delete(product.id)
        updateProductButtons()
        renderCart()
      })

      row.append(info, remove)
      itemsContainer.append(row)
    })
  }

  const applyCatalogFilters = () => {
    if (!productGrid) return

    const term = (searchInput?.value || '').trim().toLocaleLowerCase('es')
    const cards = [...productGrid.querySelectorAll('[data-product-id]')]

    cards.sort((first, second) => {
      if (sortSelect?.value === 'name') {
        return first.dataset.productName.localeCompare(second.dataset.productName, 'es')
      }

      if (sortSelect?.value === 'price-asc') {
        return Number(first.dataset.productPrice) - Number(second.dataset.productPrice)
      }

      if (sortSelect?.value === 'price-desc') {
        return Number(second.dataset.productPrice) - Number(first.dataset.productPrice)
      }

      return Number(first.dataset.productOrder) - Number(second.dataset.productOrder)
    })

    cards.forEach(card => {
      const matches = !term || card.dataset.productSearch.includes(term)
      card.hidden = !matches
      productGrid.append(card)
    })

    const visibleCount = cards.filter(card => !card.hidden).length

    if (productCount) {
      productCount.textContent = visibleCount + (visibleCount === 1 ? ' producto' : ' productos')
    }

    if (emptyFiltered) {
      emptyFiltered.hidden = visibleCount !== 0
    }

    productGrid.hidden = visibleCount === 0
  }

  document.querySelectorAll('[data-product-id]').forEach(card => {
    const button = card.querySelector('[data-add-product]')

    button.addEventListener('click', () => {
      const id = card.dataset.productId

      if (selected.has(id)) {
        selected.delete(id)
      } else {
        selected.set(id, {
          id,
          name: card.dataset.productName,
          sku: card.dataset.productSku,
          price: Number(card.dataset.productPrice),
          priceLabel: card.dataset.productPriceLabel
        })
      }

      updateProductButtons()
      renderCart()
    })
  })

  openButton.addEventListener('click', openCart)
  backdrop.addEventListener('click', closeCart)

  document.querySelectorAll('[data-cart-close]').forEach(button => {
    button.addEventListener('click', closeCart)
  })

  document.querySelector('[data-cart-clear]').addEventListener('click', () => {
    selected.clear()
    updateProductButtons()
    renderCart()
  })

  document.querySelector('[data-clear-search]')?.addEventListener('click', () => {
    searchInput.value = ''
    applyCatalogFilters()
    searchInput.focus()
  })

  searchInput?.addEventListener('input', applyCatalogFilters)
  sortSelect?.addEventListener('change', applyCatalogFilters)

  sendButton.addEventListener('click', () => {
    const selectedProducts = [...selected.values()]
    if (!selectedProducts.length || !config.whatsapp) return

    const total = selectedProducts.reduce((sum, product) => sum + product.price, 0)
    const lines = selectedProducts.map(product => '• ' + product.name + ' (' + product.sku + ') — ' + product.priceLabel)
    const message = [
      'Hola, quiero consultar por estos productos de ' + config.businessName + ':',
      '',
      ...lines,
      '',
      'Total de referencia: ' + formatPrice(total),
      '',
      'Quisiera recibir más información. Gracias.'
    ].join('\n')

    window.open(
      'https://wa.me/' + config.whatsapp + '?text=' + encodeURIComponent(message),
      '_blank',
      'noopener,noreferrer'
    )
  })

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && cart.classList.contains('is-open')) {
      closeCart()
    }
  })

  applyCatalogFilters()
  renderCart()
})