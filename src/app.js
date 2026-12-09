const express = require('express')
const dispatchRouter = require('./routes/dispatch.routes')
const courierRouter = require('./routes/courier.routes')
const deliveryRouter = require('./routes/delivery.routes')

const app = express()

app.use(express.json())

app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'DispatchEngine'
    })
})

app.use('/api/dispatch', dispatchRouter)
app.use('/api/couriers', courierRouter)
app.use('/api/deliveries', deliveryRouter)

module.exports = app