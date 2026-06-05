<script setup>
import { ref, nextTick, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { stream } from '../utils/request'

const router = useRouter()

const messages = ref([])
const inputText = ref('')
const sending = ref(false)
const chatBody = ref(null)

let typeQueue = []
let typeTimer = null
let streamCancel = null

// ── 打字机 ──
function startTypewriter(aiMsg) {
  typeQueue = []
  if (typeTimer) clearInterval(typeTimer)

  typeTimer = setInterval(() => {
    if (typeQueue.length === 0) return
    aiMsg.content += typeQueue.shift()
    scrollToBottom()
  }, 20)
}

function feedChars(text) {
  for (const ch of text) {
    typeQueue.push(ch)
  }
}

async function stopTypewriter(aiMsg) {
  if (typeTimer) {
    clearInterval(typeTimer)
    typeTimer = null
  }
  if (typeQueue.length > 0) {
    aiMsg.content += typeQueue.join('')
    typeQueue = []
  }
  await nextTick()
  scrollToBottom()
}

// ── 停止生成 ──
function onStop() {
  if (streamCancel) {
    streamCancel()
    streamCancel = null
  }
}

// ── 发送消息 ──
function onSend() {
  const text = inputText.value.trim()
  if (!text || sending.value) return

  messages.value.push({ role: 'user', content: text })
  inputText.value = ''
  scrollToBottom()

  const aiMsg = { role: 'assistant', content: '' }
  messages.value.push(aiMsg)
  sending.value = true

  startTypewriter(aiMsg)

  const controller = new AbortController()

  streamCancel = stream(
    '/chat',
    { message: text },
    // onChunk — SSE 来的每个 content 片段喂入打字机
    (data) => {
      if (data.content) feedChars(data.content)
    },
    // onComplete — 流正常结束
    async () => {
      await stopTypewriter(aiMsg)
      sending.value = false
      streamCancel = null
      scrollToBottom()
    },
    // onError — 异常
    async (err) => {
      if (!aiMsg.content) {
        feedChars(`出错了：${err.message}`)
      } else {
        feedChars(`\n\n⚠️ ${err.message}`)
      }
      await stopTypewriter(aiMsg)
      sending.value = false
      streamCancel = null
      scrollToBottom()
    },
    controller.signal,
  )
}

// ── 滚动 ──
function scrollToBottom() {
  nextTick(() => {
    if (chatBody.value) {
      chatBody.value.scrollTop = chatBody.value.scrollHeight
    }
  })
}

function onBack() {
  router.back()
}

onMounted(() => {
  messages.value.push({
    role: 'assistant',
    content: '你好！我是你的智能旅行助手 🌍\n\n可以帮你规划行程、推荐景点美食、估算预算……随时告诉我你的需求吧！',
  })
})

onBeforeUnmount(() => {
  if (typeTimer) {
    clearInterval(typeTimer)
    typeTimer = null
  }
  onStop()
})
</script>



<template>
  <div class="chat">
    <van-nav-bar
      title="AI 对话"
      left-text="返回"
      left-arrow
      @click-left="onBack"
      fixed
    />

    <!-- 消息列表 -->
    <div class="chat-body" ref="chatBody">
      <div
        class="msg-item"
        :class="msg.role"
        v-for="(msg, idx) in messages"
        :key="idx"
      >
        <div class="msg-avatar">
          <span v-if="msg.role === 'user'">我</span>
          <span v-else>AI</span>
        </div>
        <div class="msg-bubble">
          <div class="msg-text">{{ msg.content }}</div>
          <span class="typing-cursor" v-if="sending && msg.role === 'assistant' && idx === messages.length - 1">|</span>
        </div>
      </div>
      <div class="chat-bottom" />
    </div>

    <!-- 底部输入栏 -->
    <div class="chat-input-bar">
      <button
        v-if="sending"
        class="stop-btn"
        @click="onStop"
      >
        <van-icon name="pause" size="16" />
      </button>
      <input
        class="chat-input"
        v-model="inputText"
        type="text"
        placeholder="输入你的旅行需求..."
        @keyup.enter="onSend"
        :disabled="sending"
      />
      <button
        class="send-btn"
        :class="{ disabled: !inputText.trim() || sending }"
        :disabled="!inputText.trim() || sending"
        @click="onSend"
      >
        <span v-if="!sending">发送</span>
        <van-loading v-else size="16" color="#fff" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.chat {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f7f8fa;
}

/* ===== 消息区 ===== */
.chat-body {
  flex: 1;
  overflow-y: auto;
  padding: 54px 12px 12px;
  -webkit-overflow-scrolling: touch;
}

.chat-bottom {
  height: 72px;
}

/* ===== 消息项 ===== */
.msg-item {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.msg-item.user {
  flex-direction: row-reverse;
}

.msg-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: 600;
  color: #fff;
  flex-shrink: 0;
}

.msg-item.user .msg-avatar {
  background: linear-gradient(135deg, #667eea, #764ba2);
}

.msg-item.assistant .msg-avatar {
  background: linear-gradient(135deg, #07c160, #05a650);
}

.msg-bubble {
  max-width: 75%;
  padding: 10px 14px;
  border-radius: 14px;
  font-size: 14px;
  line-height: 1.6;
  word-break: break-word;
  white-space: pre-wrap;
}

.msg-item.user .msg-bubble {
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
  border-bottom-right-radius: 4px;
}

.msg-item.assistant .msg-bubble {
  background: #fff;
  color: #323233;
  border-bottom-left-radius: 4px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}

.typing-cursor {
  animation: blink 0.6s infinite;
  font-weight: 200;
  color: #667eea;
}

@keyframes blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0; }
}

/* ===== 底部输入栏 ===== */
.chat-input-bar {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 12px;
  padding: 8px 12px;
  background: #fff;
  border-radius: 24px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.1), 0 2px 6px rgba(0, 0, 0, 0.06);
  position: fixed;
  bottom: calc(50px + 12px + env(safe-area-inset-bottom, 0px));
  left: 0;
  right: 0;
  z-index: 10;
  padding-bottom: max(8px, calc(env(safe-area-inset-bottom) - 4px));
  transition: box-shadow 0.2s;
}

.chat-input-bar:focus-within {
  box-shadow: 0 6px 24px rgba(102, 126, 234, 0.2), 0 2px 8px rgba(102, 126, 234, 0.1);
}

.chat-input {
  flex: 1;
  height: 38px;
  padding: 0 14px;
  font-size: 14px;
  border: none;
  border-radius: 19px;
  background: #f7f8fa;
  outline: none;
  color: #323233;
  transition: background 0.2s;
}

.chat-input:focus {
  background: #f0f1fe;
}

.chat-input::placeholder {
  color: #c8c9cc;
}

.stop-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: none;
  background: #fff0ed;
  color: #ee5a24;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  flex-shrink: 0;
}

.send-btn {
  height: 38px;
  padding: 0 18px;
  font-size: 14px;
  font-weight: 500;
  color: #fff;
  background: linear-gradient(135deg, #667eea, #764ba2);
  border: none;
  border-radius: 19px;
  cursor: pointer;
  flex-shrink: 0;
  transition: opacity 0.2s, transform 0.15s;
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 56px;
}

.send-btn:not(.disabled):active {
  transform: scale(0.95);
}

.send-btn.disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
</style>
