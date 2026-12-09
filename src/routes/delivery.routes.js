const express = require('express')
const { createDelivery, assignPendingDelivery, completeAssignedDelivery } = require('../controllers/delivery.controller')

const router = express.Router()

router.post('/', createDelivery)
router.post('/:deliveryId/assign', assignPendingDelivery)
router.post('/:deliveryId/complete', completeAssignedDelivery)

module.exports = router
