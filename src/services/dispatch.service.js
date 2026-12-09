const MAX_LOCATION_AGE_MS = 30_000

function rankCouriers(couriers, delivery, now = Date.now()) {
    return couriers
        .filter((courier) => {
            const locationAgeMs = now - courier.lastLocationAt

            return courier.available &&
                locationAgeMs >= 0 &&
                locationAgeMs <= MAX_LOCATION_AGE_MS &&
                courier.capacityKg >= delivery.weightKg
        })
        .map((courier) => ({
            courierId: courier.id,
            distanceKm: Math.hypot(
                courier.location.xKm - delivery.pickup.xKm,
                courier.location.yKm - delivery.pickup.yKm
            ),
        }))
        .sort((first, second) => first.distanceKm - second.distanceKm)
}

module.exports = { rankCouriers }