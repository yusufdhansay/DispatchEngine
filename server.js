require('dotenv').config()

const app = require('./src/app')
const connectDB = require('./src/config/db')
const { startRedis } = require('./src/config/redis')
const courier = require('./src/models/courier.model')

async function start() {
    await connectDB()
    await courier.init()
    startRedis()

    const port = Number(process.env.PORT || 3000)

    app.listen(port, '0.0.0.0', () => {
        console.log(`DispatchEngine running on port ${port}`)
    })
}

start().catch((error) => {
    console.error('Could not start DispatchEngine:', error.message)
    process.exitCode = 1
})
