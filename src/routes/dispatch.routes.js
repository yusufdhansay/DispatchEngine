const express = require('express')
const { getRecommendations } = require('../controllers/dispatch.controller')

const router = express.Router()

router.post('/recommendations', getRecommendations)

module.exports = router