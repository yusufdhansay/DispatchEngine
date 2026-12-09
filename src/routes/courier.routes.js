const express = require('express')
const { listCouriers, updateLocation, updateLocations } = require('../controllers/courier.controller')

const router = express.Router()

router.get('/', listCouriers)
router.patch('/locations', updateLocations)
router.patch('/:courierId/location', updateLocation)

module.exports = router
