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
          <el-popover placement="bottom-end" :width="400" trigger="click" popper-class="notify-popover">
            <template #reference>
              <el-badge
                :value="notificationStore.unreadCount"
                :max="99"
                :hidden="notificationStore.unreadCount === 0"
                class="notify-badge"
              >
                <el-icon class="bell-icon"><Bell /></el-icon>
              </el-badge>
            </template>
            <div class="notify-panel">
              <div class="notify-panel-header">
                <span class="notify-panel-title">
                  通知
                  <el-tag v-if="notificationStore.unreadCount > 0" type="danger" size="small" effect="dark">
                    {{ notificationStore.unreadCount }} 未读
                  </el-tag>
                </span>
                <el-button type="primary" link size="small" @click="handleMarkAllRead">全部已读</el-button>
              </div>
              <div class="notify-list">
                <div
                  v-for="item in notificationStore.recent"
                  :key="item.id"
                  class="notify-item"
                  :class="{ unread: !item.readAt }"
                  @click="handleNotifyClick(item)"
                >
                  <div class="notify-item-title">
                    <span v-if="!item.readAt" class="unread-dot"></span>
                    <span>{{ item.title }}</span>
                  </div>
                  <div class="notify-item-content">{{ item.content }}</div>
                  <div class="notify-item-time">{{ formatTime(item.createdAt) }}</div>
                </div>
                <el-empty v-if="notificationStore.recent.length === 0" description="暂无通知" :image-size="60" />
              </div>
              <div class="notify-panel-footer">
                <el-button type="primary" link size="small" @click="goNotificationCenter">查看全部</el-button>
              </div>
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
import { computed, onMounted, onUnmounted } from 'vue'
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

const formatTime = (time: string) => {
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss')
}

const handleCommand = (command: string) => {
  if (command === 'logout') {
    ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    }).then(() => {
      notificationStore.destroy()
      authStore.logout()
      router.push('/login')
    }).catch(() => {})
  } else if (command === 'profile') {
    ElMessageBox.alert('个人信息功能开发中...', '提示')
  }
}

const handleMarkAllRead = async () => {
  await notificationStore.markAllRead()
}

const goNotificationCenter = () => {
  router.push('/notifications')
}

const handleNotifyClick = async (item: any) => {
  await notificationStore.markRead(item)
  if (item.relatedType === 'AlertEvent') {
    router.push('/alert-events')
  }
}

onMounted(() => {
  if (authStore.token && !authStore.user) {
    authStore.fetchProfile()
  }
  if (authStore.token) {
    notificationStore.init()
  }
})

onUnmounted(() => {
  notificationStore.destroy()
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

.header-right {
  display: flex;
  align-items: center;
}

.notify-badge {
  margin-right: 24px;
  display: flex;
  align-items: center;
}

.bell-icon {
  font-size: 20px;
  cursor: pointer;
  color: #606266;
}

.bell-icon:hover {
  color: #409eff;
}

.user-info {
  display: flex;
  align-items: center;
  cursor: pointer;
  color: #374151;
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

<style>
.notify-popover.el-popover.el-popper {
  padding: 0;
}

.notify-panel {
  width: 100%;
}

.notify-panel-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 14px;
  border-bottom: 1px solid #ebeef5;
}

.notify-panel-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: bold;
  color: #303133;
}

.notify-list {
  max-height: 360px;
  overflow-y: auto;
}

.notify-item {
  padding: 10px 14px;
  cursor: pointer;
  border-bottom: 1px solid #f2f6fc;
}

.notify-item:hover {
  background-color: #f5f7fa;
}

.notify-item-title {
  display: flex;
  align-items: center;
  font-size: 13px;
  color: #303133;
  line-height: 1.4;
}

.notify-item.unread .notify-item-title {
  font-weight: bold;
}

.unread-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #f56c6c;
  margin-right: 6px;
  flex-shrink: 0;
}

.notify-item-content {
  margin-top: 4px;
  font-size: 12px;
  color: #909399;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.notify-item-time {
  margin-top: 4px;
  font-size: 12px;
  color: #c0c4cc;
}

.notify-panel-footer {
  text-align: center;
  padding: 8px 0;
  border-top: 1px solid #ebeef5;
}
</style>
