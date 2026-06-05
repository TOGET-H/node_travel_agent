const { ChatOpenAI } = require("@langchain/openai")

class TravelService {
  constructor() {
    this.initLLM()
  }

  initLLM() {
    const apiKey = process.env.API_KEY
    const baseURL = process.env.BASE_URL
    const model = process.env.MODEL || "deepseek-ai/DeepSeek-V4-Flash"
    this.llm = new ChatOpenAI({
      openAIApiKey: apiKey,
      configuration: { baseURL },
      modelName: model,
      temperature: 0.7,
    })
  }

  /**
   * 根据目的地、预算、天数生成旅行规划
   * @param {{ destination: string, budget: number, days: number }} params
   * @returns {Promise<string>} AI 生成的旅行规划文本
   */
  async generatePlan({ destination, budget, days }) {
    const systemPrompt = `你是一位资深的旅行规划师，拥有全球旅行经验。你需要根据用户提供的信息，制定一份详细、专业、可执行的旅行计划。

请严格遵循以下要求：
1. 回复语言与用户输入语言保持一致
2. 规划必须切实可行，考虑景点开放时间、交通衔接、用餐时间等实际因素
3. 预算分配需合理，各项费用估算基于当地真实物价水平
4. 每天行程不宜过满，留出自由活动和休息时间`

    const userPrompt = `请为我规划一次旅行：

【目的地】${destination}
【预算】${budget} 元
【天数】${days} 天

请按照以下结构输出完整的旅行计划：

一、行程概览
  - 最佳出行季节/月份建议
  - 推荐住宿区域及每晚预算范围

二、每日详细行程
  （每天按 上午、中午、下午、晚上 四个时段安排，标注景点/活动、大致时间、预估费用）

三、预算明细表
  | 项目 | 预估费用（元） |
  |------|---------------|
  | 交通  | xxx |
  | 住宿  | xxx |
  | 餐饮  | xxx |
  | 门票  | xxx |
  | 其他  | xxx |
  | 合计  | xxx |

四、实用贴士
  - 交通建议（如何到达、市内交通方式）
  - 美食推荐（3-5 家必吃或特色餐厅）
  - 注意事项（安全、天气、文化禁忌等）
  - 3-5 个省钱技巧

请确保总费用控制在 ${budget} 元以内，并对超预算风险项给出提醒。`

    const response = await this.llm.invoke([
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ])

    return {
      raw: response.content,
      parsed: this.parsePlan(response.content, { destination, budget, days }),
    }
  }

  /**
   * 流式对话 — 将 AI 回复逐块推送到 SSE
   * @param {string} message 用户消息
   * @param {{ send, end, error }} stream SSE 流控制器
   */
  async chatStream(message, stream) {
    try {
      const systemPrompt = `你是一位资深的旅行规划师，拥有全球旅行经验。你的回答应该热情、专业、充满旅行灵感。
你可以帮助用户：
- 规划行程和路线
- 推荐景点、美食、住宿
- 提供预算建议和省钱技巧
- 分享旅行注意事项和当地文化知识

请用与用户输入相同的语言回复，回答简洁实用，避免冗长。`

      const chunks = await this.llm.stream([
        { role: 'system', content: systemPrompt },
        { role: 'user', content: message },
      ])

      for await (const chunk of chunks) {
        const text = chunk.content || ''
        if (text) {
          stream.send({ content: text })
        }
      }
      stream.end()
    } catch (err) {
      console.error('流式对话失败:', err.message)
      stream.error(err)
    }
  }

  /**
   * 用正则从 AI 返回的 markdown 文本中提取结构化数据
   */
  parsePlan(text, input) {
    return {
      overview: this.parseOverview(text),
      schedule: this.parseSchedule(text),
      budget: this.parseBudget(text),
      tips: this.parseTips(text),
      input,
    }
  }

  // ------- 各段正则解析 -------

  /** 截取两个中文数字标题之间的内容（兼容 ### 一、 / 一、 两种标题写法） */
  _section(text, marker) {
    const re = new RegExp(`${marker}[\\s\\S]*?(?=\\n(?:#{1,4}\\s*)?[一二三四五六七八九十]、|$)`, 'i')
    const m = text.match(re)
    return m ? m[0].trim() : ''
  }

