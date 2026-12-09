const express = require('express')
const { createDelivery } = require('../controllers/delivery.controller')

const router = express.Router()

router.post('/', createDelivery)

module.exports = router