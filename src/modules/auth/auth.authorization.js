function isAuthenticated(session, role) {
  const user = session?.user

  return Boolean(user?.id && (!role || user.role === role))
}

module.exports = { isAuthenticated }