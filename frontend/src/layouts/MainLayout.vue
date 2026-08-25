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
        <el-menu-item index="/notifications">
          <el-icon><Bell /></el-icon>
          <span>通知中心</span>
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
          <el-badge
            :value="notificationStore.unreadCount"
            :hidden="!notificationStore.unreadCount"
            :max="99"
            class="notification-badge"
          >
            <el-icon class="bell-icon" @click="router.push('/notifications')"><Bell /></el-icon>
          </el-badge>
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
import { useAuthStore } from '@/stores/authStore'
import { useNotificationStore } from '@/stores/notificationStore'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()
const notificationStore = useNotificationStore()

let unreadTimer: ReturnType<typeof setInterval> | null = null

const activeMenu = computed(() => route.path)
const pageTitle = computed(() => route.meta.title as string || '')

const handleCommand = (command: string) => {
  if (command === 'logout') {
    ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning'
    }).then(() => {
      authStore.logout()
      router.push('/login')
    }).catch(() => {})
  } else if (command === 'profile') {
    ElMessageBox.alert('个人信息功能开发中...', '提示')
  }
}

onMounted(() => {
  if (authStore.token && !authStore.user) {
    authStore.fetchProfile()
  }
  notificationStore.fetchUnreadCount()
  unreadTimer = setInterval(() => {
    notificationStore.fetchUnreadCount()
  }, 30000)
})

onUnmounted(() => {
  if (unreadTimer) {
    clearInterval(unreadTimer)
  }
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

.user-info .el-icon {
  margin: 0 5px;
}

.notification-badge {
  margin-right: 20px;
}

.bell-icon {
  font-size: 20px;
  color: #374151;
  cursor: pointer;
  vertical-align: middle;
}

.bell-icon:hover {
  color: #409eff;
}

.main-content {
  background-color: #f5f7fa;
  padding: 20px;
  overflow: auto;
}
</style>
