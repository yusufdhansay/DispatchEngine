const mongoose = require('mongoose')
const courier = require('../models/courier.model')
const delivery = require('../models/delivery.model')
const { recommendAssignment } = require('./dispatch.service')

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

        const couriers = await courier.find()
            .session(session)
            .lean()

        const rankingInput = couriers.map((candidate) => ({
            ...candidate,
            id: candidate.courierId
        }))

        const decision = recommendAssignment(rankingInput, savedDelivery)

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
