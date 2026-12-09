const courier = require('../models/courier.model')
const { MAX_LOCATION_BATCH_SIZE } = require('../config/courier-location')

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

async function updateLocations(req, res) {
    const { updates } = req.body ?? {}

    if (!Array.isArray(updates) || updates.length === 0 || updates.length > MAX_LOCATION_BATCH_SIZE) {
        return res.status(400).json({
            message: `Send between 1 and ${MAX_LOCATION_BATCH_SIZE} courier updates.`,
        })
    }

    const courierIds = new Set()
    const operations = []

    for (const update of updates) {
        const { courierId, xKm, yKm } = update ?? {}

        if (typeof courierId !== 'string' || !courierId.trim() || courierIds.has(courierId) ||
            !Number.isFinite(xKm) || !Number.isFinite(yKm)) {
            return res.status(400).json({
                message: 'Each update needs a unique courierId and numeric xKm and yKm coordinates.',
            })
        }

        courierIds.add(courierId)
        operations.push({
            updateOne: {
                filter: { courierId },
                update: {
                    $set: { 'location.xKm': xKm, 'location.yKm': yKm },
                    $currentDate: { lastLocationAt: true },
                },
            },
        })
    }

    const result = await courier.collection.bulkWrite(operations, { ordered: false })

    return res.json({
        received: updates.length,
        matched: result.matchedCount,
    })
}

async function listCouriers(req, res) {
    const couriers = await courier.find()
        .select('courierId location capacityKg available lastLocationAt -_id')
        .sort({ courierId: 1 })
        .lean()

    return res.json({ couriers })
}

module.exports = { listCouriers, updateLocation, updateLocations }
