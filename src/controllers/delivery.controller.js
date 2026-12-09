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

module.exports = { createDelivery }