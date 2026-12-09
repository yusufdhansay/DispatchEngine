const mongoose = require('mongoose')

async function connectDB() {
    if (!process.env.MONGO_URI) {
        throw new Error('MONGO_URI is missing. Set it in the root .env file.')
    }

    await mongoose.connect(process.env.MONGO_URI)
}

module.exports = connectDB