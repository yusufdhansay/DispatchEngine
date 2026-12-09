const mongoose = require('mongoose')
const { assignDelivery } = require('../services/assignment.service')
const delivery = require('../models/delivery.model')

async function createDelivery(req, res) {
    const { pickup, weightKg } = req.body ?? {}

    if(
        !Number.isFinite(pickup?.xKm) || 
        !Number.isFinite(pickup?.yKm) || 
        !Number.isFinite(weightKg) || 
        weightKg <= 0
    ) {
        return res.status(400).json({
            message: 'Provide numeric pickup.xKm and pickup.yKm values, and a positive weightKg'
        })
    }

    const createdDelivery = await delivery.create({
        pickup: { xKm: pickup.xKm, yKm: pickup.yKm },
        weightKg,
    })

    return res.status(201).json({ createdDelivery })

}

async function assignPendingDelivery(req, res) {
    const { deliveryId } = req.params

    if (!mongoose.isObjectIdOrHexString(deliveryId)) {
        return res.status(400).json({ message: 'Provide a valid delivery ID.' })
    }

    const result = await assignDelivery(deliveryId)

    if (result.outcome === 'NOT_FOUND') {
        return res.status(404).json({ message: 'Delivery not found.' })
    }

    if (result.outcome === 'NO_COURIER') {
        return res.status(409).json({ message: 'No eligible courier is available.' })
    }

    return res.json({ delivery: result.delivery })
}

module.exports = { createDelivery, assignPendingDelivery }