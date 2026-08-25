import axios, { AxiosInstance, AxiosRequestConfig } from 'axios'
import { ElMessage } from 'element-plus'
import { useAuthStore } from '@/stores/authStore'

const service: AxiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000
})

service.interceptors.request.use(
  (config) => {
    const authStore = useAuthStore()
    if (authStore.token) {
      config.headers.Authorization = `Bearer ${authStore.token}`
    }
    return config
  },
  (error) => {
    return Promise.reject(error)
  }
)

service.interceptors.response.use(
  (response) => {
    const res = response.data
    if (!res.success) {
      ElMessage.error(res.message || '请求失败')
      return Promise.reject(new Error(res.message || '请求失败'))
    }
    return res.data
  },
  (error) => {
    if (error.response?.status === 401) {
      const authStore = useAuthStore()
      authStore.logout()
      window.location.href = '/login'
    }
    ElMessage.error(error.message || '网络错误')
    return Promise.reject(error)
  }
)

export const authApi = {
  login: (data: { username: string; password: string }) =>
    service.post('/auth/login', data),
  getProfile: () => service.get('/auth/profile'),
  changePassword: (data: { oldPassword: string; newPassword: string }) =>
    service.post('/auth/change-password', data),
  getUsers: () => service.get('/auth/users')
}

export const targetApi = {
  getList: (params?: any) => service.get('/targets', { params }),
  getDetail: (id: number) => service.get(`/targets/${id}`),
  create: (data: any) => service.post('/targets', data),
  update: (id: number, data: any) => service.put(`/targets/${id}`, data),
  delete: (id: number) => service.delete(`/targets/${id}`),
  getMetrics: (id: number, params?: any) =>
    service.get(`/targets/${id}/metrics`, { params })
}

export const alertApi = {
  getRules: (params?: any) => service.get('/alerts/rules', { params }),
  createRule: (data: any) => service.post('/alerts/rules', data),
  updateRule: (id: number, data: any) => service.put(`/alerts/rules/${id}`, data),
  deleteRule: (id: number) => service.delete(`/alerts/rules/${id}`),
  getEvents: (params?: any) => service.get('/alerts/events', { params }),
  acknowledgeEvent: (id: number) => service.post(`/alerts/events/${id}/acknowledge`),
  resolveEvent: (id: number, data: any) =>
    service.post(`/alerts/events/${id}/resolve`, data),
  ignoreEvent: (id: number) => service.post(`/alerts/events/${id}/ignore`)
}

export const ticketApi = {
  getList: (params?: any) => service.get('/tickets', { params }),
  getDetail: (id: number) => service.get(`/tickets/${id}`),
  create: (data: any) => service.post('/tickets', data),
  update: (id: number, data: any) => service.put(`/tickets/${id}`, data),
  start: (id: number) => service.post(`/tickets/${id}/start`),
  resolve: (id: number, data: any) =>
    service.post(`/tickets/${id}/resolve`, data),
  close: (id: number) => service.post(`/tickets/${id}/close`)
}

export const metricApi = {
  report: (data: any) => service.post('/metrics/report', data),
  getLatest: (params: any) => service.get('/metrics/latest', { params }),
  getHistory: (params: any) => service.get('/metrics/history', { params })
}

export const dashboardApi = {
  getStats: () => service.get('/dashboard/stats'),
  getRecentAlerts: (params?: any) =>
    service.get('/dashboard/recent-alerts', { params }),
  getTargetMetrics: (id: number) =>
    service.get(`/dashboard/target-metrics/${id}`)
}

export const notificationApi = {
  getList: (params?: any) => service.get('/notifications', { params }),
  getUnreadCount: () => service.get('/notifications/unread-count'),
  markAsRead: (id: number) => service.put(`/notifications/${id}/read`),
  markAllRead: () => service.put('/notifications/read-all'),
  delete: (id: number) => service.delete(`/notifications/${id}`)
}

export default service
