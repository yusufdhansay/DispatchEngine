const mongoose = require('mongoose')
const courier = require('../models/courier.model')
const delivery = require('../models/delivery.model')
const { rankCouriers } = require('./dispatch.service')

function assignDelivery(deliveryId) {
    return mongoose.connection.transaction(async (session) => {
        const savedDelivery = await delivery.findById(deliveryId).session(session)

        if(!savedDelivery) {
            return { outcome: 'NOT_FOUND' }
        }

        if ( savedDelivery.status == 'ASSIGNED' ) {
            return { outcome: 'ASSIGNED', deliver: savedDelivery }
        }

        const availableCouriers = await courier.find({ available: true })
            .session(session)
            .lean()

        const rankingInput = availableCouriers.map((candidate) => ({
            ...candidate,
            id: candidate.courierId
        }))

        const [best] = rankCouriers(rankingInput, savedDelivery)

        if(!best) {
            return { outcome: 'NO_COURIER' }
        }

        const reservation = await courier.updateOne(
            { courierId: best.courierId, available: true },
            { $set: { available: false } },
            { session }
        )

        if(reservation.modifiedCount != 1) {
            return { outcome: 'NO_COURIER' }
        }

        savedDelivery.status = 'ASSIGNED'
        savedDelivery.assignedCourierId = best.courierId,
        await savedDelivery.save({ session })

        return { outcome: 'ASSIGNED', delivery: 'savedDelivery' }
    })
}

module.exports = { assignDelivery }