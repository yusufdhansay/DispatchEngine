const courier = require('../models/courier.model')
const { rankCouriers } = require('../services/dispatch.service')

async function getRecommendations(req, res) {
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

    const couriers = await courier.find().lean()
    const rankingInput = couriers.map(({ courierId, ...courier }) => ({
        ...courier,
        id: courierId
    }))

    const candidates = rankCouriers(rankingInput, { pickup, weightKg })

    return res.json({
        recommended: candidates[0] ?? null,
        candidates,
    })
}

module.exports = { getRecommendations }