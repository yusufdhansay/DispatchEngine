const express = require('express')
const { listDeliveries, createDelivery, assignPendingDelivery, completeAssignedDelivery } = require('../controllers/delivery.controller')

const router = express.Router()

router.get('/', listDeliveries)
router.post('/', createDelivery)
router.post('/:deliveryId/assign', assignPendingDelivery)
router.post('/:deliveryId/complete', completeAssignedDelivery)

module.exports = router
