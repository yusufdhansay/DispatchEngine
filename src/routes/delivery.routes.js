const express = require('express')
const { createDelivery, assignPendingDelivery } = require('../controllers/delivery.controller')

const router = express.Router()

router.post('/', createDelivery)
router.post('/:deliveryId/assign', assignPendingDelivery)

module.exports = router