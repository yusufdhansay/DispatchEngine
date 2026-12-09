const mongoose = require('mongoose')
const { assignDelivery, completeDelivery } = require('../services/assignment.service')
const delivery = require('../models/delivery.model')
const { readDeliveryCache, cacheDeliveryList, invalidateDeliveryCache } = require('../services/delivery-cache.service')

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

    await invalidateDeliveryCache()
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

    if (result.outcome === 'NOT_PENDING') {
        return res.status(409).json({ message: 'Only pending deliveries can be assigned.' })
    }

    await invalidateDeliveryCache()
    return res.json({ delivery: result.delivery })
}

async function completeAssignedDelivery(req, res) {
    const { deliveryId } = req.params

    if (!mongoose.isObjectIdOrHexString(deliveryId)) {
        return res.status(400).json({ message: 'Provide a valid delivery ID.' })
    }

    const result = await completeDelivery(deliveryId)

    if (result.outcome === 'NOT_FOUND') {
        return res.status(404).json({ message: 'Delivery not found.' })
    }

    if (result.outcome === 'NOT_ASSIGNED') {
        return res.status(409).json({ message: 'Only assigned deliveries can be completed.' })
    }

    if (result.outcome === 'COURIER_NOT_RESERVED') {
        return res.status(409).json({ message: 'The assigned courier could not be released.' })
    }

    await invalidateDeliveryCache()
    return res.json({ delivery: result.delivery })
}

async function listDeliveries(req, res) {
    res.set('Cache-Control', 'no-store')

    const cached = await readDeliveryCache()
    if (cached?.deliveries) {
        return res.set('X-Cache', 'HIT').json({ deliveries: cached.deliveries })
    }

    const rows = await delivery.find()
        .select('pickup weightKg status assignedCourierId assignmentDecision createdAt updatedAt')
        .sort({ createdAt: -1, _id: -1 })
        .lean()
    const deliveries = rows.map((item) => ({
        ...item,
        assignedCourierId: item.assignedCourierId ?? null,
    }))

    if (cached) {
        await cacheDeliveryList(cached.revision, deliveries)
    }

    return res.set('X-Cache', cached ? 'MISS' : 'BYPASS').json({ deliveries })
}

module.exports = { listDeliveries, createDelivery, assignPendingDelivery, completeAssignedDelivery }
