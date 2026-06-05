# 智能旅游助手 (Node Travel Agent) — 项目详解文档

> 生成日期：2026-06-04

---

## 一、项目概述

本项目是一个**全栈 AI 智能旅游规划助手**，由前端 Vue 3 SPA 和后端 Express.js API 服务组成。核心功能是：
- 用户输入**目的地、预算、天数**，由 AI（大语言模型）生成完整旅行计划
- 用户可与 AI **实时流式对话**，获取旅行建议
- 后端调用 DeepSeek API（兼容 OpenAI 格式），通过 LangChain 封装

### 技术栈

| 层级     | 技术                                      |
| -------- | ----------------------------------------- |
| 前端框架 | Vue 3 (Composition API + `<script setup>`) |
| 构建工具 | Vite 8                                    |
| UI 组件库 | Vant 4 (移动端组件库)                     |
| 路由     | Vue Router 4 (Hash History)                |
| HTTP    | Axios（普通请求）+ Fetch API（SSE 流式）     |
| 后端     | Express.js 5                              |
| AI SDK  | LangChain (`@langchain/openai`)           |
| AI 模型  | DeepSeek (deepseek-chat / DeepSeek-V4)    |
| 运行时   | Node.js                                   |

---

## 二、项目目录结构

```
node_travel_agent/                  # 项目根目录
├── README.md                       # (已删除/空)
│
├── node_travel_agent/              # ── 前端项目 ──
│   ├── index.html                  # HTML 入口
│   ├── package.json                # 前端依赖与脚本
│   ├── vite.config.js              # Vite 构建配置（含代理）
│   ├── .gitignore                  # Git 忽略规则
│   ├── public/
│   │   ├── favicon.svg             # 网站图标
│   │   └── icons.svg               # SVG 图标精灵（多色图标集）
│   └── src/
│       ├── main.js                 # Vue 应用入口
│       ├── App.vue                 # 根组件（底部 TabBar + 路由出口）
│       ├── style.css               # 全局样式 / CSS 变量 / 暗色模式
│       ├── router/
│       │   └── index.js            # 路由配置（4 条路由，懒加载）
│       ├── utils/
│       │   └── request.js          # HTTP 封装（Axios + SSE 流式）
│       ├── views/
│       │   ├── Home.vue            # 首页：旅行规划表单 + 热门目的地 + 快捷入口
│       │   ├── Chat.vue            # AI 对话页：流式聊天 + 打字机效果
│       │   ├── Details.vue         # 旅程详情页：规划结果展示 + 结构化展示
│       │   └── Profile.vue         # 个人中心页（占位，仅显示标题）
│       └── assets/
│           ├── hero.png            # 首页 Hero 图片
│           ├── vite.svg            # Vite 图标
│           └── vue.svg             # Vue 图标
│
└── server/                         # ── 后端项目 ──
    ├── package.json                # 后端依赖与脚本
    └── src/
        ├── .env                    # 环境变量（API Key、模型配置）
        ├── index.js                # Express 服务入口
        ├── routers/
        │   └── travel.js           # 路由层：/plan 和 /chat 两个接口
        ├── services/
        │   └── travelService.js    # 业务层：AI 调用 + Markdown 解析
        └── utils/
            └── streamUtils.js      # SSE 流式响应工具
```

---

## 三、前端文件详解

### 3.1 项目入口：`node_travel_agent/index.html`

- 标准 HTML5 单页入口，`<div id="app">` 为 Vue 挂载点
- 通过 `<script type="module" src="/src/main.js">` 加载 Vue 应用
- 设置了响应式 viewport（`width=device-width`），适配移动端

---

### 3.2 应用入口：`node_travel_agent/src/main.js`

```js
createApp(App).use(router).mount('#app')
```

**功能要点：**
1. 引入 Vant 全局样式 `vant/lib/index.css`
2. 引入项目自定义全局样式 `style.css`
3. 注册 Vue Router 插件
4. 挂载到 `#app` 节点

---

### 3.3 根组件：`node_travel_agent/src/App.vue`

**模板结构：**
```
<router-view />            ← 子路由对应的页面组件渲染在此
<van-tabbar>               ← 底部固定导航栏（Vant Tabbar 组件）
  ├── 首页 (home-o)        → 路由 "/"
  ├── 对话 (chat-o)        → 路由 "/chat"
  └── 我的 (user-o)        → 路由 "/profile"
```

**逻辑要点：**
- 使用 `useRoute()` 监听 `route.path` 变化，通过 `watch`（`immediate: true`）同步 `ref active` 的索引值
- `onTabChange(index)` 根据 Tab 索引调用 `router.push()` 跳转到对应路由
- 全局 `<style>` 设置 `body { padding-bottom: 50px }` 防止底部 TabBar 遮挡页面内容

**路由 ↔ Tab 映射关系：**

