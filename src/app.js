const express = require('express')
const dispatchRouter = require('./routes/dispatch.routes')

const app = express()

app.use(express.json())

app.get('/health', (req, res) => {
    res.json({
        status: 'ok',
        service: 'DispatchEngine'
    })
})

app.use('/api/dispatch', dispatchRouter)

module.exports = app