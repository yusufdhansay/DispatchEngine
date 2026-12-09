const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')
const { getRedis } = require('../config/redis')

const TTL_SECONDS = 10

const storeIfCurrent = `
    local revision = redis.call('GET', KEYS[1]) or ''
    if revision == ARGV[1] then
        return redis.call('SET', KEYS[2], ARGV[2], 'EX', ARGV[3])
    end
`

const invalidate = `
    redis.call('SET', KEYS[1], ARGV[1])
    return redis.call('DEL', KEYS[2])
`

function cacheKeys() {
    const prefix = `{dispatchengine:${mongoose.connection.name}:deliveries}`
    return [`${prefix}:revision`, `${prefix}:list`]
}

async function readDeliveryCache() {
    const redis = getRedis()
    if (!redis) return null

    try {
        const [revision, payload] = await redis.mGet(cacheKeys())
        return { revision: revision ?? '', deliveries: payload === null ? null : JSON.parse(payload) }
    } catch {
        return null
    }
}

async function cacheDeliveryList(revision, deliveries) {
    const redis = getRedis()
    if (!redis) return

    try {
        // A read that began before a write must not restore the old list.
        await redis.eval(storeIfCurrent, {
            keys: cacheKeys(),
            arguments: [revision, JSON.stringify(deliveries), String(TTL_SECONDS)],
        })
    } catch {
        // MongoDB already supplied the response.
    }
}

async function invalidateDeliveryCache() {
    const redis = getRedis()
    if (!redis) return

    try {
        await redis.eval(invalidate, { keys: cacheKeys(), arguments: [randomUUID()] })
    } catch {
        // An existing entry will expire on its own if invalidation fails.
    }
}

module.exports = { readDeliveryCache, cacheDeliveryList, invalidateDeliveryCache }
