const courier = require('../models/courier.model')

async function updateLocation(req, res) {
    const { courierId } = req.params
    const { xKm, yKm } = req.body ?? {}

    if(!Number.isFinite(xKm) || !Number.isFinite(yKm)) {
        return res.status(400).json({
            message: 'Provide numeric xKm and yKm coordinates'
        })
    }

    const findCourier = await courier.findOneAndUpdate(
        { courierId },
        {
            $set: {
                location: { xKm, yKm },
                lastLocationAt: new Date()
            },
        },
        { returnDocument: 'after', runValidators: true }
    )

    if(!findCourier) {
        return res.status(404).json({ message: 'Courier not found' })
    }

    return res.json({
        courierId: findCourier.courierId,
        location: findCourier.location,
        lastLocationAt: findCourier.lastLocationAt,
    })
}

async function listCouriers(req, res) {
    const couriers = await courier.find()
        .select('courierId location capacityKg available lastLocationAt -_id')
        .sort({ courierId: 1 })
        .lean()

    return res.json({ couriers })
}

module.exports = { listCouriers, updateLocation }
