import { defineStore } from 'pinia'
import { ref } from 'vue'
import { io, Socket } from 'socket.io-client'
import { ElNotification } from 'element-plus'
import { notificationApi } from '@/api'
import { useAuthStore } from '@/stores/authStore'

export const useNotificationStore = defineStore('notification', () => {
  const list = ref<any[]>([])
  const unreadCount = ref(0)
  let socket: Socket | null = null

  const fetchUnreadCount = async () => {
    try {
      const res: any = await notificationApi.getUnreadCount()
      unreadCount.value = res.count || 0
    } catch (error) {
      console.error('获取未读数量失败:', error)
    }
  }

  const fetchList = async (unreadOnly = false) => {
    try {
      const res: any = await notificationApi.getList({ pageSize: 50, unreadOnly })
      list.value = res.list || []
    } catch (error) {
      console.error('获取通知列表失败:', error)
    }
  }

  const markRead = async (id: number) => {
    await notificationApi.markRead(id)
    const item = list.value.find((n) => n.id === id)
    if (item && item.status !== 'read') {
      item.status = 'read'
      unreadCount.value = Math.max(0, unreadCount.value - 1)
    }
  }

  const markAllRead = async () => {
    await notificationApi.markAllRead()
    list.value.forEach((n) => (n.status = 'read'))
    unreadCount.value = 0
  }

  // 建立 socket 连接，登录后接收实时告警通知
  const connect = () => {
    const authStore = useAuthStore()
    if (!authStore.user?.id || socket) return

    const baseURL = import.meta.env.VITE_SOCKET_URL || window.location.origin
    socket = io(baseURL, { transports: ['websocket', 'polling'] })

    socket.on('connect', () => {
      socket?.emit('register', authStore.user?.id)
    })

    socket.on('notification:new', (payload: any) => {
      unreadCount.value += 1
      list.value.unshift({ ...payload, status: 'sent' })
      ElNotification({
        title: payload.title || '新告警通知',
        message: payload.content || '',
        type: 'warning',
        duration: 6000
      })
    })
  }

  const disconnect = () => {
    if (socket) {
      socket.disconnect()
      socket = null
    }
    list.value = []
    unreadCount.value = 0
  }

  return {
    list,
    unreadCount,
    fetchUnreadCount,
    fetchList,
    markRead,
    markAllRead,
    connect,
    disconnect
  }
})
