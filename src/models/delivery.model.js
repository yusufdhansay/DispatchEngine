const mongoose = require('mongoose')

const alternativeSchema = new mongoose.Schema({
    courierId: { type: String, required: true },
    distanceKm: { type: Number, required: true },
    reasons: { type: [String], required: true },
}, { _id: false })

const assignmentDecisionSchema = new mongoose.Schema({
    courierId: { type: String, required: true },
    distanceKm: { type: Number, required: true },
    capacityKg: { type: Number, required: true },
    locationAgeSeconds: { type: Number, required: true },
    closerAlternatives: [alternativeSchema],
}, { _id: false })

const deliverySchema = new mongoose.Schema({
    pickup: {
        xKm: {
            type: Number,
            required: true
        },
        yKm: {
            type: Number,
            required: true
        }
    },
    weightKg: {
        type: Number,
        required: true,
        validate: {
            validator: (weight) => Number.isFinite(weight) && weight > 0,
            message: 'Delivery weight must be positive'
        }
    },
    status: {
        type: String,
        required: true,
        enum: ['PENDING', 'ASSIGNED', 'COMPLETED'],
        default: 'PENDING'
    },
    assignedCourierId: {
        type: String,
        default: null
    },
    assignmentDecision: { type: assignmentDecisionSchema },
}, {
    timestamps: true
})

module.exports = mongoose.model('delivery', deliverySchema)
