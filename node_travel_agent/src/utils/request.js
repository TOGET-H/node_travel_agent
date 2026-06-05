import axios from "axios";

const request = axios.create({
    baseURL: "/api",
    timeout: 60000,
    headers: {
        "Content-Type": "application/json",
    },
})

// 请求拦截器
request.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error)
)

// 响应拦截器
request.interceptors.response.use(
  (response) => response.data,
  (error) => {
    console.error('请求失败:', error)
    return Promise.reject(error)
  }
)

export function post(url, data) {
    return request.post(url, data)
}

export function get(url, params) {
    return request.get(url, { params })
}

/**
 * SSE 流式请求
 * @param {string} url     - 请求路径（相对 baseURL /api）
 * @param {object} data    - 请求体
 * @param {function} onChunk   - 收到一个 SSE data 事件时回调，参数为解析后的 JSON 对象
 * @param {function} onComplete - 流正常结束回调
 * @param {function} onError    - 异常回调
 * @param {AbortSignal} signal  - 可选，用于取消请求
 * @returns {function} 取消函数
 */
export function stream(url, data, onChunk, onComplete, onError, signal) {
  let canceled = false
  let reader = null

  const cancel = () => {
    canceled = true
    if (reader) {
      try { reader.cancel() } catch (_) {}
    }
  }

  ;(async () => {
    try {
      const response = await fetch(`/api${url}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        signal,
      })

      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.error || `HTTP ${response.status}`)
      }

      reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (!canceled) {
        const { done, value } = await reader.read()
        if (done) {
          // 处理缓冲区中最后残留的事件
          if (buffer.trim()) {
            const data = parseSSELine(buffer.trim())
            if (data) onChunk(data)
          }
          onComplete()
          return
        }

        buffer += decoder.decode(value, { stream: true })

        // SSE 事件以 \n\n 分隔
        const parts = buffer.split('\n\n')
        buffer = parts.pop() || ''

        for (const block of parts) {
          if (!block.trim()) continue

          let eventType = ''
          let eventData = null
          for (const line of block.split('\n')) {
            if (line.startsWith('event: ')) {
              eventType = line.slice(7).trim()
            } else if (line.startsWith('data: ')) {
              try { eventData = JSON.parse(line.slice(6)) } catch (_) {}
            }
          }
          if (!eventData) continue

          if (eventType === 'error') {
            throw new Error(eventData.error || '服务端错误')
          }
          if (eventType === 'end' || eventData.done) {
            onComplete()
            return
          }
          onChunk(eventData)
        }
      }
    } catch (e) {
      if (e.name === 'AbortError' || canceled) {
        onComplete()
        return
      }
      console.error('流式请求失败:', e)
      onError(e)
    }
  })()

  return cancel
}

/** 解析单行 SSE data，返回 JSON 对象或 null */
function parseSSELine(line) {
  if (line.startsWith('data: ')) {
    try { return JSON.parse(line.slice(6)) } catch (_) {}
  }
  return null
}