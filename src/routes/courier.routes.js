const express = require('express')
const { listCouriers, updateLocation } = require('../controllers/courier.controller')

const router = express.Router()

router.get('/', listCouriers)
router.patch('/:courierId/location', updateLocation)

module.exports = router
