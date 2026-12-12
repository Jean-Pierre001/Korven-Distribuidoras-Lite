
const session = require('express-session')
const model = require('./auth.model')

class SQLiteSessionStore extends session.Store {
  get(sid, callback) {
    try {
      const record = model.getSession(sid)

      if (!record || record.expires_at <= Date.now()) {
        model.deleteSession(sid)
        return callback(null, null)
      }

      callback(null, JSON.parse(record.sess))
    } catch (error) {
      callback(error)
    }
  }

  set(sid, sess, callback = () => {}) {
    try {
      const expiresAt = sess.cookie?.expires
        ? new Date(sess.cookie.expires).getTime()
        : Date.now() + (sess.cookie?.maxAge || 28800000)

      model.saveSession(sid, JSON.stringify(sess), expiresAt)
      callback(null)
    } catch (error) {
      callback(error)
    }
  }

  destroy(sid, callback = () => {}) {
    try {
      model.deleteSession(sid)
      callback(null)
    } catch (error) {
      callback(error)
    }
  }

  touch(sid, sess, callback = () => {}) {
    try {
      const expiresAt = sess.cookie?.expires
        ? new Date(sess.cookie.expires).getTime()
        : Date.now() + (sess.cookie?.maxAge || 28800000)

      model.touchSession(sid, expiresAt)
      callback(null)
    } catch (error) {
      callback(error)
    }
  }
}

function createSessionMiddleware(secret, environment) {
  return session({
    name: 'korven.sid',
    secret,
    store: new SQLiteSessionStore(),
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      secure: environment === 'production',
      sameSite: 'lax',
      maxAge: 8 * 60 * 60 * 1000
    }
  })
}

module.exports = createSessionMiddleware
