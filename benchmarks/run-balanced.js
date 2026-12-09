const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')
const { randomUUID } = require('node:crypto')
const { join } = require('node:path')
const mongoose = require('mongoose')
const courier = require('../src/models/courier.model')
const { benchmarkBurst } = require('./run-fleet')

const root = join(__dirname, '..')
const database = 'dispatchengine_balanced'

async function distribution(baseUrl, replicaCount) {
    const hits = {}

    for (let index = 0; index < 20; index++) {
        const response = await fetch(baseUrl + '/health', { signal: AbortSignal.timeout(5_000) })
        assert.equal(response.status, 200)
        const upstream = response.headers.get('x-upstream')
        assert.ok(upstream, 'Expected the Nginx X-Upstream header')
        hits[upstream] = (hits[upstream] || 0) + 1
        await response.json()
    }

    assert.equal(Object.keys(hits).length, replicaCount)
    return hits
}

async function checkSharedReservation(uri, baseUrl) {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5_000 })

    try {
        const pickup = { xKm: 20, yKm: 20 }
        await courier.create({
            courierId: 'race-check',
            capacityKg: 10,
            available: true,
            location: pickup,
            lastLocationAt: new Date(),
        })

        const ids = await Promise.all([1, 2].map(async () => {
            const response = await fetch(baseUrl + '/api/deliveries', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ pickup, weightKg: 10 }),
            })
            assert.equal(response.status, 201)
            return (await response.json()).createdDelivery._id
        }))
        const results = await Promise.all(ids.map(async (id) => {
            const response = await fetch(baseUrl + '/api/deliveries/' + id + '/assign', {
                method: 'POST',
                signal: AbortSignal.timeout(10_000),
            })
            return { status: response.status, upstream: response.headers.get('x-upstream'), body: await response.json() }
        }))

        assert.deepEqual(results.map((result) => result.status).sort(), [200, 409])
        assert.equal(results.find((result) => result.status === 200).body.delivery.assignedCourierId, 'race-check')
        return results.map(({ status, upstream }) => ({ status, upstream }))
    } finally {
        await mongoose.disconnect()
    }
}

async function compare(replicaCount) {
    const project = 'dispatchengine-lb-' + randomUUID().slice(0, 8)
    const env = { ...process.env, BALANCED_HTTP_PORT: '0', BALANCED_MONGO_PORT: '0' }

    function compose(args, stdio = 'inherit') {
        return execFileSync('docker', ['compose', '-f', 'compose.balanced.yaml', '-p', project, ...args], {
            cwd: root, env, stdio, encoding: 'utf8',
        })
    }

    try {
        compose(['up', '--build', '--wait', '--wait-timeout', '120', '--scale', 'api=' + replicaCount])
        const httpAddress = compose(['port', 'nginx', '80'], 'pipe').trim()
        const mongoAddress = compose(['port', 'mongo', '27017'], 'pipe').trim()
        const baseUrl = 'http://' + httpAddress
        const uri = 'mongodb://' + mongoAddress + '/' + database + '?replicaSet=rs0&directConnection=true'
        const upstreams = await distribution(baseUrl, replicaCount)
        console.log(JSON.stringify({ replicas: replicaCount, upstreams }))
        const results = await benchmarkBurst({ uri, database, port: Number(new URL(baseUrl).port) })
        console.log(JSON.stringify({ replicas: replicaCount, ...results }))

        if (replicaCount === 2) {
            console.log(JSON.stringify({ reservationRace: await checkSharedReservation(uri, baseUrl) }))
        }
    } finally {
        compose(['down', '--volumes'])
    }
}

async function run() {
    await compare(1)
    await compare(2)
}

run().catch((error) => {
    console.error('Load balancing benchmark failed:', error.message)
    process.exitCode = 1
})
