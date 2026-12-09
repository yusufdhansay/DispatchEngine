require('dotenv').config()

const mongoose = require('mongoose')
const connectDB = require('../src/config/db')
const courier = require('../src/models/courier.model')
const { getDemoCouriers } = require('../src/data/demo-couriers')

async function seedCouriers() {
    await connectDB()
    await courier.init()

    const couriers = getDemoCouriers(Date.now())

    for(const { id, ...fields } of couriers) {
        await courier.updateOne(
            { courierId: id },
            { $set: fields },
            { upsert: true, runValidators: true }
        )
    }

    console.log(`Seeded ${couriers.length} demo couriers.`)
}

seedCouriers()
    .catch((error) => {
        console.error('Courier seed failed:', error.message)
        process.exitCode = 1
    })
    .finally(() => mongoose.disconnect())