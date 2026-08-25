import { defineStore } from 'pinia'
import { ref } from 'vue'
import { notificationApi } from '@/api'

export const useNotificationStore = defineStore('notification', () => {
  const unreadCount = ref(0)

  const fetchUnreadCount = async () => {
    try {
      const res: any = await notificationApi.getUnreadCount()
      unreadCount.value = res.count
    } catch (error) {
      console.error('获取未读通知数失败:', error)
    }
  }

  return {
    unreadCount,
    fetchUnreadCount
  }
})
