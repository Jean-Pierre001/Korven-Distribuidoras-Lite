document.addEventListener("DOMContentLoaded", () => {
  const shell = document.querySelector(".admin-shell")
  const sidebar = document.getElementById("adminSidebar")
  const openBtn = document.getElementById("openSidebarBtn")
  const closeBtn = document.getElementById("closeSidebarBtn")
  const scrim = document.getElementById("sidebarScrim")
  const mobileQuery = window.matchMedia("(max-width: 820px)")
  const storageKey = "korven.admin.sidebarCollapsed"

  if (!shell || !sidebar) return

  const updateToggle = (expanded, label) => {
    if (!openBtn) return

    openBtn.setAttribute("aria-expanded", String(expanded))
    openBtn.setAttribute("aria-label", label)
    openBtn.setAttribute("title", label)
  }

  const readCollapsedPreference = () => {
    try {
      return localStorage.getItem(storageKey) === "true"
    } catch {
      return false
    }
  }

  const saveCollapsedPreference = collapsed => {
    try {
      localStorage.setItem(storageKey, String(collapsed))
    } catch {
      // El menú sigue funcionando si el almacenamiento no está disponible.
    }
  }

  const setDesktopCollapsed = (collapsed, persist = true) => {
    shell.classList.toggle("is-sidebar-collapsed", collapsed)
    updateToggle(!collapsed, collapsed ? "Mostrar menú" : "Ocultar menú")

    if (persist) saveCollapsedPreference(collapsed)
  }

  const closeMobileSidebar = () => {
    sidebar.classList.remove("is-open")
    sidebar.setAttribute("aria-hidden", "true")
    sidebar.inert = true
    scrim?.classList.remove("is-visible")
    updateToggle(false, "Abrir menú")
  }

  const openMobileSidebar = () => {
    sidebar.classList.add("is-open")
    sidebar.setAttribute("aria-hidden", "false")
    sidebar.inert = false
    scrim?.classList.add("is-visible")
    updateToggle(true, "Cerrar menú")
  }

  if (mobileQuery.matches) {
    shell.classList.remove("is-sidebar-collapsed")
    closeMobileSidebar()
  } else {
    sidebar.setAttribute("aria-hidden", "false")
    sidebar.inert = false
    setDesktopCollapsed(readCollapsedPreference(), false)
  }

  // Evita animar desde el estado expandido durante la carga inicial.
  requestAnimationFrame(() => {
    shell.classList.add("is-sidebar-ready")
  })

  openBtn?.addEventListener("click", () => {
    if (mobileQuery.matches) {
      sidebar.classList.contains("is-open")
        ? closeMobileSidebar()
        : openMobileSidebar()
      return
    }

    setDesktopCollapsed(!shell.classList.contains("is-sidebar-collapsed"))
  })

  closeBtn?.addEventListener("click", closeMobileSidebar)
  scrim?.addEventListener("click", closeMobileSidebar)

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && mobileQuery.matches) {
      closeMobileSidebar()
    }
  })

  mobileQuery.addEventListener("change", event => {
    if (event.matches) {
      shell.classList.remove("is-sidebar-collapsed")
      closeMobileSidebar()
      return
    }

    sidebar.classList.remove("is-open")
    sidebar.setAttribute("aria-hidden", "false")
    sidebar.inert = false
    scrim?.classList.remove("is-visible")
    setDesktopCollapsed(readCollapsedPreference(), false)
  })
})
