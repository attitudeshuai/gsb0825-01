import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { io, Socket } from 'socket.io-client'
import { notificationApi } from '@/api'
import { useAuthStore } from './authStore'

interface Notification {
  id: number
  type: string
  title: string
  content: string
  recipientId: number
  relatedId: number
  relatedType: string
  channel: string
  status: string
  sentAt: string
  readAt: string | null
  createdAt: string
}

let socket: Socket | null = null

export const useNotificationStore = defineStore('notification', () => {
  const notifications = ref<Notification[]>([])
  const unreadCount = ref(0)
  const loading = ref(false)
  const panelVisible = ref(false)

  const unreadNotifications = computed(() =>
    notifications.value.filter(n => !n.readAt)
  )

  const connectSocket = () => {
    const authStore = useAuthStore()
    if (!authStore.token || socket) return

    const baseURL = import.meta.env.VITE_API_BASE_URL || '/api'
    const socketURL = baseURL.replace('/api', '')

    socket = io(socketURL || window.location.origin, {
      auth: { token: authStore.token },
      transports: ['websocket', 'polling']
    })

    socket.on('connect', () => {
      console.log('通知服务已连接')
    })

    socket.on('notification:new', (notification: Notification) => {
      notifications.value.unshift(notification)
      unreadCount.value += 1
    })

    socket.on('disconnect', () => {
      console.log('通知服务已断开')
    })
  }

  const disconnectSocket = () => {
    if (socket) {
      socket.disconnect()
      socket = null
    }
  }

  const fetchNotifications = async (params?: any) => {
    loading.value = true
    try {
      const res: any = await notificationApi.getList({
        page: 1,
        pageSize: 20,
        channel: 'in_app',
        ...params
      })
      notifications.value = res.list || []
    } finally {
      loading.value = false
    }
  }

  const fetchUnreadCount = async () => {
    try {
      const res: any = await notificationApi.getUnreadCount()
      unreadCount.value = res.count
    } catch (error) {
      console.error('获取未读通知数失败:', error)
    }
  }

  const markAsRead = async (id: number) => {
    await notificationApi.markAsRead(id)
    const notification = notifications.value.find(n => n.id === id)
    if (notification && !notification.readAt) {
      notification.readAt = new Date().toISOString()
      notification.status = 'read'
      unreadCount.value = Math.max(0, unreadCount.value - 1)
    }
  }

  const markAllRead = async () => {
    await notificationApi.markAllRead()
    notifications.value.forEach(n => {
      if (!n.readAt) {
        n.readAt = new Date().toISOString()
        n.status = 'read'
      }
    })
    unreadCount.value = 0
  }

  const deleteNotification = async (id: number) => {
    await notificationApi.delete(id)
    const idx = notifications.value.findIndex(n => n.id === id)
    if (idx !== -1) {
      const n = notifications.value[idx]
      if (!n.readAt) {
        unreadCount.value = Math.max(0, unreadCount.value - 1)
      }
      notifications.value.splice(idx, 1)
    }
  }

  const togglePanel = () => {
    panelVisible.value = !panelVisible.value
    if (panelVisible.value && notifications.value.length === 0) {
      fetchNotifications()
    }
  }

  const closePanel = () => {
    panelVisible.value = false
  }

  return {
    notifications,
    unreadCount,
    unreadNotifications,
    loading,
    panelVisible,
    connectSocket,
    disconnectSocket,
    fetchNotifications,
    fetchUnreadCount,
    markAsRead,
    markAllRead,
    deleteNotification,
    togglePanel,
    closePanel
  }
})
