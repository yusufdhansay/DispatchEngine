const mongoose = require('mongoose')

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
        default: 'PENDING'
    },
}, {
    timestamps: true
})

module.exports = mongoose.model('delivery', deliverySchema)