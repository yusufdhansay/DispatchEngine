const express = require('express')
const { updateLocation } = require('../controllers/courier.controller')

const router = express.Router()

router.patch('/:courierId/location', updateLocation)

module.exports = router