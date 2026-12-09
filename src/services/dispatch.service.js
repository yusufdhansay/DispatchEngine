const MAX_LOCATION_AGE_MS = 30_000

function evaluateCouriers(couriers, delivery, now) {
    return couriers.map((courier) => {
        const ageMs = now - courier.lastLocationAt
        const reasons = []

        if (!courier.available) reasons.push('UNAVAILABLE')
        if (!(ageMs >= 0 && ageMs <= MAX_LOCATION_AGE_MS)) reasons.push('STALE_LOCATION')
        if (!(courier.capacityKg >= delivery.weightKg)) reasons.push('INSUFFICIENT_CAPACITY')

        return {
            courierId: courier.id,
            distanceKm: Math.hypot(
                courier.location.xKm - delivery.pickup.xKm,
                courier.location.yKm - delivery.pickup.yKm
            ),
            capacityKg: courier.capacityKg,
            locationAgeSeconds: Math.floor(ageMs / 1000),
            reasons,
        }
    }).sort((first, second) => first.distanceKm - second.distanceKm)
}

function rankCouriers(couriers, delivery, now = Date.now()) {
    return evaluateCouriers(couriers, delivery, now)
        .filter(({ reasons }) => reasons.length === 0)
        .map(({ courierId, distanceKm }) => ({ courierId, distanceKm }))
}

function recommendAssignment(couriers, delivery, now = Date.now()) {
    const evaluated = evaluateCouriers(couriers, delivery, now)
    const selectedIndex = evaluated.findIndex(({ reasons }) => reasons.length === 0)
    if (selectedIndex === -1) return null

    const { courierId, distanceKm, capacityKg, locationAgeSeconds } = evaluated[selectedIndex]
    const closerAlternatives = evaluated.slice(0, selectedIndex)
        .filter((candidate) => candidate.distanceKm < distanceKm)
        .slice(0, 3)
        .map(({ courierId, distanceKm, reasons }) => ({ courierId, distanceKm, reasons }))

    return { courierId, distanceKm, capacityKg, locationAgeSeconds, closerAlternatives }
}

module.exports = { rankCouriers, recommendAssignment }
