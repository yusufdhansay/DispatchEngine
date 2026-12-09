const { spawn } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const { once } = require('node:events')
const { mkdtemp, rm, writeFile } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { setTimeout: delay } = require('node:timers/promises')
const mongoose = require('mongoose')
const { MAX_LOCATION_BATCH_SIZE, SIMULATION_INTERVAL_MS } = require('../src/config/courier-location')
const app = require('../src/app')
const courier = require('../src/models/courier.model')
const delivery = require('../src/models/delivery.model')

const COUNT = 10_000
const K6 = process.env.K6_BIN || 'k6'
const cases = [
    { label: 'stationary fleet', moving: false, rate: 25 },
    { label: 'moving fleet', moving: true, rate: 25 },
    { label: 'moving fleet with assignment burst', moving: true, rate: 300 },
]

function locationOf(index) {
    return { xKm: (index % 100) / 5, yKm: Math.floor(index / 100) / 5 }
}

async function seed(rate) {
    const now = new Date()
    await Promise.all([courier.init(), delivery.init()])
    await courier.insertMany(Array.from({ length: COUNT }, (_, index) => ({
        courierId: 'courier-' + index,
        available: true,
        capacityKg: 5,
        location: locationOf(index),
        lastLocationAt: now,
    })))

    const deliveries = await delivery.insertMany(Array.from({ length: rate * 10 + 2 }, (_, index) => ({
        pickup: locationOf((index * 7919) % COUNT),
        weightKg: 2,
    })))

    // Give every courier the same fresh starting point in time after seeding.
    const seededAt = new Date()
    await courier.updateMany({}, { $set: { lastLocationAt: seededAt } })
    return { ids: deliveries.map((item) => item.id), seededAt }
}

async function sampleFreshness(signal) {
    const samples = []
    const startedAt = performance.now()

    try {
        await delay(6_000, undefined, { signal })

        while (!signal.aborted && performance.now() - startedAt < 15_000) {
            samples.push(await courier.countDocuments({
                lastLocationAt: { $gte: new Date(Date.now() - 5_000) },
            }))
            await delay(1_000, undefined, { signal })
        }
    } catch (error) {
        if (error.name !== 'AbortError') throw error
    }

    return samples
}

async function runLoad(options, port, idsFile) {
    const child = spawn(K6, ['run', '--quiet', join(__dirname, 'fleet.k6.js')], {
        env: {
            ...process.env,
            BENCHMARK_API_URL: 'http://127.0.0.1:' + port,
            BENCHMARK_DELIVERY_IDS: idsFile,
            BENCHMARK_COURIERS: String(COUNT),
            BENCHMARK_BATCH_SIZE: String(MAX_LOCATION_BATCH_SIZE),
            BENCHMARK_REPORT_INTERVAL: String(SIMULATION_INTERVAL_MS / 1000),
            BENCHMARK_MOVING: String(options.moving),
            BENCHMARK_RATE: String(options.rate),
        },
        stdio: ['ignore', 'pipe', 'inherit'],
    })
    let output = ''
    child.stdout.setEncoding('utf8')
    child.stdout.on('data', (chunk) => { output += chunk })
    const controller = new AbortController()
    const result = once(child, 'close').finally(() => controller.abort())
    const freshness = options.moving ? sampleFreshness(controller.signal) : []
    const [[status], samples] = await Promise.all([result, freshness])

    if (status !== 0) throw new Error(`k6 exited with status ${status}.`)

    return {
        ...JSON.parse(output),
        freshnessSamples: samples.length,
        minimumCouriersFreshInSamples: samples.length ? Math.min(...samples) : null,
    }
}

async function measure(options, idsFile, target) {
    const database = target?.database ?? 'dispatch_fleet_check_' + randomUUID().replaceAll('-', '')
    const uri = target?.uri ?? `mongodb://127.0.0.1:27018/${database}?replicaSet=rs0&directConnection=true`
    let server

    try {
        await mongoose.connect(uri, { serverSelectionTimeoutMS: 5_000 })
        const { ids, seededAt } = await seed(options.rate)
        await writeFile(idsFile, JSON.stringify(ids))
        if (!target) {
            server = app.listen(0, '127.0.0.1')
            await once(server, 'listening')
        }

        const results = await runLoad(options, target?.port ?? server.address().port, idsFile)
        const measuredAt = new Date()
        const [assignmentStats] = await delivery.aggregate([
            { $match: { status: 'ASSIGNED' } },
            { $group: { _id: '$assignedCourierId', assignments: { $sum: 1 } } },
            { $group: {
                _id: null,
                assignments: { $sum: '$assignments' },
                doubleBookings: { $sum: { $cond: [{ $gt: ['$assignments', 1] }, 1, 0] } },
            } },
        ])

        return {
            case: options.label,
            couriers: COUNT,
            ...results,
            committedAssignments: assignmentStats?.assignments ?? 0,
            doubleBookedCouriers: assignmentStats?.doubleBookings ?? 0,
            couriersUpdatedDuringRun: await courier.countDocuments({ lastLocationAt: { $gt: seededAt } }),
            couriersUpdatedInLast5Seconds: await courier.countDocuments({
                lastLocationAt: { $gte: new Date(measuredAt.getTime() - 5_000) },
            }),
        }
    } finally {
        if (server?.listening) await new Promise((resolve) => server.close(resolve))
        try {
            if (!target && mongoose.connection.name === database) await mongoose.connection.dropDatabase()
        } finally {
            await mongoose.disconnect()
        }
    }
}

async function run() {
    const directory = await mkdtemp(join(tmpdir(), 'dispatch-fleet-'))

    try {
        for (const options of cases) {
            console.log(JSON.stringify(await measure(options, join(directory, 'delivery-ids.json'))))
        }
    } finally {
        await rm(directory, { recursive: true, force: true })
    }
}

async function benchmarkBurst(target) {
    const directory = await mkdtemp(join(tmpdir(), 'dispatch-balanced-'))

    try {
        return await measure(cases[2], join(directory, 'delivery-ids.json'), target)
    } finally {
        await rm(directory, { recursive: true, force: true })
    }
}

if (require.main === module) {
    run().catch((error) => {
        console.error('Fleet benchmark failed:', error.message)
        process.exitCode = 1
    })
}

module.exports = { benchmarkBurst }
