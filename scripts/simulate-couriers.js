const { setTimeout: delay } = require('node:timers/promises')

const INTERVAL_MS = 5_000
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

    console.log(`Simulating ${fleet.map(({ courierId }) => courierId).join(', ')} every 5 seconds. Press Ctrl+C to stop.`)

    for (let step = 0; !shutdown.signal.aborted; step++) {
        const results = await Promise.allSettled(fleet.map(({ courierId, location }, index) =>
            request(`/api/couriers/${encodeURIComponent(courierId)}/location`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(nextPosition(location, index, step)),
            })
        ))

        if (shutdown.signal.aborted) break

        results.forEach((result, index) => {
            if (result.status === 'rejected') {
                console.error(`Courier ${fleet[index].courierId}: ${result.reason.message}`)
            }
        })

        await delay(INTERVAL_MS, undefined, { signal: shutdown.signal })
    }
}

simulate().catch((error) => {
    if (!shutdown.signal.aborted) {
        console.error('Could not run the courier simulator:', error.message)
        process.exitCode = 1
    }
})
