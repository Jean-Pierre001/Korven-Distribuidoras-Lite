
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.category-actions form').forEach(form => {
    form.addEventListener('submit', event => {
      const active = form.querySelector('[name="active"]')?.value === '1'
      const message = active
        ? '¿Querés activar esta categoría?'
        : '¿Querés desactivar esta categoría?'

      if (!window.confirm(message)) {
        event.preventDefault()
      }
    })
  })

  document.querySelectorAll('.category-form').forEach(form => {
    form.addEventListener('submit', () => {
      const button = form.querySelector('button[type="submit"]')

      if (button) {
        button.disabled = true
        button.textContent = 'Guardando...'
      }
    })
  })
})
