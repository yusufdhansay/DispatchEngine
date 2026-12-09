function getDemoCouriers(now) {
    return [
        { id: 'A', available: true, capacityKg: 5, lastLocationAt: now - 45_000, location: { xKm: 0.4, yKm: 0 } },
        { id: 'B', available: true, capacityKg: 5, lastLocationAt: now - 5_000, location: { xKm: 0.7, yKm: 0 } },
        { id: 'C', available: true, capacityKg: 2, lastLocationAt: now - 5_000, location: { xKm: 0.2, yKm: 0 } },
        { id: 'D', available: true, capacityKg: 8, lastLocationAt: now - 8_000, location: { xKm: 1.2, yKm: 0 } },
    ]
}

module.exports = { getDemoCouriers }