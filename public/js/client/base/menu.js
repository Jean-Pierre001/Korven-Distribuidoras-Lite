(function () {
  var menu = document.getElementById('menu-lateral')
  var overlay = document.querySelector('.menu-overlay')
  var openBtn = document.querySelector('[data-menu-open]')
  if (!menu || !overlay || !openBtn) return

  function setOpen(open) {
    menu.classList.toggle('is-open', open)
    overlay.hidden = !open
    menu.setAttribute('aria-hidden', String(!open))
    openBtn.setAttribute('aria-expanded', String(open))
    document.body.style.overflow = open ? 'hidden' : ''
  }

  openBtn.addEventListener('click', function () { setOpen(true) })
  document.querySelectorAll('[data-menu-close]').forEach(function (el) {
    el.addEventListener('click', function () { setOpen(false) })
  })
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape') setOpen(false)
  })
})()