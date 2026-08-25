import { defineStore } from 'pinia'
import { ref } from 'vue'
import { io, type Socket } from 'socket.io-client'
import { notificationApi } from '@/api'
import { useAuthStore } from '@/stores/authStore'

export const useNotificationStore = defineStore('notification', () => {
  const unreadCount = ref(0)
  const recent = ref<any[]>([])
  const notifications = ref<any[]>([])
  const total = ref(0)

  let socket: Socket | null = null
  let pollTimer: ReturnType<typeof setInterval> | null = null

  const fetchUnreadCount = async () => {
    try {
      const res: any = await notificationApi.getUnreadCount()
      unreadCount.value = res.count
    } catch (error) {
      // 未读数拉取失败不打扰用户，等下一次轮询
    }
  }

  const fetchRecent = async () => {
    try {
      const res: any = await notificationApi.getList({ page: 1, pageSize: 5 })
      recent.value = res.list
    } catch (error) {
      // ignore
    }
  }

  const fetchList = async (params?: any) => {
    const res: any = await notificationApi.getList(params)
    notifications.value = res.list
    total.value = res.total
    return res
  }

  const markRead = async (item: any) => {
    if (item.readAt) return
    await notificationApi.markRead(item.id)
    item.readAt = new Date().toISOString()
    item.status = 'read'
    await fetchUnreadCount()
  }

  const markAllRead = async () => {
    await notificationApi.markAllRead()
    unreadCount.value = 0
    await fetchRecent()
  }

  const connectSocket = () => {
    const authStore = useAuthStore()
    if (!authStore.token || socket) return
    socket = io({
      auth: { token: authStore.token },
      transports: ['websocket', 'polling']
    })
    socket.on('notification:new', () => {
      fetchUnreadCount()
      fetchRecent()
    })
    socket.on('connect', () => {
      fetchUnreadCount()
      fetchRecent()
    })
  }

  const disconnectSocket = () => {
    if (socket) {
      socket.disconnect()
      socket = null
    }
  }

  const startPolling = () => {
    if (pollTimer) return
    pollTimer = setInterval(() => {
      fetchUnreadCount()
    }, 60000)
  }

  const stopPolling = () => {
    if (pollTimer) {
      clearInterval(pollTimer)
      pollTimer = null
    }
  }

  const init = () => {
    fetchUnreadCount()
    fetchRecent()
    connectSocket()
    startPolling()
  }

  const destroy = () => {
    disconnectSocket()
    stopPolling()
    unreadCount.value = 0
    recent.value = []
  }

  return {
    unreadCount,
    recent,
    notifications,
    total,
    fetchUnreadCount,
    fetchRecent,
    fetchList,
    markRead,
    markAllRead,
    init,
    destroy,
    connectSocket,
    disconnectSocket
  }
})
