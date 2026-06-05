const createStreamResponse = (res) => {
  res.setHeader('Content-Type', 'text/event-stream')
  res.setHeader('Cache-Control', 'no-cache')
  res.setHeader('Connection', 'keep-alive')
  // 浏览器断开时清理
  res.on('close', () => { res.end() })
  return {
    send: (data) => {
      try {
        res.write(`data: ${JSON.stringify(data)}\n\n`)
      } catch (err) {
        console.error('发送流数据失败:', err.message)
      }
    },
    end: () => {
      try {
        res.write(`event: end\ndata: {"done": true}\n\n`)
        res.end()
      } catch (err) {
        console.error('结束流失败:', err.message)
      }
    },
    error: (err) => {
      try {
        const msg = err instanceof Error ? err.message : String(err)
        res.write(`event: error\ndata: ${JSON.stringify({ error: msg })}\n\n`)
        res.end()
      } catch (e) {
        console.error('发送错误流失败:', e.message)
      }
    },
  }
}

module.exports = { createStreamResponse }