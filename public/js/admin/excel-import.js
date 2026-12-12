
document.addEventListener('DOMContentLoaded', () => {
  const uploadForm = document.querySelector('.import-form')
  const confirmForm = document.querySelector('[data-confirm-import]')

  uploadForm?.addEventListener('submit', () => {
    const button = uploadForm.querySelector('button[type="submit"]')

    if (button) {
      button.disabled = true
      button.textContent = 'Analizando archivo...'
    }
  })

  confirmForm?.addEventListener('submit', event => {
    if (!window.confirm('¿Confirmás la importación de estos productos?')) {
      event.preventDefault()
    }
  })
})
