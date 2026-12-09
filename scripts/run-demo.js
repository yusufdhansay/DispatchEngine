const { randomUUID } = require('node:crypto')
const { once } = require('node:events')
const { createServer } = require('node:http')
const { setTimeout: delay } = require('node:timers/promises')
const mongoose = require('mongoose')
const app = require('../src/app')
const courier = require('../src/models/courier.model')
const delivery = require('../src/models/delivery.model')

const PORT = 3001
const INTERVAL_MS = 5_000
// Each run owns a new database and always connects to the local Compose instance.
const databaseName = 'dispatchengine_demo_' + randomUUID().replaceAll('-', '')
const mongoUri = `mongodb://127.0.0.1:27018/${databaseName}?replicaSet=rs0&directConnection=true`
const shutdown = new AbortController()
let server

process.once('SIGINT', () => shutdown.abort())
process.once('SIGTERM', () => shutdown.abort())

async function reportLocation({ courierId, location }) {
    const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(4_000)])
    const response = await fetch(`http://127.0.0.1:${PORT}/api/couriers/${courierId}/location`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(location),
        signal,
    })

    if (!response.ok) {
        throw new Error(`Location report for courier ${courierId} returned HTTP ${response.status}.`)
    }

    await response.json()
}

async function runDemo() {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 5_000 })
    if (shutdown.signal.aborted) return

    const now = Date.now()
    const fleet = await courier.create([
        { courierId: 'A', available: true, capacityKg: 5, location: { xKm: 0.2, yKm: 0 },
            lastLocationAt: new Date(now - 45_000) },
        { courierId: 'B', available: true, capacityKg: 2, location: { xKm: 0.3, yKm: 0 },
            lastLocationAt: new Date(now) },
        { courierId: 'C', available: true, capacityKg: 5, location: { xKm: 0.7, yKm: 0 },
            lastLocationAt: new Date(now) },
    ])
    await delivery.create({ pickup: { xKm: 0, yKm: 0 }, weightKg: 3 })
    if (shutdown.signal.aborted) return

    server = createServer(app)
    server.listen(PORT, '127.0.0.1')
    await once(server, 'listening')
    console.log(`Demo API listening at http://127.0.0.1:${PORT}. Press Ctrl+C to stop.`)

    const reportingCouriers = fleet.filter(({ courierId }) => courierId !== 'A')
    while (!shutdown.signal.aborted) {
        await Promise.all(reportingCouriers.map(reportLocation))
        await delay(INTERVAL_MS, undefined, { signal: shutdown.signal })
    }
}

async function cleanup() {
    if (server?.listening) {
        await new Promise((resolve) => server.close(resolve))
    }

    try {
        if (mongoose.connection.name === databaseName) {
            await mongoose.connection.dropDatabase()
        }
    } finally {
        await mongoose.disconnect()
    }
}

runDemo()
    .catch((error) => {
        if (!shutdown.signal.aborted) {
            console.error('Could not run the dispatch demo:', error.message)
            process.exitCode = 1
        }
    })
    .finally(cleanup)
    .catch((error) => {
        console.error('Could not clean up the dispatch demo:', error.message)
        process.exitCode = 1
    })