| Tab 索引 | 图标     | 文字 | 路由       |
| -------- | -------- | ---- | ---------- |
| 0        | home-o   | 首页 | `/`        |
| 1        | chat-o   | 对话 | `/chat`    |
| 2        | user-o   | 我的 | `/profile` |

> **注意：** `/details` 路由不在 TabBar 中，由首页表单提交后通过 `router.push` 进入。

---

### 3.4 全局样式：`node_travel_agent/src/style.css`

**核心内容：**

| 类别           | 说明                                                                 |
| -------------- | -------------------------------------------------------------------- |
| CSS 变量       | 定义颜色、字体、阴影等设计 Token，支持明/暗两种主题                     |
| 暗色模式       | `@media (prefers-color-scheme: dark)` 自动切换，覆盖 `--text`、`--bg` 等变量 |
| 排版系统       | `h1`（56px 大标题）、`h2`（24px 副标题）、`code`/`.counter`（等宽字体） |
| 布局容器       | `#app` 宽度 1126px 最大，居中，边框线装饰，`min-height: 100svh`          |
| Hero 区域      | `.hero` 3D 透视旋转动画效果，用于首页 Logo 展示                          |
| 响应式         | `@media (max-width: 1024px)` 断点，缩小字体、调整为竖排布局              |
| 社交链接区域   | `#next-steps` / `#docs` 等，Flexbox 弹性布局                           |

**关键 CSS 变量（亮色模式）：**

```css
--text: #6b6375;        /* 正文颜色 */
--text-h: #08060d;      /* 标题颜色 */
--bg: #fff;             /* 背景色 */
--accent: #aa3bff;      /* 强调色（紫色） */
```

---

### 3.5 路由配置：`node_travel_agent/src/router/index.js`

**4 条路由，全部使用懒加载：**

| 路径       | 名称    | 组件                           | 说明             |
| ---------- | ------- | ------------------------------ | ---------------- |
| `/`        | Home    | `() => import('../views/Home.vue')`    | 首页（规划表单） |
| `/chat`    | Chat    | `() => import('../views/Chat.vue')`    | AI 对话页        |
| `/profile` | Profile | `() => import('../views/Profile.vue')` | 个人中心（占位） |
| `/details` | Details | `() => import('../views/Details.vue')` | 旅程详情（结果） |

- 使用 `createWebHistory()`，纯 HTML5 History 模式（无 `#` 号）
- 懒加载通过 `import()` 动态导入实现，每个页面组件独立代码分包

---

### 3.6 HTTP 工具模块：`node_travel_agent/src/utils/request.js`

#### 3.6.1 Axios 实例（普通 JSON 请求）

```js
const request = axios.create({
    baseURL: "/api",        // 所有请求以 /api 为前缀
    timeout: 60000,         // 60 秒超时
})
```

- **请求拦截器：** 透传 config（预留了添加 Token 等扩展点）
- **响应拦截器：** 自动解包 `response.data`（调用者拿到的直接是业务数据），错误时 `console.error` 并继续 reject
- **导出函数：** `post(url, data)` → `request.post(url, data)` / `get(url, params)` → `request.get(url, { params })`

#### 3.6.2 SSE 流式请求（`stream` 函数）

**签名：**
```js
stream(url, data, onChunk, onComplete, onError, signal) → cancelFunction
```

**工作流程：**

```
1. fetch('/api' + url, { method: 'POST', body: JSON })
       │
2. response.body.getReader() 获取 ReadableStream reader
       │
3. 循环 reader.read()，用 TextDecoder 增量解码
       │
4. 积累到 buffer 中，按 '\n\n' 分割出 SSE 事件块
       │
5. 解析每个事件块：
   ├── "event: error"   → 抛出异常，触发 onError
   ├── "event: end"     → 调用 onComplete，结束
   │   或 data.done === true
   └── "data: {...}"    → JSON.parse → 调用 onChunk(data)
       │
6. 返回 cancel 函数（设置 canceled=true + reader.cancel()）
```

**SSE 协议解析细节：**
- `event:` 行 → 提取事件类型（`error` / `end` / 空）
- `data:` 行 → JSON.parse 后作为回调参数
- 支持 `AbortController.signal` 外部取消
- 缓冲区残留处理：done 时若 buffer 还有未处理数据，调用 `parseSSELine` 尝试解析

---

### 3.7 首页：`node_travel_agent/src/views/Home.vue`

**页面定位：** 用户进入 App 后的主界面，提供旅行规划的输入入口和快捷导航。

#### 3.7.1 数据结构

| 变量 / 对象       | 类型            | 说明                                           |
| ----------------- | --------------- | ---------------------------------------------- |
| `hotDestinations` | `ref(array)`    | 8 个热门目的地标签，每个含 `text` 和 `selected` |
| `formData`        | `reactive({})`  | 表单数据：`destination`、`budget`、`days`       |

