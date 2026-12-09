const { setTimeout: delay } = require('node:timers/promises')

const { MAX_LOCATION_BATCH_SIZE, SIMULATION_INTERVAL_MS } = require('../src/config/courier-location')
const REQUEST_TIMEOUT_MS = 4_000
const apiUrl = process.env.DISPATCHENGINE_API_URL || 'http://127.0.0.1:3000'
const requestedIds = new Set(process.argv.slice(2))
const shutdown = new AbortController()

process.once('SIGINT', () => shutdown.abort())
process.once('SIGTERM', () => shutdown.abort())

async function request(path, options = {}) {
    const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(REQUEST_TIMEOUT_MS)])
    const response = await fetch(new URL(path, apiUrl), { ...options, signal })

    if (!response.ok) {
        throw new Error(`${response.status} ${response.statusText}`)
    }

    return response.json()
}

function nextPosition(location, index, step) {
    const angle = (step + index * 3) * Math.PI / 10

    return {
        xKm: Number((location.xKm + Math.cos(angle) * 0.2).toFixed(3)),
        yKm: Number((location.yKm + Math.sin(angle) * 0.15).toFixed(3)),
    }
}

async function simulate() {
    const { couriers } = await request('/api/couriers')
    const fleet = requestedIds.size
        ? couriers.filter((courier) => requestedIds.has(courier.courierId))
        : couriers

    if (!fleet.length || (requestedIds.size && fleet.length !== requestedIds.size)) {
        throw new Error('No matching couriers. Check the courier IDs, or seed an empty local database first.')
    }

    const batchCount = Math.ceil(fleet.length / MAX_LOCATION_BATCH_SIZE)
    const spacingMs = SIMULATION_INTERVAL_MS / batchCount
    console.log(`Simulating ${fleet.length} couriers in ${batchCount} batches per four-second cycle. Press Ctrl+C to stop.`)

    for (let step = 0; !shutdown.signal.aborted; step++) {
        const startedAt = performance.now()
        for (let batch = 0; batch < batchCount && !shutdown.signal.aborted; batch++) {
            const offset = batch * MAX_LOCATION_BATCH_SIZE
            const updates = fleet.slice(offset, offset + MAX_LOCATION_BATCH_SIZE)
                .map(({ courierId, location }, index) => ({
                    courierId,
                    ...nextPosition(location, offset + index, step),
                }))

            try {
                const result = await request('/api/couriers/locations', {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ updates }),
                })

                if (result.matched !== updates.length) {
                    console.warn(`Batch ${batch + 1}: matched ${result.matched} of ${updates.length} couriers.`)
                }
            } catch (error) {
                if (!shutdown.signal.aborted) console.error(`Batch ${batch + 1}: ${error.message}`)
            }

            const nextBatchAt = startedAt + (batch + 1) * spacingMs
            const remaining = nextBatchAt - performance.now()
            if (remaining > 0) await delay(remaining, undefined, { signal: shutdown.signal })
        }
    }
}

simulate().catch((error) => {
    if (!shutdown.signal.aborted) {
        console.error('Could not run the courier simulator:', error.message)
        process.exitCode = 1
    }
})
