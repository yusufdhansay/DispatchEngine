const mongoose = require('mongoose')

const courierSchema = new mongoose.Schema({
    courierId: {
        type: String,
        required: true,
        unique: true
    },
    available: {
        type: Boolean,
        required: true
    },
    capacityKg: {
        type: Number,
        required: true,
        min: 0
    },
    lastLocationAt: {
        type: Date,
        required: true
    },
    location: {
        xKm: {
            type: Number,
            required: true
        },
        yKm: {
            type: Number,
            required: true
        }
    }
})

courierSchema.index({ 'location.xKm': 1, 'location.yKm': 1 })

module.exports = mongoose.model('courier', courierSchema)