**8 个热门目的地：** 杭州西湖、成都大熊猫基地、西安兵马俑、三亚、云南大理、西藏拉萨、桂林山水、张家界

#### 3.7.2 交互逻辑

| 函数             | 触发         | 行为                                                                               |
| ---------------- | ------------ | ---------------------------------------------------------------------------------- |
| `onToggleDest`   | 点击目的地标签 | 切换 `item.selected` 状态（多选），高亮/取消                                         |
| `handleSubmit`   | 点击"开始规划" | 校验非空 → 收集选中的兴趣标签 → `router.push('/details?destination=...&budget=...')` |
| `onAIChat`       | 点击搜索图标/卡片 | `router.push('/chat')`                                                             |
| `onProfile`      | 点击"我的"卡片 | `router.push('/profile')`                                                          |

#### 3.7.3 页面布局（三个板块）

```
┌─────────────────────────────┐
│  van-nav-bar "智能旅游助手"   │  ← 固定顶部，左侧 home 图标，右侧 search 图标
├─────────────────────────────┤
│  ① 规划您的旅程              │
│  ┌───────────────────────┐  │
│  │ 目的地  [输入框]       │  │  ← van-field (location-o 图标)
│  │ 预算    [输入框]       │  │  ← van-field (gold-coin-o 图标)
│  │ 天数    [输入框]       │  │  ← van-field (clock-o 图标)
│  │ [══════ 开始规划 ══════] │  │  ← 渐变色圆角按钮
│  └───────────────────────┘  │
│                             │
│  ② 快捷入口                  │
│  ┌──────────┐ ┌──────────┐ │
│  │ AI 对话   │ │ 我的     │ │  ← 两个卡片，点击跳转
│  └──────────┘ └──────────┘ │
│                             │
│  ③ 热门目的地 [多选标记]     │
│  ┌────┐ ┌────┐ ┌────┐     │
│  │杭州│ │成都│ │西安│ ...  │  ← 可多选的 chip 标签
│  └────┘ └────┘ └────┘     │
└─────────────────────────────┘
```

#### 3.7.4 样式设计
- 渐变背景 `linear-gradient(180deg, #e8f4fd 0%, #f7f8fa 30%)`
- 每个板块为白色圆角卡片（`border-radius: 16px`）+ 阴影
- 板块图标使用渐变色小方块（紫、绿、红三种配色）
- 热门目的地 chip 选中时变为红色高亮 + 阴影，仿"热力图"风格
- 快捷入口卡片有 `transform: scale(0.97)` 点击反馈

---

### 3.8 AI 对话页：`node_travel_agent/src/views/Chat.vue`

**页面定位：** 与 AI 进行实时流式对话，获取旅行建议。

#### 3.8.1 核心机制：打字机效果 + SSE 流式

```
用户输入 "推荐三亚景点"
  │
  ├→ messages.push({ role:'user', content:'...' })
  ├→ messages.push({ role:'assistant', content:'' })    ← 创建空 AI 消息槽
  ├→ startTypewriter(aiMsg)                              ← 启动 20ms 间隔定时器
  └→ stream('/chat', { message }, onChunk, onComplete, onError)
        │
        ├── onChunk: feedChars(data.content)  → 逐字推入 typeQueue
        │      └── 定时器每 20ms 从 typeQueue 取一个字符追加到 aiMsg.content
        │
        ├── onComplete: stopTypewriter()  → 清空剩余队列，设置 sending=false
        └── onError: 追加错误信息到 aiMsg.content
```

#### 3.8.2 数据结构

| 变量           | 类型            | 说明                              |
| -------------- | --------------- | --------------------------------- |
| `messages`     | `ref(array)`    | 消息列表 `[{role, content}]`      |
| `inputText`    | `ref(string)`   | 输入框绑定值                       |
| `sending`      | `ref(boolean)`  | 是否正在发送/接收中                  |
| `chatBody`     | `ref(DOM)`      | 消息列表容器 DOM 引用               |
| `typeQueue`    | 模块级数组       | 打字机字符队列                      |
| `typeTimer`    | 模块级 ID        | 打字机 setInterval 句柄             |
| `streamCancel` | 模块级函数       | SSE 取消函数                       |

#### 3.8.3 关键函数

| 函数               | 功能                                                                 |
| ------------------ | -------------------------------------------------------------------- |
| `onSend()`         | 发送消息：校验→添加用户消息→创建空 AI 消息→启动 typing→调用 `stream()` |
| `onStop()`         | 停止生成：调用 `streamCancel()` 取消 SSE 流                            |
| `startTypewriter`  | 清空队列，启动 20ms 定时器逐字输出                                     |
| `feedChars(text)`  | 将字符串拆成字符数组推入 `typeQueue`                                   |
| `stopTypewriter`   | 停止定时器，将剩余字符一次性 flush，更新滚动位置                        |
| `scrollToBottom`   | 将 `chatBody` 滚动到最底部                                             |

