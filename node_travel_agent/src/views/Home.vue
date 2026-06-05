<script setup>
import { ref, reactive } from 'vue'
import { showToast } from 'vant'
import { useRouter } from 'vue-router'

const router = useRouter()

const hotDestinations = ref([
  { text: '杭州西湖', selected: false },
  { text: '成都大熊猫基地', selected: false },
  { text: '西安兵马俑', selected: false },
  { text: '三亚', selected: false },
  { text: '云南大理', selected: false },
  { text: '西藏拉萨', selected: false },
  { text: '桂林山水', selected: false },
  { text: '张家界', selected: false },
])

function onToggleDest(item) {
  item.selected = !item.selected
}

const formData = reactive({
  destination: '',
  budget: '',
  days: '',
})

const handleSubmit = () => {
  if (!formData.destination || !formData.budget || !formData.days) {
    showToast('请完整填写信息')
    return
  }
  const selectedDests = hotDestinations.value
    .filter(d => d.selected)
    .map(d => d.text)
  router.push({
    path: '/details',
    query: {
      destination: formData.destination,
      budget: formData.budget,
      days: formData.days,
      interests: selectedDests.join(','),
    },
  })
}

function onAIChat() {
  router.push('/chat')
}

function onProfile() {
  router.push('/profile')
}
</script>

<template>
  <div class="home">
    <van-nav-bar title="智能旅游助手" fixed>
      <template #left>
        <van-icon name="wap-home-o" size="20" />
      </template>
      <template #right>
        <van-icon name="search" size="20" @click="onAIChat" />
      </template>
    </van-nav-bar>

    <div class="content">
      <!-- 规划您的旅程 -->
      <div class="section-block">
        <div class="section-header">
          <div class="section-icon plan-icon">
            <van-icon name="map-marked" size="18" color="#fff" />
          </div>
          <span class="section-title">规划您的旅程</span>
        </div>

        <div class="plan-body">
          <van-field
            v-model="formData.destination"
            label="目的地"
            placeholder="输入你想去的城市"
            left-icon="location-o"
            :border="false"
          >
            <template #label>
              <span class="field-label">目的地</span>
            </template>
          </van-field>

          <div class="field-divider" />

          <van-field
            v-model="formData.budget"
            label="预算"
            placeholder="请输入预算金额"
            left-icon="gold-coin-o"
            :border="false"
          >
            <template #label>
              <span class="field-label">预算</span>
            </template>
          </van-field>

          <div class="field-divider" />

          <van-field
            v-model="formData.days"
            label="天数"
            placeholder="请输入旅行天数"
            left-icon="clock-o"
            :border="false"
          >
            <template #label>
              <span class="field-label">天数</span>
            </template>
          </van-field>

          <van-button
            class="plan-btn"
            type="primary"
            round
            block
            @click="handleSubmit"
          >
            <van-icon name="send-o" />
            开始规划
          </van-button>
        </div>
      </div>

      <!-- 快捷入口 -->
      <div class="section-block">
        <div class="section-header">
          <div class="section-icon quick-icon">
            <van-icon name="apps-o" size="18" color="#fff" />
          </div>
          <span class="section-title">快捷入口</span>
        </div>

        <div class="quick-body">
          <div class="quick-card card-chat" @click="onAIChat">
            <div class="quick-card-icon">
              <van-icon name="chat-o" size="24" color="#fff" />
            </div>
            <span class="quick-card-title">AI 对话</span>
            <span class="quick-card-desc">智能规划行程</span>
          </div>
          <div class="quick-card card-profile" @click="onProfile">
            <div class="quick-card-icon">
              <van-icon name="user-o" size="24" color="#fff" />
            </div>
            <span class="quick-card-title">我的</span>
            <span class="quick-card-desc">查看个人中心</span>
          </div>
        </div>
      </div>

      <!-- 热门目的地 -->
      <div class="section-block">
        <div class="section-header">
          <div class="section-icon hot-icon">
            <van-icon name="fire-o" size="18" color="#fff" />
          </div>
          <span class="section-title">热门目的地</span>
          <span class="section-tip">多选标记你的兴趣</span>
        </div>

        <div class="dest-body">
          <span
            v-for="item in hotDestinations"
            :key="item.text"
            class="dest-chip"
            :class="{ active: item.selected }"
            @click="onToggleDest(item)"
          >
            <span class="dest-dot" />
            {{ item.text }}
          </span>
        </div>
      </div>
    </div>

    <div class="bottom-safe" />
  </div>
</template>

<style scoped>
.home {
  background: linear-gradient(180deg, #e8f4fd 0%, #f7f8fa 30%);
  min-height: 100vh;
}

.content {
  padding: 54px 12px 0;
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

.plan-icon { background: linear-gradient(135deg, #667eea, #764ba2); }
.quick-icon { background: linear-gradient(135deg, #07c160, #05a650); }
.hot-icon { background: linear-gradient(135deg, #ff6b6b, #ee5a24); }

.section-title {
  font-size: 17px;
  font-weight: 700;
  color: #1a1a2e;
  flex: 1;
}

.section-tip {
  font-size: 12px;
  color: #969799;
}

/* ===== 规划旅程 ===== */
.plan-body {
  display: flex;
  flex-direction: column;
}

.field-label {
  font-size: 14px;
  font-weight: 500;
  color: #646566;
  min-width: 48px;
}

.field-divider {
  height: 1px;
  background: #f0f0f0;
  margin: 0 8px;
}

.plan-btn {
  margin-top: 14px;
  height: 44px;
  font-size: 15px;
  background: linear-gradient(135deg, #667eea, #764ba2);
  border: none;
}

.plan-btn .van-icon {
  margin-right: 6px;
}

/* ===== 快捷入口 ===== */
.quick-body {
  display: flex;
  gap: 12px;
}

.quick-card {
  flex: 1;
  padding: 16px 14px;
  border-radius: 12px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  cursor: pointer;
  transition: transform 0.2s;
}

.quick-card:active {
  transform: scale(0.97);
}

.quick-card-icon {
  width: 40px;
  height: 40px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 10px;
}

.card-chat {
  background: linear-gradient(135deg, #e8f4fd, #dce9ff);
}

.card-chat .quick-card-icon {
  background: linear-gradient(135deg, #667eea, #764ba2);
}

.card-profile {
  background: linear-gradient(135deg, #e8f8f0, #d4f5e4);
}

.card-profile .quick-card-icon {
  background: linear-gradient(135deg, #07c160, #05a650);
}

.quick-card-title {
  font-size: 15px;
  font-weight: 600;
  color: #1a1a2e;
}

.quick-card-desc {
  font-size: 11px;
  color: #969799;
  margin-top: 3px;
}

/* ===== 热门目的地 ===== */
.dest-body {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.dest-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  font-size: 13px;
  border-radius: 20px;
  background: #f5f5f5;
  color: #323233;
  transition: all 0.25s;
}

.dest-chip .dest-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #c8c9cc;
  transition: background 0.25s;
}

.dest-chip.active {
  background: #fff0ed;
  color: #ee5a24;
  font-weight: 500;
  box-shadow: 0 2px 8px rgba(238, 90, 36, 0.15);
}

.dest-chip.active .dest-dot {
  background: #ee5a24;
  box-shadow: 0 0 6px rgba(238, 90, 36, 0.4);
}

/* ===== 底部安全区 ===== */
.bottom-safe {
  height: 60px;
}
</style>
