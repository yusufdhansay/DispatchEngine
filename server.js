require('dotenv').config()

const app = require('./src/app')
const connectDB = require('./src/config/db')

async function start() {
    await connectDB()

    app.listen(3000, () => {
        console.log('DispatchEngine running on port 3000')
    })
}

start().catch((error) => {
    console.error('Could not start DispatchEngine:', error.message)
    process.exitCode = 1
})