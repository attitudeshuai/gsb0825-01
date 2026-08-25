<template>
  <el-popover
    placement="bottom-end"
    :width="380"
    trigger="click"
    v-model:visible="visible"
    popper-class="notification-popover"
  >
    <template #reference>
      <div class="notification-trigger" @click="handleToggle">
        <el-badge :value="store.unreadCount" :hidden="store.unreadCount === 0" :max="99">
          <el-icon :size="20" class="bell-icon"><Bell /></el-icon>
        </el-badge>
      </div>
    </template>

    <div class="notification-panel">
      <div class="notification-header">
        <span class="title">通知中心</span>
        <el-button
          v-if="store.unreadCount > 0"
          type="primary"
          link
          size="small"
          @click="handleMarkAllRead"
        >
          全部已读
        </el-button>
      </div>

      <div class="notification-list" v-loading="store.loading">
        <div v-if="store.notifications.length === 0 && !store.loading" class="empty">
          <el-empty description="暂无通知" :image-size="60" />
        </div>
        <div
          v-for="item in store.notifications"
          :key="item.id"
          class="notification-item"
          :class="{ unread: !item.readAt }"
          @click="handleItemClick(item)"
        >
          <div class="item-dot" v-if="!item.readAt"></div>
          <div class="item-content">
            <div class="item-title">{{ item.title }}</div>
            <div class="item-time">{{ formatTime(item.createdAt) }}</div>
          </div>
          <el-icon
            v-if="!item.readAt"
            class="item-check"
            @click.stop="handleMarkRead(item.id)"
            title="标为已读"
          >
            <Check />
          </el-icon>
        </div>
      </div>

      <div class="notification-footer" v-if="store.notifications.length > 0">
        <span class="footer-tip">仅显示最近 20 条通知</span>
      </div>
    </div>
  </el-popover>
</template>

<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import dayjs from 'dayjs'
import { useNotificationStore } from '@/stores/notificationStore'
import { useAuthStore } from '@/stores/authStore'

const store = useNotificationStore()
const authStore = useAuthStore()
const router = useRouter()

const visible = ref(false)

watch(visible, (val) => {
  if (val && store.notifications.length === 0) {
    store.fetchNotifications()
  }
})

const handleToggle = () => {
  visible.value = !visible.value
}

const handleMarkRead = async (id: number) => {
  await store.markAsRead(id)
}

const handleMarkAllRead = async () => {
  await store.markAllRead()
}

const handleItemClick = (item: any) => {
  if (!item.readAt) {
    store.markAsRead(item.id)
  }
  if (item.relatedType === 'alert_event' && item.relatedId) {
    visible.value = false
    router.push('/alert-events')
  }
}

const formatTime = (time: string) => {
  return dayjs(time).format('MM-DD HH:mm')
}

onMounted(() => {
  if (authStore.token) {
    store.fetchUnreadCount()
    store.connectSocket()
  }
})
</script>

<style scoped>
.notification-trigger {
  cursor: pointer;
  display: flex;
  align-items: center;
  padding: 0 12px;
  height: 100%;
}

.bell-icon {
  color: #374151;
  cursor: pointer;
  transition: color 0.2s;
}

.bell-icon:hover {
  color: #409eff;
}

.notification-panel {
  margin: -12px -16px;
}

.notification-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #e5e7eb;
}

.notification-header .title {
  font-weight: 600;
  font-size: 15px;
  color: #1f2937;
}

.notification-list {
  max-height: 400px;
  overflow-y: auto;
}

.notification-item {
  display: flex;
  align-items: center;
  padding: 10px 16px;
  cursor: pointer;
  transition: background-color 0.2s;
  border-bottom: 1px solid #f3f4f6;
  position: relative;
}

.notification-item:hover {
  background-color: #f9fafb;
}

.notification-item.unread {
  background-color: #f0f7ff;
}

.notification-item.unread:hover {
  background-color: #e6f0ff;
}

.item-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background-color: #f56c6c;
  flex-shrink: 0;
  margin-right: 10px;
}

.notification-item:not(.unread) .item-dot {
  width: 0;
  height: 0;
  margin: 0;
}

.item-content {
  flex: 1;
  min-width: 0;
}

.item-title {
  font-size: 13px;
  color: #1f2937;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.item-time {
  font-size: 12px;
  color: #9ca3af;
  margin-top: 2px;
}

.item-check {
  color: #409eff;
  font-size: 16px;
  margin-left: 8px;
  flex-shrink: 0;
  padding: 4px;
  border-radius: 4px;
}

.item-check:hover {
  background-color: #ecf5ff;
}

.notification-footer {
  padding: 10px 16px;
  text-align: center;
  border-top: 1px solid #e5e7eb;
}

.footer-tip {
  font-size: 12px;
  color: #9ca3af;
}

.empty {
  padding: 20px;
}
</style>