  /** 清理 markdown 标记 */
  _clean(s) {
    return s.replace(/[*_~`#>]/g, '').trim()
  }

  // ==================== 一、行程概览 ====================
  parseOverview(text) {
    const section = this._section(text, '一、行程概览')
    const result = {}
    // - **标题**：内容  或  * **标题**：内容
    for (const m of section.matchAll(/[-*]\s+\*{1,2}([^*]+?)\*{1,2}[：:]\s*(.+?)(?=\n[-*]|\n\n|$)/gs)) {
      result[this._clean(m[1])] = m[2].replace(/\n/g, ' ').trim()
    }
    return result
  }

  // ==================== 二、每日详细行程 ====================
  parseSchedule(text) {
    const section = this._section(text, '二、每日详细行程')
    const days = []

    // 支持: #### 第1天  /  #### **Day 1**  /  Day 1：
    const dayRe = /(?:#{1,4}\s*\*{0,2})?(?:第(\d+)天|Day\s*(\d+))/gi
    const dayHeaders = [...section.matchAll(dayRe)]

    if (dayHeaders.length === 0) {
      return { days: [{ day: 1, slots: this._parseSlots(section) }] }
    }

    for (let i = 0; i < dayHeaders.length; i++) {
      const dayNum = parseInt(dayHeaders[i][1] || dayHeaders[i][2])
      const start = dayHeaders[i].index + dayHeaders[i][0].length
      const end = i + 1 < dayHeaders.length ? dayHeaders[i + 1].index : section.length
      days.push({ day: dayNum, slots: this._parseSlots(section.slice(start, end)) })
    }
    return { days }
  }

  /** 从一段文本中解析时段 slot（先试表格，再试列表格式） */
  _parseSlots(block) {
    // 1) 表格格式：| 上午 | 活动 | 时间 | 费用 | ...
    const tableSlots = [...block.matchAll(/\|\s*(上午|中午|下午|晚上|早晨|傍晚)\s*\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|\s*([^|\n]+)/g)]
    if (tableSlots.length > 0) {
      return tableSlots.map(m => ({
        time: m[1].trim(),
        activity: this._clean(m[2]),
        duration: m[3].trim(),
        cost: m[4].trim(),
      }))
    }

    // 2) 列表格式：* **上午：标题** \n   * **时间**：... \n   * **预估费用**：...
    const slots = []
    const slotRe = /[-*]\s+\*{1,2}(上午|中午|下午|晚上|早晨|傍晚)[：:][^*]*?\*{1,2}\s*([\s\S]*?)(?=\n[-*]\s+\*{1,2}(?:上午|中午|下午|晚上|早晨|傍晚)|\n(?:#{1,4}|####?\s*\*{0,2}(?:Day|第))|$)/g
    for (const sm of block.matchAll(slotRe)) {
      const body = sm[2] || ''
      // 先把 body 的 markdown 标记去掉，方便匹配
      const plain = body.replace(/\*+/g, '')
      const durM = plain.match(/(?:时间|时长)[：:]\s*(.+)/i)
      const costM = plain.match(/(?:预估费用|费用|花费|预算)[：:]\s*(.+)/i)
      const actM = plain.match(/(?:活动|景点)[：:]\s*(.+)/i)
      const duration = durM ? durM[1].trim() : ''
      const cost = costM ? costM[1].trim() : ''
      const activity = actM ? actM[1].trim() : this._clean(body.split('\n')[0] || '')
      slots.push({ time: sm[1].trim(), activity, duration, cost })
    }

    // 3) 都没匹配到，退化为按 "* **时段：**" 行直接提取
    if (slots.length === 0) {
      const fallRe = /[-*]\s+\*{1,2}(上午|中午|下午|晚上|早晨|傍晚)[：:][^*]*?\*{1,2}\s*([^\n]+)/g
      for (const fm of block.matchAll(fallRe)) {
        slots.push({ time: fm[1].trim(), activity: this._clean(fm[2]), duration: '', cost: '' })
      }
    }
    return slots
  }

  // ==================== 三、预算明细表 ====================
  parseBudget(text) {
    const section = this._section(text, '三、预算明细')
    const items = {}
    const rowRe = /^\|\s*([^|]+?)\s*\|\s*([^|]+?)\s*\|/gm
    for (const m of section.matchAll(rowRe)) {
      const k = m[1].replace(/\*+/g, '').trim()
      const v = m[2].replace(/\*+/g, '').trim()
      if (!k || /^[-—]+$/.test(k) || /项目|费用/.test(k)) continue
      if (/[总合]计/.test(k)) {
        items['合计'] = v
      } else {
        items[k] = v
      }
    }
    return { items, total: items['合计'] || '' }
  }

  // ==================== 四、实用贴士 ====================
  parseTips(text) {
    const section = this._section(text, '四、实用贴士')
    const tips = {}
    // "- **标题**：" 或 "#### 标题"
    const subRe = /(?:^|\n)\s*(?:#{2,4}\s*|[-*]\s+\*{2})([^*#\n]+?)\*{2}[：:]*\s*([\s\S]*?)(?=\n\s*(?:#{2,4}\s*|[-*]\s+\*{2})(?!\s*\d+[\.\)、])|$)/g
    for (const m of section.matchAll(subRe)) {
      const key = this._clean(m[1].replace(/[：:]+$/, ''))
      const body = m[2].trim()
      if (!key || !body) continue
      // 提取编号列表
      const liRe = /(?:^|\n)\s*(\d{1,2})[\.\)、]\s*([^\n]+)/g
      const listItems = []
      for (const li of body.matchAll(liRe)) {
        listItems.push(li[2].trim())
      }
      tips[key] = listItems.length > 0 ? listItems : body
    }
    return tips
  }
}

module.exports = new TravelService()
