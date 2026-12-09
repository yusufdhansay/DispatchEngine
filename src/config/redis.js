const { createClient } = require('redis')

let client

function startRedis() {
    if (!process.env.REDIS_URL || process.env.DELIVERY_CACHE_ENABLED === 'false') return

    try {
        client = createClient({
            url: process.env.REDIS_URL,
            disableOfflineQueue: true,
        })
        client.on('error', (error) => {
            console.warn('Redis unavailable:', error.code || error.name)
        })
        client.connect().catch((error) => {
            console.warn('Could not connect to Redis:', error.code || error.name)
        })
    } catch (error) {
        console.warn('Could not configure Redis:', error.code || error.name)
    }
}

function getRedis() {
    if (!client?.isReady) return null

    return client.withCommandOptions({ timeout: 300, rejectInFlight: true })
}

module.exports = { startRedis, getRedis }
