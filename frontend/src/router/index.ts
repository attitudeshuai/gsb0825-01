import { createRouter, createWebHistory, RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/authStore'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/Login.vue'),
    meta: { requiresAuth: false }
  },
  {
    path: '/',
    component: () => import('@/layouts/MainLayout.vue'),
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        redirect: '/dashboard'
      },
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/Dashboard.vue'),
        meta: { title: '监控概览' }
      },
      {
        path: 'targets',
        name: 'Targets',
        component: () => import('@/views/TargetList.vue'),
        meta: { title: '监控对象' }
      },
      {
        path: 'targets/:id',
        name: 'TargetDetail',
        component: () => import('@/views/TargetDetail.vue'),
        meta: { title: '监控详情' }
      },
      {
        path: 'metrics',
        name: 'Metrics',
        component: () => import('@/views/MetricChart.vue'),
        meta: { title: '监控指标' }
      },
      {
        path: 'alert-rules',
        name: 'AlertRules',
        component: () => import('@/views/AlertRule.vue'),
        meta: { title: '告警规则' }
      },
      {
        path: 'alert-events',
        name: 'AlertEvents',
        component: () => import('@/views/EventList.vue'),
        meta: { title: '告警事件' }
      },
      {
        path: 'notifications',
        name: 'NotificationCenter',
        component: () => import('@/views/NotificationCenter.vue'),
        meta: { title: '通知中心' }
      },
      {
        path: 'tickets',
        name: 'Tickets',
        component: () => import('@/views/TicketList.vue'),
        meta: { title: '运维工单' }
      },
      {
        path: 'tickets/:id',
        name: 'TicketDetail',
        component: () => import('@/views/TicketDetail.vue'),
        meta: { title: '工单详情' }
      },
      {
        path: 'ops-screen',
        name: 'OpsScreen',
        component: () => import('@/views/OpsScreen.vue'),
        meta: { title: '运维大屏' }
      }
    ]
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, from, next) => {
  const authStore = useAuthStore()
  
  if (to.meta.requiresAuth && !authStore.isAuthenticated) {
    next('/login')
  } else if (to.path === '/login' && authStore.isAuthenticated) {
    next('/dashboard')
  } else {
    next()
  }
})

export default router