#### 3.8.4 生命周期

| 钩子                | 行为                                                                    |
| ------------------- | ----------------------------------------------------------------------- |
| `onMounted`         | 添加 AI 欢迎消息（"你好！我是你的智能旅行助手 🌍..."）                    |
| `onBeforeUnmount`   | 清除 `typeTimer`、调用 `onStop()` 取消未完成的流请求                      |

#### 3.8.5 页面布局

```
┌─────────────────────────────┐
│  van-nav-bar "AI 对话"  ←返回│  ← 固定顶部，left-arrow
├─────────────────────────────┤
│                             │
│  ┌──────┐                  │  ← 用户消息（右对齐，紫渐变气泡）
│  │ 我   │  用户消息内容      │
│  └──────┘                  │
│                             │
│                  ┌──────┐  │  ← AI 消息（左对齐，白底气泡 + 绿色头像）
│                  │ AI   │  │
│                  └──────┘  │
│   AI 回复内容 |               │  ← 闪烁光标（typing 时显示）
│                             │
├─────────────────────────────┤
│ [⏸] [________输入框________] [发送] │  ← 底部固定输入栏
└─────────────────────────────┘
```

#### 3.8.6 样式设计
- 用户消息气泡：`linear-gradient(135deg, #667eea, #764ba2)` 紫蓝渐变，右下角直角
- AI 消息气泡：白色背景 + 阴影，左下角直角
- 打字光标 `|`：CSS 闪烁动画 `@keyframes blink`（0.6s 周期）
- 发送按钮在 `sending` 状态下禁用 + 降低透明度（`opacity: 0.4`）
- 停止按钮：橙红色圆形按钮，仅在 `sending` 时显示
- 输入栏：圆角胶囊形（`border-radius: 24px`），`focus-within` 时出现紫色光晕

---

### 3.9 旅程详情页：`node_travel_agent/src/views/Details.vue`

**页面定位：** 展示 AI 生成的完整旅行计划，包含打字机效果的原始文本 + 结构化数据展示。

#### 3.9.1 数据流

```
进入页面 (onMounted)
  │
  ├→ 从 route.query 读取 destination、budget、days、interests
  └→ fetchTripData()
        │
        ├→ POST /api/plan  发送 { destination, budget, days }
        │
        ├→ 成功：
        │    ├→ tripResult.value = response
        │    └→ startTyping(response.data.plan)   ← 启动打字机逐字展示原始 AI 文本
        │         │
        │         └→ typing = false 后 → 显示结构化区域（概览/行程/预算/贴士）
        │
        └→ 失败：error.value = 错误信息
```

#### 3.9.2 计算属性（从 `tripResult` 取值）

| 计算属性       | 取值路径                                          | 说明               |
| -------------- | ------------------------------------------------- | ------------------ |
| `overview`     | `tripResult.data.parsed.overview`                 | 行程概览对象       |
| `schedule`     | `tripResult.data.parsed.schedule.days`             | 每日行程数组       |
| `budgetData`   | `tripResult.data.parsed.budget`（含 items/total）  | 预算明细           |
| `tips`         | `tripResult.data.parsed.tips`                      | 实用贴士对象       |

#### 3.9.3 页面布局（打字完成后展示）

```
┌────────────────────────────────┐
│  van-nav-bar "XX 旅程详情" ←返回 │
├────────────────────────────────┤
│  📝 AI 为您规划（打字机区域）      │
│  ┌──────────────────────────┐  │
│  │ 一、行程概览              │  │
│  │ 最佳出行季节：春季...      │  │  ← 逐字显现的打字机效果
│  │ ...                      │  │     max-height: 50vh 滚动
│  └──────────────────────────┘  │
│                                │
│  📋 行程概览                    │  ← typing=false 后才显示
│  ├─ 最佳出行季节：春季          │
│  └─ 推荐住宿：xxx              │
│                                │
│  📅 每日行程                    │
│  ┌─ 第 1 天 ────────────────┐ │
│  │ ● 08:00  景点A           │ │
│  │   ⏱ 2小时  💰 100元     │ │
│  │ ● 12:00  午餐            │ │
│  │ ...                      │ │
│  └──────────────────────────┘ │
│  ┌─ 第 2 天 ────────────────┐ │
│  │ ...                      │ │
│  └──────────────────────────┘ │
│                                │
│  💰 预算明细                    │
│  ├─ 交通：xxx 元               │
│  ├─ 住宿：xxx 元               │
│  ├─ 餐饮：xxx 元               │
│  ├─ 门票：xxx 元               │
│  ├─ 其他：xxx 元               │
│  └─ 合计：xxx 元  ← 红色高亮    │
│                                │
│  ⭐ 实用贴士                    │
│  ├─ 交通建议：[列表]            │
│  ├─ 美食推荐：[列表]            │
│  ├─ 注意事项：[列表]            │
│  └─ 省钱技巧：[列表]            │
└────────────────────────────────┘
```

