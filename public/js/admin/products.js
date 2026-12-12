
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-auto-submit]').forEach(control => {
    control.addEventListener('change', () => {
      const form = control.closest('form')

      if (form) {
        form.requestSubmit()
      }
    })
  })
})

const imageInput = document.querySelector('[data-image-input]')
const imagePreview = document.querySelector('[data-image-preview]')
const removeImage = document.querySelector('[data-remove-image]')
let productImageUrl = null

if (imageInput && imagePreview) {
  imageInput.addEventListener('change', () => {
    const file = imageInput.files?.[0]
    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      imageInput.value = ''
      return
    }

    if (removeImage) removeImage.checked = false
    if (productImageUrl) URL.revokeObjectURL(productImageUrl)
    productImageUrl = URL.createObjectURL(file)

    const image = document.createElement('img')
    image.src = productImageUrl
    image.alt = 'Vista previa de la imagen seleccionada'
    imagePreview.replaceChildren(image)
  })

  if (removeImage) {
    removeImage.addEventListener('change', () => {
      if (!removeImage.checked || imageInput.files?.length) return
      imagePreview.replaceChildren(document.createTextNode('La imagen se quitará al guardar'))
    })
  }

  window.addEventListener('beforeunload', () => {
    if (productImageUrl) URL.revokeObjectURL(productImageUrl)
  })
}
