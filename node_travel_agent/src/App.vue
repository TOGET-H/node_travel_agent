<script setup>
import { ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'

const router = useRouter()
const route = useRoute()
const active = ref(0)

watch(
  () => route.path,
  (path) => {
    if (path === '/chat') active.value = 1
    else if (path === '/profile') active.value = 2
    else active.value = 0
  },
  { immediate: true }
)

function onTabChange(index) {
  if (index === 0) router.push('/')
  else if (index === 1) router.push('/chat')
  else if (index === 2) router.push('/profile')
}
</script>

<template>
  <router-view />
  <van-tabbar v-model="active" @change="onTabChange">
    <van-tabbar-item icon="home-o">首页</van-tabbar-item>
    <van-tabbar-item icon="chat-o">对话</van-tabbar-item>
    <van-tabbar-item icon="user-o">我的</van-tabbar-item>
  </van-tabbar>
</template>

<style>
body {
  padding-bottom: 50px;
}
</style>