#### 3.9.4 交互状态

| 状态     | 展示内容                                                         |
| -------- | ---------------------------------------------------------------- |
| 加载中   | `van-loading` 旋转 + "AI 正在为您规划旅程..." 文字                 |
| 错误     | `van-empty` 组件 + 错误描述 + "重新请求" 按钮                       |
| 成功     | 打字机区域 → 结构化数据展示（打字完成后）                            |

#### 3.9.5 样式设计
- 每个结构化板块有主题色图标：概览（紫）、行程（绿）、预算（橙红）、贴士（黄）
- 每日行程使用**时间线**样式：蓝色圆点 + 竖线连接各时段
- 每个时间段显示 `time`、`activity`、`duration`（时钟图标）、`cost`（金币图标，红色 tag）
- 预算合计行：顶部 2px 橙红分割线 + 18px 加粗金额
- 页面背景与首页一致：蓝白渐变

---

### 3.10 个人中心页：`node_travel_agent/src/views/Profile.vue`

**页面定位：** 占位页面，仅显示一个 `<h1>我的</h1>` 标题。

> **状态：** 未开发完成，等待后续迭代添加功能（如用户信息、历史规划记录等）。

---

### 3.11 构建配置：`node_travel_agent/vite.config.js`

```js
export default defineConfig({
  plugins: [
    vue(),                                           // Vue SFC 编译
    Components({ resolvers: [VantResolver()] }),     // Vant 组件自动按需导入
  ],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3300',             // 开发时代理到后端
        changeOrigin: true,
      },
    },
  },
})
```

**关键配置说明：**
- `@vitejs/plugin-vue`：支持 `.vue` 单文件组件
- `unplugin-vue-components` + `@vant/auto-import-resolver`：自动按需导入 Vant 组件，无需手动 `import` → 减小打包体积
- **开发代理：** 前端 `localhost:5173/api/*` → 后端 `localhost:3300/api/*`，解决跨域问题

---

### 3.12 前端依赖：`node_travel_agent/package.json`

| 包名                          | 版本    | 用途                         |
| ----------------------------- | ------- | ---------------------------- |
| `vue`                         | ^3.5.34 | 前端框架                     |
| `vue-router`                  | ^4.6.4  | 前端路由                     |
| `vant`                        | ^4.9.24 | 移动端 UI 组件库             |
| `axios`                       | ^1.16.1 | HTTP 请求库                  |
| `vite`                        | ^8.0.12 | 构建工具                     |
| `@vitejs/plugin-vue`          | ^6.0.6  | Vite Vue 插件                |
| `unplugin-vue-components`     | ^32.1.0 | 组件自动导入                 |
| `@vant/auto-import-resolver`  | ^1.3.0  | Vant 组件自动导入解析器       |

---

### 3.13 静态资源

| 文件                          | 说明                           |
| ----------------------------- | ------------------------------ |
| `public/favicon.svg`          | 网站图标（紫色闪电）              |
| `public/icons.svg`            | SVG 图标精灵（GitHub / X / Discord / Bluesky / Docs / Social 图标） |
| `src/assets/hero.png`         | 首页 Hero 区域 Logo 组合图       |
| `src/assets/vite.svg`         | Vite 品牌图标                   |
| `src/assets/vue.svg`          | Vue 品牌图标                    |
| `.vscode/extensions.json`     | VS Code 推荐扩展配置             |

---

## 四、后端文件详解

### 4.1 服务入口：`server/src/index.js`

```js
require('dotenv').config({ path: __dirname + '/.env' })   // 加载环境变量
const express = require('express')
const app = express()

app.use(express.json())                                    // JSON body 解析
app.get('/api/heartbeat', ...)                            // 心跳检测
app.use('/api', travelRouter)                             // 挂载旅行路由

app.listen(PORT, () => ...)                               // 默认端口 3300
```

**功能要点：**
1. 通过 `dotenv` 加载 `.env` 中的 `API_KEY`、`BASE_URL`、`MODEL` 等配置
2. `express.json()` 中间件解析 POST 请求的 JSON Body
3. `/api/heartbeat` GET 接口用于健康检查，返回 `{ status: 'ok' }`
4. 挂载 `travelRouter` 到 `/api` 前缀下
5. 默认监听 3300 端口（可通过 `.env` 中的 `PORT` 覆盖）

---

### 4.2 路由层：`server/src/routers/travel.js`

#### 4.2.1 POST `/api/plan` — 生成旅行规划

**请求体：**
```json
{
  "destination": "三亚",
  "budget": "5000",
  "days": "5"
}
```

