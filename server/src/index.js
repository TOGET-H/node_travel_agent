require('dotenv').config({ path: __dirname + '/.env' })
const express = require('express')

const PORT = process.env.PORT || 3300
const app = express()


app.use(express.json())

// 路由
const travelRouter = require('./routers/travel')

// 心跳接口
app.get('/api/heartbeat', (req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api', travelRouter)


app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`)
})
