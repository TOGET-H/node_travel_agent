<script setup>
import { ref, reactive, onMounted, computed, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { post } from '../utils/request'

const route = useRoute()
const router = useRouter()

const formData = reactive({
  destination: route.query.destination || '',
  budget: route.query.budget || '',
  days: route.query.days || '',
})
const interests = ref(route.query.interests ? route.query.interests.split(',') : [])

const tripResult = ref(null)
const displayText = ref('')
const typing = ref(false)
const loading = ref(false)
const error = ref('')

const overview = computed(() => tripResult.value?.data?.parsed?.overview || {})
const schedule = computed(() => tripResult.value?.data?.parsed?.schedule?.days || [])
const budgetData = computed(() => tripResult.value?.data?.parsed?.budget || { items: {}, total: '' })
const tips = computed(() => tripResult.value?.data?.parsed?.tips || {})

// 打字机
let typeQueue = []
let typeTimer = null

function startTyping(fullText) {
  typeQueue = fullText.split('')
  if (typeTimer) clearInterval(typeTimer)

  typing.value = true
  displayText.value = ''

  typeTimer = setInterval(() => {
    if (typeQueue.length === 0) {
      clearInterval(typeTimer)
      typeTimer = null
      typing.value = false
      scrollToBottom()
      return
    }
    displayText.value += typeQueue.shift()
    scrollToBottom()
  }, 15)
}

function finishTyping() {
  if (typeTimer) {
    clearInterval(typeTimer)
    typeTimer = null
  }
  if (typeQueue.length > 0) {
    displayText.value += typeQueue.join('')
    typeQueue = []
  }
  typing.value = false
  scrollToBottom()
}

function scrollToBottom() {
  nextTick(() => {
    const el = document.getElementById('plan-text-area')
    if (el) el.scrollTop = el.scrollHeight
  })
}

async function fetchTripData() {
  loading.value = true
  error.value = ''
  try {
    const response = await post('/plan', {
      destination: formData.destination,
      budget: formData.budget,
      days: formData.days,
    })
    if (response.success) {
      tripResult.value = response
      // 取原始 plan 文本，启动打字机逐字展示
      const rawPlan = response.data?.plan || ''
      if (rawPlan) {
        startTyping(rawPlan)
      }
    } else {
      error.value = response.error || '规划失败'
    }
  } catch (e) {
    const msg = e.response?.data?.error || e.message || '请检查网络和后端服务'
    error.value = `请求失败：${msg}`
    console.error('获取旅程规划失败:', e)
  } finally {
    loading.value = false
  }
}

function onBack() {
  finishTyping()
  router.back()
}

function onRetry() {
  fetchTripData()
}

onMounted(() => {
  fetchTripData()
})

onBeforeUnmount(() => {
  if (typeTimer) {
    clearInterval(typeTimer)
    typeTimer = null
  }
})
</script>

<template>
  <div class="details">
    <van-nav-bar
      :title="formData.destination + ' 旅程详情'"
      left-text="返回"
      left-arrow
      @click-left="onBack"
      fixed
    />

    <!-- 加载中 -->
    <div class="content" v-if="loading">
      <div class="loading-wrap">
        <van-loading size="36" color="#667eea" />
        <span class="loading-text">AI 正在为您规划旅程...</span>
      </div>
    </div>

    <!-- 错误 -->
    <div class="content" v-else-if="error">
      <div class="section-block">
        <van-empty :description="error" />
        <van-button class="retry-btn" type="primary" round block @click="onRetry">
          重新请求
        </van-button>
      </div>
    </div>

    <!-- 规划结果 -->
    <div class="content" v-else-if="tripResult">
      <!-- AI 规划文本（打字机） -->
      <div class="section-block plan-text-block">
        <div class="section-header">
          <div class="section-icon plan-text-icon">
            <van-icon name="smile-comment-o" size="18" color="#fff" />
          </div>
          <span class="section-title">AI 为您规划</span>
          <span class="typing-cursor" v-if="typing">|</span>
        </div>
        <div class="plan-text" id="plan-text-area">{{ displayText }}</div>
      </div>

      <!-- 结构化摘要 —— 打字完成后展示 -->
      <template v-if="!typing">
        <!-- 行程概览 -->
        <div class="section-block">
          <div class="section-header">
            <div class="section-icon overview-icon">
              <van-icon name="info-o" size="18" color="#fff" />
            </div>
            <span class="section-title">行程概览</span>
          </div>
          <div class="overview-list">
            <div
              class="overview-item"
              v-for="(value, key) in overview"
              :key="key"
            >
              <span class="overview-key">{{ key }}</span>
              <span class="overview-value">{{ value }}</span>
            </div>
            <div class="overview-item" v-if="!Object.keys(overview).length">
              <span class="overview-value" style="color:#969799">暂无概览信息</span>
            </div>
          </div>
        </div>

        <!-- 每日行程 -->
        <div class="section-block">
          <div class="section-header">
            <div class="section-icon schedule-icon">
              <van-icon name="calendar-o" size="18" color="#fff" />
            </div>
            <span class="section-title">每日行程</span>
          </div>
          <div class="schedule-list" v-if="schedule.length">
            <div class="day-card" v-for="day in schedule" :key="day.day">
              <div class="day-header">
                <span class="day-badge">第 {{ day.day }} 天</span>
              </div>
              <div class="timeline">
                <div class="slot-item" v-for="(slot, idx) in day.slots" :key="idx">
                  <div class="slot-time">
                    <span class="time-dot" />
                    <span class="time-label">{{ slot.time }}</span>
                  </div>
                  <div class="slot-body">
                    <div class="slot-activity">{{ slot.activity }}</div>
                    <div class="slot-meta">
                      <span class="meta-tag" v-if="slot.duration">
                        <van-icon name="clock-o" size="12" />
                        {{ slot.duration }}
                      </span>
                      <span class="meta-tag cost" v-if="slot.cost">
                        <van-icon name="gold-coin-o" size="12" />
                        {{ slot.cost }}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div class="empty-tip" v-else>暂无行程安排</div>
        </div>

        <!-- 预算明细 -->
        <div class="section-block">
          <div class="section-header">
            <div class="section-icon budget-icon">
              <van-icon name="balance-o" size="18" color="#fff" />
            </div>
            <span class="section-title">预算明细</span>
          </div>
          <div class="budget-list" v-if="Object.keys(budgetData.items).length">
            <div
              class="budget-row"
              v-for="(cost, category) in budgetData.items"
              :key="category"
              :class="{ 'budget-total': category === '合计' }"
            >
              <span class="budget-category">{{ category }}</span>
              <span class="budget-cost">{{ cost }}</span>
            </div>
          </div>
          <div class="empty-tip" v-else>暂无预算明细</div>
        </div>

        <!-- 实用贴士 -->
        <div class="section-block" v-if="Object.keys(tips).length">
          <div class="section-header">
            <div class="section-icon tips-icon">
              <van-icon name="star-o" size="18" color="#fff" />
            </div>
            <span class="section-title">实用贴士</span>
          </div>
          <div class="tips-list">
            <div class="tip-group" v-for="(content, title) in tips" :key="title">
              <div class="tip-title">{{ title }}</div>
              <ul class="tip-items" v-if="Array.isArray(content)">
                <li v-for="(item, idx) in content" :key="idx">{{ item }}</li>
              </ul>
              <p class="tip-text" v-else>{{ content }}</p>
            </div>
          </div>
        </div>
      </template>

      <div class="bottom-safe" />
    </div>
  </div>
</template>

<style scoped>
.details {
  background: linear-gradient(180deg, #e8f4fd 0%, #f7f8fa 30%);
  min-height: 100vh;
}

.content {
  padding: 54px 12px 0;
}

/* ===== 加载 ===== */
.loading-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 80px 0;
  gap: 16px;
}

.loading-text {
  font-size: 14px;
  color: #969799;
}

/* ===== 错误重试 ===== */
.retry-btn {
  margin-top: 12px;
  height: 40px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  border: none;
}

/* ===== 板块通用 ===== */
.section-block {
  margin-bottom: 16px;
  padding: 16px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.04);
}

