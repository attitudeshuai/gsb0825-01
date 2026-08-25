import { defineStore } from 'pinia'
import { ref } from 'vue'
import { dashboardApi, targetApi, alertApi, ticketApi } from '@/api'

export const useOpsStore = defineStore('ops', () => {
  const stats = ref<any>(null)
  const recentAlerts = ref<any[]>([])
  const targets = ref<any[]>([])
  const alertEvents = ref<any[]>([])
  const tickets = ref<any[]>([])

  const fetchStats = async () => {
    try {
      const res: any = await dashboardApi.getStats()
      stats.value = res
    } catch (error) {
      console.error('获取统计数据失败:', error)
    }
  }

  const fetchRecentAlerts = async (limit = 10) => {
    try {
      const res: any = await dashboardApi.getRecentAlerts({ limit })
      recentAlerts.value = res
    } catch (error) {
      console.error('获取最近告警失败:', error)
    }
  }

  const fetchTargets = async (params?: any) => {
    try {
      const res: any = await targetApi.getList(params)
      targets.value = res.list
    } catch (error) {
      console.error('获取监控目标失败:', error)
    }
  }

  const fetchAlertEvents = async (params?: any) => {
    try {
      const res: any = await alertApi.getEvents(params)
      alertEvents.value = res.list
    } catch (error) {
      console.error('获取告警事件失败:', error)
    }
  }

  const fetchTickets = async (params?: any) => {
    try {
      const res: any = await ticketApi.getList(params)
      tickets.value = res.list
    } catch (error) {
      console.error('获取工单列表失败:', error)
    }
  }

  return {
    stats,
    recentAlerts,
    targets,
    alertEvents,
    tickets,
    fetchStats,
    fetchRecentAlerts,
    fetchTargets,
    fetchAlertEvents,
    fetchTickets
  }
})
