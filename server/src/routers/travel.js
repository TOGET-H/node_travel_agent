const express = require('express')
const travelService = require('../services/travelService')
const { createStreamResponse } = require('../utils/streamUtils')

const router = express.Router()

// 获取规划结果接口
router.post('/plan', async (req, res) => {
  try {
    const { destination, budget, days } = req.body
    if (!destination || !budget || !days) {
      return res.status(400).json({
        success: false,
        error: '请输入完整规划' })
    }

    const { raw, parsed } = await travelService.generatePlan({ destination, budget, days })
    res.json({ success: true, data: { destination, budget, days, plan: raw, parsed } })
  } catch (err) {
    console.error('生成规划失败:', err.message)
    res.status(500).json({ success: false, error: 'AI 规划生成失败，请稍后重试' })
  }
})
//
router.post('/chat', async (req, res) => {
  const { message } = req.body
  if (!message) {
    return res.status(400).json({ success: false, error: '请输入消息内容' })
  }
  try {
    const stream = createStreamResponse(res)
    await travelService.chatStream(message, stream)
  } catch (err) {
    // headers 已发送，用 SSE error 事件收尾
    if (!res.headersSent) {
      return res.status(500).json({ success: false, error: '聊天接口发生错误，请稍后重试' })
    }
    try { res.write(`event: error\ndata: {"error":"${err.message}"}\n\n`) } catch (_) {}
    res.end()
  }
})

module.exports = router