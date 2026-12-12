const express = require('express')
const { showHome } = require('./controllers/home.controller')

const router = express.Router()

router.get('/', showHome)

module.exports = router