.section-header {
  display: flex;
  align-items: center;
  margin-bottom: 14px;
}

.section-icon {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 10px;
  flex-shrink: 0;
}

.plan-text-icon { background: linear-gradient(135deg, #667eea, #764ba2); }
.overview-icon { background: linear-gradient(135deg, #667eea, #764ba2); }
.schedule-icon { background: linear-gradient(135deg, #07c160, #05a650); }
.budget-icon { background: linear-gradient(135deg, #ff976a, #ff6b6b); }
.tips-icon { background: linear-gradient(135deg, #f39c12, #e67e22); }

/* ===== AI 规划文本（打字机区域） ===== */
.plan-text-block {
  min-height: 200px;
}

.plan-text {
  max-height: 50vh;
  overflow-y: auto;
  font-size: 14px;
  line-height: 1.8;
  color: #323233;
  white-space: pre-wrap;
  word-break: break-word;
  padding: 4px 0;
}

.typing-cursor {
  font-weight: 200;
  color: #667eea;
  animation: cursor-blink 0.6s infinite;
  margin-left: 2px;
}

@keyframes cursor-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
}

.section-title {
  font-size: 17px;
  font-weight: 700;
  color: #1a1a2e;
  flex: 1;
}

.empty-tip {
  text-align: center;
  font-size: 13px;
  color: #c8c9cc;
  padding: 20px 0;
}

/* ===== 概览 ===== */
.overview-list {
  display: flex;
  flex-direction: column;
}

.overview-item {
  display: flex;
  padding: 10px 0;
  border-bottom: 1px solid #f5f5f5;
}

.overview-item:last-child {
  border-bottom: none;
}

.overview-key {
  font-size: 13px;
  color: #969799;
  min-width: 64px;
  flex-shrink: 0;
}

.overview-value {
  font-size: 14px;
  color: #323233;
  font-weight: 500;
  flex: 1;
}

/* ===== 每日行程 ===== */
.day-card {
  margin-bottom: 16px;
}

.day-card:last-child {
  margin-bottom: 0;
}

.day-header {
  margin-bottom: 10px;
}

.day-badge {
  display: inline-block;
  padding: 4px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #07c160;
  background: #e8f8f0;
  border-radius: 12px;
}

.timeline {
  position: relative;
  padding-left: 12px;
}

.slot-item {
  display: flex;
  gap: 12px;
  padding-bottom: 16px;
  position: relative;
}

.slot-item::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 16px;
  bottom: 0;
  width: 1px;
  background: #ebedf0;
}

.slot-item:last-child::before {
  display: none;
}

.slot-time {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  min-width: 44px;
  padding-top: 2px;
}

.time-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #1989fa;
  flex-shrink: 0;
  margin-top: 4px;
}

.time-label {
  font-size: 12px;
  color: #1989fa;
  font-weight: 500;
}

.slot-body {
  flex: 1;
}

.slot-activity {
  font-size: 14px;
  color: #323233;
  font-weight: 500;
  line-height: 1.5;
}

.slot-meta {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}

.meta-tag {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 11px;
  color: #969799;
  background: #f5f5f5;
  padding: 2px 8px;
  border-radius: 10px;
}

.meta-tag.cost {
  color: #ee5a24;
  background: #fff0ed;
}

/* ===== 预算明细 ===== */
.budget-list {
  display: flex;
  flex-direction: column;
}

.budget-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px solid #f5f5f5;
}

.budget-row:last-child {
  border-bottom: none;
}

.budget-category {
  font-size: 14px;
  color: #646566;
}

.budget-cost {
  font-size: 14px;
  color: #323233;
  font-weight: 500;
}

.budget-total {
  margin-top: 4px;
  padding-top: 14px;
  border-top: 2px solid #ee5a24;
  border-bottom: none;
}

.budget-total .budget-category {
  font-weight: 700;
  color: #1a1a2e;
}

.budget-total .budget-cost {
  font-size: 18px;
  font-weight: 700;
  color: #ee5a24;
}

/* ===== 贴士 ===== */
.tip-group {
  margin-bottom: 14px;
}

.tip-group:last-child {
  margin-bottom: 0;
}

.tip-title {
  font-size: 14px;
  font-weight: 600;
  color: #323233;
  margin-bottom: 6px;
}

.tip-items {
  margin: 0;
  padding-left: 18px;
}

.tip-items li {
  font-size: 13px;
  color: #646566;
  line-height: 1.8;
}

.tip-text {
  font-size: 13px;
  color: #646566;
  line-height: 1.8;
  margin: 0;
}

/* ===== 底部 ===== */
.bottom-safe {
  height: 30px;
}
</style>
