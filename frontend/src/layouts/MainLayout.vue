<template>
  <el-container class="layout-container">
    <el-aside width="220px" class="sidebar">
      <div class="logo">
        <el-icon><Monitor /></el-icon>
        <span>运维监控平台</span>
      </div>
      <el-menu
        :default-active="activeMenu"
        class="sidebar-menu"
        router
        background-color="#1f2937"
        text-color="#9ca3af"
        active-text-color="#ffffff"
      >
        <el-menu-item index="/dashboard">
          <el-icon><DataLine /></el-icon>
          <span>监控概览</span>
        </el-menu-item>
        <el-menu-item index="/targets">
          <el-icon><Monitor /></el-icon>
          <span>监控对象</span>
        </el-menu-item>
        <el-menu-item index="/metrics">
          <el-icon><TrendCharts /></el-icon>
          <span>监控指标</span>
        </el-menu-item>
        <el-menu-item index="/alert-rules">
          <el-icon><Setting /></el-icon>
          <span>告警规则</span>
        </el-menu-item>
        <el-menu-item index="/alert-events">
          <el-icon><Warning /></el-icon>
          <span>告警事件</span>
        </el-menu-item>
        <el-menu-item index="/tickets">
          <el-icon><Tickets /></el-icon>
          <span>运维工单</span>
        </el-menu-item>
        <el-menu-item index="/ops-screen">
          <el-icon><FullScreen /></el-icon>
          <span>运维大屏</span>
        </el-menu-item>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <div class="header-left">
          <el-breadcrumb separator="/">
            <el-breadcrumb-item :to="{ path: '/' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item>{{ pageTitle }}</el-breadcrumb-item>
          </el-breadcrumb>
        </div>
        <div class="header-right">
          <el-popover
            placement="bottom-end"
            :width="360"
            trigger="click"
            @show="handleOpenNotifications"
          >
            <template #reference>
              <el-badge :value="notificationStore.unreadCount" :hidden="notificationStore.unreadCount === 0" :max="99" class="bell-badge">
                <el-icon class="bell-icon"><Bell /></el-icon>
              </el-badge>
            </template>
            <div class="notify-panel">
              <div class="notify-header">
                <span>通知中心</span>
                <el-button
                  type="primary"
                  link
                  :disabled="notificationStore.unreadCount === 0"
                  @click="handleMarkAllRead"
                >全部已读</el-button>
              </div>
              <el-scrollbar max-height="360px">
                <div v-if="notificationStore.list.length === 0" class="notify-empty">
                  暂无通知
                </div>
                <div
                  v-for="item in notificationStore.list"
                  :key="item.id"
                  class="notify-item"
                  :class="{ unread: item.status !== 'read' }"
                  @click="handleReadItem(item)"
                >
                  <div class="notify-title">
                    <span class="dot" v-if="item.status !== 'read'"></span>
                    {{ item.title }}
                  </div>
                  <div class="notify-content">{{ item.content }}</div>
                  <div class="notify-time">{{ formatTime(item.createdAt) }}</div>
                </div>
              </el-scrollbar>
            </div>
          </el-popover>
          <el-dropdown @command="handleCommand">
            <span class="user-info">
              <el-icon><User /></el-icon>
              {{ authStore.user?.realName || authStore.user?.username }}
              <el-icon class="el-icon--right"><ArrowDown /></el-icon>
            </span>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item command="profile">个人信息</el-dropdown-item>
                <el-dropdown-item command="logout" divided>退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>
      <el-main class="main-content">
        <router-view />
      </el-main>
    </el-container>
  </el-container>
</template>

<script setup lang="ts">
import { computed, onMounted, watch, onBeforeUnmount } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { useAuthStore } from '@/stores/authStore'
import { useNotificationStore } from '@/stores/notificationStore'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const notificationStore = useNotificationStore()

const activeMenu = computed(() => route.path)
const pageTitle = computed(() => route.meta.title as string || '')

const formatTime = (time: string) => (time ? dayjs(time).format('MM-DD HH:mm') : '')

// 打开通知面板时刷新最新列表
const handleOpenNotifications = () => {
  notificationStore.fetchList()
}

const handleReadItem = (item: any) => {
  if (item.status !== 'read') {
    notificationStore.markRead(item.id)
  }
  // 告警类通知点击后跳转到告警事件列表
  if (item.relatedType === 'alert_event') {
    router.push('/alert-events')
  }
}

const handleMarkAllRead = () => {
  notificationStore.markAllRead()
}

// 初始化通知：拉取未读数并建立实时连接
const initNotifications = () => {
  if (authStore.user?.id) {
    notificationStore.fetchUnreadCount()
    notificationStore.connect()
  }
}

const handleCommand = (command: string) => {
  if (command === 'logout') {
    ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    }).then(() => {
      notificationStore.disconnect()
      authStore.logout()
      router.push('/login')
    }).catch(() => {})
  } else if (command === 'profile') {
    ElMessageBox.alert('个人信息功能开发中...', '提示')
  }
}

onMounted(async () => {
  if (authStore.token && !authStore.user) {
    await authStore.fetchProfile()
  }
  initNotifications()
})

// 用户信息异步加载完成后再初始化通知
watch(() => authStore.user?.id, (id) => {
  if (id) initNotifications()
})

onBeforeUnmount(() => {
  notificationStore.disconnect()
})
</script>

<style scoped>
.layout-container {
  height: 100%;
}

.sidebar {
  background-color: #1f2937;
  height: 100%;
}

.logo {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 60px;
  color: #ffffff;
  font-size: 18px;
  font-weight: bold;
  border-bottom: 1px solid #374151;
}

.logo .el-icon {
  font-size: 24px;
  margin-right: 10px;
}

.sidebar-menu {
  border: none;
}

.header {
  background-color: #ffffff;
  border-bottom: 1px solid #e5e7eb;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 20px;
}

.user-info {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: #374151;
}

.header-right {
  display: flex;
  align-items: center;
  gap: 20px;
}

.bell-badge {
  display: flex;
  align-items: center;
  cursor: pointer;
}

.bell-icon {
  font-size: 20px;
  color: #374151;
}

.notify-panel {
  display: flex;
  flex-direction: column;
}

.notify-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 4px 8px;
  border-bottom: 1px solid #ebeef5;
  font-weight: 600;
  color: #303133;
}

.notify-empty {
  text-align: center;
  color: #909399;
  padding: 24px 0;
  font-size: 13px;
}

.notify-item {
  padding: 10px 6px;
  border-bottom: 1px solid #f2f3f5;
  cursor: pointer;
  transition: background-color 0.2s;
}

.notify-item:hover {
  background-color: #f5f7fa;
}

.notify-item.unread {
  background-color: #f0f7ff;
}

.notify-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  display: flex;
  align-items: center;
}

.notify-title .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background-color: #f56c6c;
  margin-right: 6px;
  flex-shrink: 0;
}

.notify-content {
  font-size: 12px;
  color: #606266;
  margin-top: 4px;
  white-space: pre-wrap;
  word-break: break-all;
}

.notify-time {
  font-size: 11px;
  color: #909399;
  margin-top: 4px;
}

.user-info .el-icon {
  margin: 0 5px;
}

.main-content {
  background-color: #f5f7fa;
  padding: 20px;
  overflow: auto;
}
</style>
