
document.addEventListener('DOMContentLoaded', () => {
  const colorInputs = document.querySelectorAll(
    '.color-control input[type="color"]'
  )

  colorInputs.forEach(input => {
    const output = input.parentElement.querySelector('[data-color-value]')

    input.addEventListener('input', () => {
      output.textContent = input.value.toUpperCase()
    })
  })

  const form = document.querySelector('.settings-form')

  if (!form) return

  form.addEventListener('reset', () => {
    window.setTimeout(() => {
      colorInputs.forEach(input => {
        const output = input.parentElement.querySelector('[data-color-value]')
        output.textContent = input.value.toUpperCase()
      })
    })
  })
})
