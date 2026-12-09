const mongoose = require('mongoose')
const courier = require('../models/courier.model')
const delivery = require('../models/delivery.model')
const { recommendAssignment } = require('./dispatch.service')

const SEARCH_RADII_KM = [1, 2, 4, 8, 16]

async function findAssignment(savedDelivery, session) {
    const { xKm, yKm } = savedDelivery.pickup
    const now = Date.now()

    async function evaluate(filter) {
        const candidates = await courier.find(filter)
            .select('courierId location capacityKg available lastLocationAt -_id')
            .session(session)
            .lean()

        return recommendAssignment(candidates.map((candidate) => ({
            ...candidate,
            id: candidate.courierId,
        })), savedDelivery, now)
    }

    for (const radius of SEARCH_RADII_KM) {
        const decision = await evaluate({
            'location.xKm': { $gte: xKm - radius, $lte: xKm + radius },
            'location.yKm': { $gte: yKm - radius, $lte: yKm + radius },
        })

        // Beyond this square, every courier is farther than the search radius.
        if (decision && decision.distanceKm <= radius) return decision
    }

    return evaluate({})
}

function assignDelivery(deliveryId) {
    return mongoose.connection.transaction(async (session) => {
        const savedDelivery = await delivery.findById(deliveryId).session(session)

        if (!savedDelivery) {
            return { outcome: 'NOT_FOUND' }
        }

        if (savedDelivery.status === 'ASSIGNED') {
            return { outcome: 'ASSIGNED', delivery: savedDelivery }
        }

        if (savedDelivery.status !== 'PENDING') {
            return { outcome: 'NOT_PENDING' }
        }

        const decision = await findAssignment(savedDelivery, session)

        if (!decision) {
            return { outcome: 'NO_COURIER' }
        }

        const reservation = await courier.updateOne(
            { courierId: decision.courierId, available: true },
            { $set: { available: false } },
            { session }
        )

        if (reservation.modifiedCount !== 1) {
            return { outcome: 'NO_COURIER' }
        }

        savedDelivery.status = 'ASSIGNED'
        savedDelivery.assignedCourierId = decision.courierId
        savedDelivery.assignmentDecision = decision
        await savedDelivery.save({ session })

        return { outcome: 'ASSIGNED', delivery: savedDelivery }
    })
}

function completeDelivery(deliveryId) {
    return mongoose.connection.transaction(async (session) => {
        const savedDelivery = await delivery.findById(deliveryId).session(session)

        if (!savedDelivery) {
            return { outcome: 'NOT_FOUND' }
        }

        if (savedDelivery.status === 'COMPLETED') {
            return { outcome: 'COMPLETED', delivery: savedDelivery }
        }

        if (savedDelivery.status !== 'ASSIGNED' || !savedDelivery.assignedCourierId) {
            return { outcome: 'NOT_ASSIGNED' }
        }

        const release = await courier.updateOne(
            { courierId: savedDelivery.assignedCourierId, available: false },
            { $set: { available: true } },
            { session }
        )

        if (release.modifiedCount !== 1) {
            return { outcome: 'COURIER_NOT_RESERVED' }
        }

        savedDelivery.status = 'COMPLETED'
        await savedDelivery.save({ session })

        return { outcome: 'COMPLETED', delivery: savedDelivery }
    })
}

module.exports = { assignDelivery, completeDelivery }
