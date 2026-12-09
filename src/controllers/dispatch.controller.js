const { getDemoCouriers } = require('../data/demo-couriers')
const { rankCouriers } = require('../services/dispatch.service')

function getRecommendations(req, res) {
    const { pickup, weightKg } = req.body ?? {}

    if (
        !Number.isFinite(pickup?.xKm) ||
        !Number.isFinite(pickup?.yKm) ||
        !Number.isFinite(weightKg) ||
        weightKg <= 0
    ) {
        return res.status(400).json({
            message: 'Provide numeric pickup.xKm and pickup.yKm values, and a positive weightKg.',
        })
    }

    const now = Date.now()
    const candidates = rankCouriers(getDemoCouriers(now), { pickup, weightKg }, now)

    return res.json({
        recommended: candidates[0] ?? null,
        candidates,
    })
}

module.exports = { getRecommendations }