**处理流程：**
```
1. 校验 body 必填字段 → 不完整返回 400
2. 调用 travelService.generatePlan({ destination, budget, days })
3. 成功 → res.json({ success: true, data: { destination, budget, days, plan, parsed } })
4. 失败 → res.status(500).json({ success: false, error: '...' })
```

**响应示例：**
```json
{
  "success": true,
  "data": {
    "destination": "三亚",
    "budget": "5000",
    "days": "5",
    "plan": "一、行程概览\n- **最佳出行季节**：...",   ← AI 原始 Markdown 文本
    "parsed": {                                       ← 正则解析后的结构化数据
      "overview": { "最佳出行季节": "11月-次年4月", ... },
      "schedule": { "days": [...] },
      "budget": { "items": {...}, "total": "5000元" },
      "tips": { "交通建议": [...], ... }
    }
  }
}
```

#### 4.2.2 POST `/api/chat` — 流式 AI 对话

**请求体：**
```json
{ "message": "三亚有哪些必吃美食？" }
```

**处理流程：**
```
1. 校验 message 非空 → 不完整返回 400
2. 调用 createStreamResponse(res) 设置 SSE 响应头
3. 调用 travelService.chatStream(message, stream) 逐块推送 AI 回复
4. 错误时发送 SSE error 事件
```

---

### 4.3 业务服务层：`server/src/services/travelService.js`

这是整个项目的**核心业务逻辑**所在，采用单例模式导出。

#### 4.3.1 构造函数 & LLM 初始化

```js
class TravelService {
  constructor() { this.initLLM() }

  initLLM() {
    const apiKey = process.env.API_KEY
    const baseURL = process.env.BASE_URL       // https://api.deepseek.com/v1
    const model = process.env.MODEL            // deepseek-chat

    this.llm = new ChatOpenAI({
      openAIApiKey: apiKey,
      configuration: { baseURL },
      modelName: model,
      temperature: 0.7,
    })
  }
}
```

- 使用 **LangChain** 的 `ChatOpenAI` 类，通过 `configuration.baseURL` 指向 DeepSeek 的 API 端点
- DeepSeek API 兼容 OpenAI SDK 格式，因此可以直接使用 LangChain 的 OpenAI 封装
- `temperature: 0.7` 保证 AI 输出既有创意又不至于过于随机

#### 4.3.2 `generatePlan()` — 生成完整旅行规划

**Prompt 结构：**

| 角色   | 内容                                                                     |
| ------ | ------------------------------------------------------------------------ |
| System | "你是一位资深的旅行规划师，拥有全球旅行经验..."（4 条专业要求）              |
| User   | 包含【目的地】【预算】【天数】的具体信息 + 四大输出结构要求（概览/行程/预算/贴士） |

**User Prompt 要求 AI 按四段输出：**
1. **一、行程概览** — 最佳出行季节、住宿区域、预算范围
2. **二、每日详细行程** — 每天按上午/中午/下午/晚上安排，标注活动/时间/费用
3. **三、预算明细表** — Markdown 表格格式（交通/住宿/餐饮/门票/其他/合计）
4. **四、实用贴士** — 交通建议 / 美食推荐 / 注意事项 / 省钱技巧

**返回值：**
```js
{
  raw: '一、行程概览\n...',        // AI 原始 Markdown 文本
  parsed: { overview, schedule, budget, tips, input }  // 结构化解析结果
}
```

#### 4.3.3 `chatStream()` — 流式对话

**流程：**
```
1. 构造 System Prompt（旅行规划师角色设定）
2. 调用 this.llm.stream([...]) 获得异步迭代器
3. for await (const chunk of chunks):
     stream.send({ content: chunk.content })   ← 逐块推送到 SSE
4. stream.end()
5. 异常时 stream.error(err)
```

#### 4.3.4 Markdown 解析系统（`parsePlan` 及子方法）

这是整个后端最精妙的部分——用**正则表达式**从 AI 返回的不规范 Markdown 中提取结构化数据。

