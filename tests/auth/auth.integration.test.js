const { after, before, test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'korven-auth-'))

process.env.NODE_ENV = 'test'
process.env.PORT = '0'
process.env.SESSION_SECRET = 'test-session-secret-with-more-than-thirty-two-characters'
process.env.ADMIN_EMAIL = 'admin@test.korven.local'
process.env.ADMIN_PASSWORD = 'test-password-very-secure'
process.env.DATABASE_PATH = path.join(testDirectory, 'auth.sqlite')

const app = require('../../src/app')
const database = require('../../src/core/database/database')
const modules = require('../../src/modules')
const audit = require('../../src/infrastructure/audit/audit')
const auth = require('../../src/modules/auth/auth.public')

let server
let baseUrl

function getSessionCookie(response) {
  const header = response.headers.get('set-cookie') || ''
  const match = header.match(/korven\.sid=[^;]+/)

  return match ? match[0] : null
}

function getCsrfToken(html) {
  const match = html.match(/name="_csrf"\s+value="([^"]+)"/)

  return match ? match[1] : null
}

async function request(url, options = {}) {
  return fetch(new URL(url, baseUrl), {
    redirect: 'manual',
    ...options
  })
}

before(async () => {
  database.connect()
  audit.initialize()

  for (const currentModule of modules) {
    if (currentModule.initialize) {
      currentModule.initialize()
    }
  }

  await new Promise((resolve, reject) => {
    server = app.listen(0, '127.0.0.1', error => {
      if (error) return reject(error)

      const address = server.address()
      baseUrl = 'http://127.0.0.1:' + address.port
      resolve()
    })
  })
})

after(async () => {
  if (server) {
    await new Promise(resolve => server.close(resolve))
  }

  database.close()
  fs.rmSync(testDirectory, { recursive: true, force: true })
})

test('AUTH: flujo de autenticación, sesiones, CSRF y acceso público', async t => {
  await t.test('inicializa las tablas y crea el administrador de prueba', () => {
    const db = database.getConnection()
    const admin = db.prepare('SELECT * FROM admin_users WHERE email = ?')
      .get(process.env.ADMIN_EMAIL)

    assert.ok(admin)
    assert.match(admin.password_hash, /^scrypt\$/)
    assert.notEqual(admin.password_hash, process.env.ADMIN_PASSWORD)

    const tables = db.prepare('SELECT name FROM sqlite_master WHERE type = ?')
      .all('table').map(row => row.name)

    assert.ok(tables.includes('admin_users'))
    assert.ok(tables.includes('auth_sessions'))
    assert.ok(tables.includes('audit_logs'))
  })

  await t.test('rechaza el acceso al panel sin autenticación', async () => {
    const response = await request('/admin')

    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), '/admin/login')
  })

  await t.test('muestra el login y genera un token CSRF', async () => {
    const response = await request('/admin/login')
    const html = await response.text()

    assert.equal(response.status, 200)
    assert.match(html, /Iniciar sesión/)
    assert.ok(getCsrfToken(html))
    assert.ok(getSessionCookie(response))
  })

  await t.test('rechaza un login sin token CSRF válido', async () => {
    const loginPage = await request('/admin/login')
    const cookie = getSessionCookie(loginPage)

    const response = await request('/admin/login', {
      method: 'POST',
      headers: {
        cookie,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        _csrf: 'invalid-token'
      })
    })

    assert.equal(response.status, 403)
  })

  await t.test('rechaza credenciales incorrectas', async () => {
    const loginPage = await request('/admin/login')
    const cookie = getSessionCookie(loginPage)
    const token = getCsrfToken(await loginPage.text())

    const response = await request('/admin/login', {
      method: 'POST',
      headers: {
        cookie,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        email: process.env.ADMIN_EMAIL,
        password: 'incorrect-password',
        _csrf: token
      })
    })

    assert.equal(response.status, 401)
    assert.match(await response.text(), /incorrectos/)
  })

  await t.test('permite iniciar sesión y regenera el identificador de sesión', async () => {
    const loginPage = await request('/admin/login')
    const originalCookie = getSessionCookie(loginPage)
    const token = getCsrfToken(await loginPage.text())

    const response = await request('/admin/login', {
      method: 'POST',
      headers: {
        cookie: originalCookie,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        email: process.env.ADMIN_EMAIL,
        password: process.env.ADMIN_PASSWORD,
        _csrf: token
      })
    })

    const authenticatedCookie = getSessionCookie(response)

    assert.equal(response.status, 302)
    assert.equal(response.headers.get('location'), '/admin')
    assert.ok(authenticatedCookie)
    assert.notEqual(authenticatedCookie, originalCookie)

    const panel = await request('/admin', {
      headers: { cookie: authenticatedCookie }
    })

    assert.equal(panel.status, 200)
    assert.match(await panel.text(), /Panel de administración/)

    const db = database.getConnection()
    const storedSession = db.prepare('SELECT sess FROM auth_sessions')
      .all()
      .map(row => JSON.parse(row.sess))
      .find(session => session.user?.role === 'admin')

    assert.ok(storedSession)
    assert.ok(storedSession.csrfToken)

    const logout = await request('/admin/logout', {
      method: 'POST',
      headers: {
        cookie: authenticatedCookie,
        'content-type': 'application/x-www-form-urlencoded'
      },
      body: new URLSearchParams({
        _csrf: storedSession.csrfToken
      })
    })

    assert.equal(logout.status, 302)
    assert.equal(logout.headers.get('location'), '/admin/login')

    const panelAfterLogout = await request('/admin', {
      headers: { cookie: authenticatedCookie }
    })

    assert.equal(panelAfterLogout.status, 302)
    assert.equal(panelAfterLogout.headers.get('location'), '/admin/login')
  })

  await t.test('mantiene pública la interfaz Client', async () => {
    const response = await request('/')

    assert.equal(response.status, 200)
    assert.equal(getSessionCookie(response), null)
  })

  await t.test('registra los eventos de autenticación en auditoría', () => {
    const rows = database.getConnection()
      .prepare('SELECT action FROM audit_logs')
      .all()
      .map(row => row.action)

    assert.ok(rows.includes('auth.login.failed'))
    assert.ok(rows.includes('auth.login.succeeded'))
    assert.ok(rows.includes('auth.logout'))
  })

  await t.test('valida la identidad y el rol de administrador', () => {
    assert.equal(auth.isAuthenticated({ user: { id: 1, role: 'admin' } }), true)
    assert.equal(auth.isAuthenticated({ user: { id: 1, role: 'client' } }, 'admin'), false)
    assert.equal(auth.isAuthenticated(null), false)
  })
})