**核心方法 `_section(text, marker)`：**
```js
// 截取两个中文数字标题之间的内容
// 例如：_section(text, '一、行程概览')
// 匹配从 "一、行程概览" 开始，到 "二、" 或 "三、" 等下一个标题前的内容
const re = new RegExp(`${marker}[\\s\\S]*?(?=\\n(?:#{1,4}\\s*)?[一二三四五六七八九十]、|$)`, 'i')
```

**各解析方法：**

| 方法               | 解析目标     | 技术策略                                                                            |
| ------------------ | ------------ | ----------------------------------------------------------------------------------- |
| `parseOverview()`  | 行程概览     | 正则 `/[-*]\s+\*{1,2}([^*]+?)\*{1,2}[：:]\s*(.+?)/g` 匹配 `- **键**：值` 格式        |
| `parseSchedule()`  | 每日行程     | 正则匹配 `第N天` / `Day N` 标题分割 → 调用 `_parseSlots()` 解析各时段                  |
| `_parseSlots()`    | 时段详情     | **三层降级策略：** ①表格格式 `\| 时段 \| 活动 \| 时间 \| 费用 \|` → ②列表格式 `* **时段：**` 带子项 → ③简单 `* **时段：** 文本` |
| `parseBudget()`    | 预算明细表   | 正则 `/^\|\s*([^\|]+?)\s*\|\s*([^\|]+?)\s*\|/gm` 提取 Markdown 表格的两列              |
| `parseTips()`      | 实用贴士     | 先按二级标题/粗体分割出各子类别 → 再用 `/^\s*(\d{1,2})[\.\)、]\s*([^\n]+)/g` 提取编号列表 |

**解析容错设计：**
- 同时支持 `### 一、` 和 `一、` 两种标题格式
- 支持 `- **键**：` / `* **键**：` / `- **键**:` 三种写法
- 预算表格自动跳过表头行（`项目`、`费用`）和分隔行（`---`）
- 行程解析有多层降级策略（表格 → 列表 → 简单行），最大程度兼容 AI 输出的多样性

---

### 4.4 SSE 流工具：`server/src/utils/streamUtils.js`

**导出函数：** `createStreamResponse(res)` → `{ send, end, error }`

#### 功能说明

1. **设置 SSE 响应头：**
   ```
   Content-Type: text/event-stream
   Cache-Control: no-cache
   Connection: keep-alive
   ```

2. **`send(data)`：** 写入 `data: {JSON}\n\n`（标准 SSE 数据块）

3. **`end()`：** 写入 `event: end\ndata: {"done":true}\n\n` 后关闭连接

4. **`error(err)`：** 写入 `event: error\ndata: {"error":"..."}\n\n` 后关闭连接

5. **断连处理：** `res.on('close', () => res.end())` 监听浏览器主动断开

---

### 4.5 环境变量：`server/src/.env`

```
PORT=3300
API_KEY="sk-002d367d14cb4fecacb7ba49ba81d084"
BASE_URL="https://api.deepseek.com/v1"
MODEL="deepseek-chat"
```

| 变量       | 说明                              |
| ---------- | --------------------------------- |
| `PORT`     | Express 服务监听端口（默认 3300）   |
| `API_KEY`  | DeepSeek API 密钥                  |
| `BASE_URL` | DeepSeek API 基础 URL              |
| `MODEL`    | 使用的模型（`deepseek-chat`）       |

> ⚠️ **安全提醒：** `.env` 文件含 API 密钥，不应提交到 Git 仓库。当前 `.gitignore` 未包含 `.env` 文件，建议添加。

---

### 4.6 后端依赖：`server/package.json`

| 包名                | 版本    | 用途                              |
| ------------------- | ------- | --------------------------------- |
| `express`           | ^5.2.1  | Web 框架                          |
| `dotenv`            | ^17.4.2 | 环境变量加载                       |
| `@langchain/core`   | ^0.2.0  | LangChain 核心库                   |
| `@langchain/openai` | ^0.2.0  | LangChain OpenAI 集成（兼容 DeepSeek） |
| `nodemon`           | ^3.1.14 | 开发热重载                         |

**启动脚本：**
- `npm start` → `node src/index.js`（生产）
- `npm run dev` → `nodemon src/index.js`（开发，自动重启）

---

## 五、前后端通信架构

```
┌──────────────────────┐          ┌──────────────────────┐
│    Vue 3 前端        │          │    Express 后端       │
│    (Vite :5173)      │          │    (Node :3300)       │
│                      │          │                      │
│  axios.post('/plan') │──HTTP──▶ │ POST /api/plan       │
│                      │◀─JSON── │ travelService         │
│                      │          │   .generatePlan()    │
│                      │          │   → ChatOpenAI       │
│                      │          │   → DeepSeek API     │
│                      │          │                      │
│  stream('/chat')     │──HTTP──▶ │ POST /api/chat       │
│  (fetch + SSE)       │◀─SSE──  │ travelService         │
│  ReadableStream      │          │   .chatStream()      │
│  逐块解码 → 打字机     │          │   → LLM.stream()     │
│                      │          │   → DeepSeek API     │
└──────────────────────┘          └──────────────────────┘
```

### 两种通信模式对比

| 特性        | `/api/plan`（普通请求）          | `/api/chat`（SSE 流式）              |
| ----------- | ------------------------------- | ------------------------------------ |
| 前端实现    | `axios.post()` → `response.data` | `fetch()` + `ReadableStream` + 手动解析 |
| 后端实现    | `res.json()` 一次性返回           | `res.write()` 逐块推送                |
| 响应格式    | JSON                            | `text/event-stream`                  |
| 用户体验    | 加载中 → 一次显示                 | 逐字打字机效果，实时呈现                |
| 适用场景    | 完整规划生成（耗时较长）           | 对话交互（需要即时反馈）               |

---

## 六、数据流向总结

```
[用户输入]
    │
    ├── 首页表单 ──→ router.push('/details?query') ──→ Details.vue
    │                                                     │
    │                                               fetchTripData()
    │                                                     │
    │                                              POST /api/plan
    │                                                     │
    │                                         travelService.generatePlan()
    │                                                     │
    │                                          ChatOpenAI.invoke(prompts)
    │                                                     │
    │                                                DeepSeek API
    │                                                     │
    │                                           ┌──── 返回 Markdown ────┐
    │                                           │                       │
    │                                      raw 文本               parsePlan()
    │                                           │                正则解析 ↓
    │                                           │          { overview, schedule,
    │                                           │            budget, tips }
    │                                           └──────┬────────┘
    │                                            res.json({ data: { plan, parsed } })
    │                                                     │
    │                                          Details.vue 接收
    │                                           ├→ startTyping(raw)  打字机展示
    │                                           └→ computed(parsed)  结构化展示
    │
    └── 对话输入 ──→ Chat.vue
                         │
                   stream('/chat')
                         │
              travelService.chatStream()
                         │
                   LLM.stream()
                         │
                    DeepSeek API (流式)
                         │
              for await (chunk) → stream.send({ content })
                         │
                   SSE data 块 → onChunk → feedChars → 打字机输出
```

---

## 七、设计亮点与特色

### 前端

| 亮点               | 说明                                                                     |
| ------------------ | ------------------------------------------------------------------------ |
| **打字机效果**      | Chat 和 Details 页面都实现了逐字显示效果的打字机，使用 `setInterval` + 字符队列实现 |
| **SSE 流式通信**    | 手动实现 SSE 协议解析（支持 `event:`、`data:` 行），兼容 AbortController 取消 |
| **暗色模式**        | 全局 CSS 变量 + `prefers-color-scheme: dark` 媒体查询，自动跟随系统主题     |
| **组件自动导入**    | `unplugin-vue-components` + Vant Resolver，无需手动 import，按需打包       |
| **渐变设计语言**    | 多处使用 `linear-gradient` 紫色/绿色/橙红渐变，统一的视觉风格               |
| **移动端适配**      | `viewport` 响应式 + `safe-area-inset-bottom` + `env()` 安全区适配          |

### 后端

| 亮点                | 说明                                                                     |
| ------------------- | ------------------------------------------------------------------------ |
| **三层降级解析**     | Markdown 解析对 AI 输出采用"表格 → 列表 → 简单行"三级降级策略，容错性强    |
| **正则结构化提取**   | 用纯正则从自由文本中提取 structured data，无需额外 AI 调用                  |
| **OpenAI 兼容层**    | 通过 LangChain `ChatOpenAI` + `baseURL` 配置接入 DeepSeek，代码与模型解耦  |
| **SSE 流封装**       | `createStreamResponse` 工厂函数，提供 `send/end/error` 统一接口            |
| **单例服务模式**     | `TravelService` 实例化一次，LLM 连接复用                                   |

---

## 八、待完善事项

| 编号 | 类别     | 描述                                                         |
| ---- | -------- | ------------------------------------------------------------ |
| 1    | 安全     | `.env` 中的 API_KEY 硬编码在源码中，应通过环境变量或密钥管理服务注入 |
| 2    | 安全     | `.gitignore` 未包含 `.env`，存在密钥泄露风险                    |
| 3    | 功能     | `Profile.vue` 为占位页面，尚未实现个人中心功能                  |
| 4    | 功能     | 首页 `interests` 参数传递到 Details 页面后未在 `/plan` 请求中使用 |
| 5    | 功能     | 无历史记录存储（对话刷新后丢失）                                |
| 6    | 错误处理  | 前端错误提示较简单，可增加重试机制和更友好的错误分类             |
| 7    | 配置     | `travelService.js` 中备选模型名 `DeepSeek-V4-Flash` 与实际 `.env` 中的 `deepseek-chat` 不一致 |
| 8    | 部署     | Vite proxy 仅用于开发环境，生产部署需配置 Nginx 反向代理或 CORS  |

---

## 九、本地运行指南

### 1. 启动后端

```bash
cd server
npm install
npm run dev       # nodemon 热重载，监听 :3300
```

### 2. 启动前端

```bash
cd node_travel_agent
npm install
npm run dev       # Vite 开发服务器，监听 :5173
```

### 3. 访问

浏览器打开 `http://localhost:5173`，Vite 自动将 `/api` 请求代理到 `localhost:3300`。

---

> **文档版本：** v1.0 | **生成工具：** Claude Code | **项目路径：** `E:\JAVA\Node\node_travel_agent`
