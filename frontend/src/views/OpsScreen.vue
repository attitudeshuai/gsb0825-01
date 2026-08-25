<template>
  <div class="ops-screen">
    <div class="screen-header">
      <h1>运维监控大屏</h1>
      <div class="time-display">{{ currentTime }}</div>
    </div>

    <el-row :gutter="20" class="screen-content">
      <el-col :span="6">
        <el-card class="screen-card">
          <h3 class="card-title">系统健康度</h3>
          <div class="health-score">
            <v-chart :option="healthGaugeOption" style="height: 200px" autoresize />
          </div>
        </el-card>

        <el-card class="screen-card mt-20">
          <h3 class="card-title">监控对象状态</h3>
          <v-chart :option="targetPieOption" style="height: 250px" autoresize />
        </el-card>
      </el-col>

      <el-col :span="12">
        <el-card class="screen-card">
          <h3 class="card-title">实时告警滚动</h3>
          <div class="alert-scroll">
            <div
              v-for="alert in alertList"
              :key="alert.id"
              class="alert-item"
              :class="`alert-${alert.level}`"
            >
              <span class="alert-time">{{ formatTime(alert.createdAt) }}</span>
              <span class="alert-level">[{{ levelLabelMap[alert.level] }}]</span>
              <span class="alert-name">{{ alert.ruleName }}</span>
              <span class="alert-target">{{ alert.targetName }}</span>
            </div>
          </div>
        </el-card>

        <el-card class="screen-card mt-20">
          <h3 class="card-title">系统拓扑图</h3>
          <div class="topology-container">
            <v-chart :option="topologyOption" style="height: 350px" autoresize />
          </div>
        </el-card>
      </el-col>

      <el-col :span="6">
        <el-card class="screen-card">
          <h3 class="card-title">实时指标趋势</h3>
          <v-chart :option="trendChartOption" style="height: 220px" autoresize />
        </el-card>

        <el-card class="screen-card mt-20">
          <h3 class="card-title">工单统计</h3>
          <div class="ticket-stats">
            <div class="stat-item">
              <div class="stat-number text-warning">{{ ticketStats.pending }}</div>
              <div class="stat-label">待处理</div>
            </div>
            <div class="stat-item">
              <div class="stat-number text-primary">{{ ticketStats.processing }}</div>
              <div class="stat-label">处理中</div>
            </div>
            <div class="stat-item">
              <div class="stat-number text-success">{{ ticketStats.resolved }}</div>
              <div class="stat-label">已解决</div>
            </div>
          </div>
        </el-card>

        <el-card class="screen-card mt-20">
          <h3 class="card-title">可用性统计</h3>
          <div class="availability">
            <div class="availability-number">99.95%</div>
            <div class="availability-label">系统可用性</div>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue'
import dayjs from 'dayjs'
import { useOpsStore } from '@/stores/opsStore'

const opsStore = useOpsStore()
const currentTime = ref('')
const alertList = ref<any[]>([])
const ticketStats = ref({ pending: 0, processing: 0, resolved: 0 })

let timeTimer: NodeJS.Timeout | null = null
let refreshTimer: NodeJS.Timeout | null = null

const levelLabelMap: Record<string, string> = {
  info: '信息',
  warning: '警告',
  critical: '严重',
  emergency: '紧急'
}

const healthGaugeOption = computed(() => ({
  series: [{
    type: 'gauge',
    startAngle: 225,
    endAngle: -45,
    min: 0,
    max: 100,
    splitNumber: 10,
    radius: '90%',
    axisLine: {
      lineStyle: {
        width: 20,
        color: [
          [0.6, '#67c23a'],
          [0.8, '#e6a23c'],
          [1, '#f56c6c']
        ]
      }
    },
    pointer: { length: '60%', width: 8 },
    axisTick: { distance: -20, length: 8 },
    splitLine: { distance: -25, length: 15 },
    axisLabel: { color: '#fff', distance: 30, fontSize: 12 },
    detail: {
      valueAnimation: true,
      formatter: '{value}%',
      color: '#fff',
      fontSize: 24,
      offsetCenter: [0, '60%']
    },
    data: [{ value: opsStore.stats?.healthScore || 95 }]
  }]
}))

const targetPieOption = computed(() => ({
  tooltip: { trigger: 'item' },
  legend: {
    bottom: '5%',
    left: 'center',
    textStyle: { color: '#fff' }
  },
  series: [{
    type: 'pie',
    radius: ['40%', '70%'],
    avoidLabelOverlap: false,
    itemStyle: { borderRadius: 10, borderColor: '#1f2937', borderWidth: 3 },
    label: { show: false },
    data: [
      { value: opsStore.stats?.targets?.online || 5, name: '在线', itemStyle: { color: '#67c23a' } },
      { value: opsStore.stats?.targets?.offline || 0, name: '离线', itemStyle: { color: '#f56c6c' } },
      { value: opsStore.stats?.targets?.warning || 1, name: '告警', itemStyle: { color: '#e6a23c' } }
    ]
  }]
}))

const topologyOption = computed(() => ({
  tooltip: { trigger: 'item', formatter: '{b}' },
  series: [{
    type: 'graph',
    layout: 'force',
    roam: true,
    label: { show: true, color: '#fff', fontSize: 12 },
    edgeSymbol: ['none', 'arrow'],
    edgeSymbolSize: [0, 8],
    edgeLabel: { fontSize: 10 },
    data: [
      { name: '网关', symbolSize: 50, itemStyle: { color: '#409eff' } },
      { name: 'Web-01', symbolSize: 40, itemStyle: { color: '#67c23a' } },
      { name: 'Web-02', symbolSize: 40, itemStyle: { color: '#67c23a' } },
      { name: 'DB-Master', symbolSize: 40, itemStyle: { color: '#67c23a' } },
      { name: 'DB-Slave', symbolSize: 40, itemStyle: { color: '#67c23a' } },
      { name: 'Redis', symbolSize: 35, itemStyle: { color: '#67c23a' } },
      { name: 'API-User', symbolSize: 35, itemStyle: { color: '#e6a23c' } },
      { name: 'API-Pay', symbolSize: 35, itemStyle: { color: '#67c23a' } }
    ],
    links: [
      { source: '网关', target: 'Web-01' },
      { source: '网关', target: 'Web-02' },
      { source: 'Web-01', target: 'API-User' },
      { source: 'Web-02', target: 'API-User' },
      { source: 'API-User', target: 'DB-Master' },
      { source: 'DB-Master', target: 'DB-Slave' },
      { source: 'API-User', target: 'Redis' },
      { source: 'API-Pay', target: 'DB-Master' },
      { source: 'Web-01', target: 'API-Pay' }
    ],
    force: { repulsion: 200, edgeLength: 80 }
  }]
}))

const trendChartOption = computed(() => {
  const times = Array.from({ length: 10 }, (_, i) => {
    const d = new Date()
    d.setMinutes(d.getMinutes() - (9 - i))
    return dayjs(d).format('HH:mm')
  })
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', top: '10%', containLabel: true },
    xAxis: { type: 'category', boundaryGap: false, data: times, axisLine: { lineStyle: { color: '#666' } }, axisLabel: { color: '#999', fontSize: 10 } },
    yAxis: { type: 'value', max: 100, axisLine: { lineStyle: { color: '#666' } }, axisLabel: { color: '#999', fontSize: 10 } },
    series: [
      { name: 'CPU', type: 'line', smooth: true, data: Array(10).fill(0).map(() => 30 + Math.random() * 40), lineStyle: { color: '#409eff' } },
      { name: '内存', type: 'line', smooth: true, data: Array(10).fill(0).map(() => 40 + Math.random() * 30), lineStyle: { color: '#67c23a' } }
    ]
  }
})

const formatTime = (time: string) => {
  return dayjs(time).format('HH:mm:ss')
}

const updateTime = () => {
  currentTime.value = dayjs().format('YYYY-MM-DD HH:mm:ss')
}

const fetchData = async () => {
  await opsStore.fetchStats()
  await opsStore.fetchRecentAlerts(10)
  await opsStore.fetchAlertEvents({ pageSize: 5 })
  alertList.value = opsStore.alertEvents
  ticketStats.value = {
    pending: opsStore.stats?.tickets?.pending || 0,
    processing: opsStore.stats?.tickets?.processing || 0,
    resolved: opsStore.stats?.tickets?.resolved || 0
  }
}

onMounted(() => {
  updateTime()
  fetchData()
  timeTimer = setInterval(updateTime, 1000)
  refreshTimer = setInterval(fetchData, 30000)
})

onUnmounted(() => {
  if (timeTimer) clearInterval(timeTimer)
  if (refreshTimer) clearInterval(refreshTimer)
})
</script>

<style scoped>
.ops-screen {
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  min-height: 100vh;
  padding: 20px;
  color: #fff;
}

.screen-header {
  text-align: center;
  margin-bottom: 20px;
}

.screen-header h1 {
  color: #fff;
  font-size: 32px;
  margin: 0 0 10px 0;
  text-shadow: 0 0 20px rgba(64, 158, 255, 0.5);
}

.time-display {
  color: #409eff;
  font-size: 20px;
  font-family: 'Courier New', monospace;
}

.screen-card {
  background: rgba(31, 41, 55, 0.8) !important;
  border: 1px solid rgba(64, 158, 255, 0.3);
  border-radius: 8px;
}

.screen-card :deep(.el-card__body) {
  padding: 15px;
}

.card-title {
  margin: 0 0 15px 0;
  color: #409eff;
  font-size: 16px;
  border-bottom: 1px solid rgba(64, 158, 255, 0.3);
  padding-bottom: 10px;
}

.alert-scroll {
  height: 150px;
  overflow: hidden;
}

.alert-item {
  padding: 8px 12px;
  margin-bottom: 8px;
  border-radius: 4px;
  background: rgba(0, 0, 0, 0.3);
  display: flex;
  gap: 10px;
  font-size: 13px;
}

.alert-item.alert-warning {
  border-left: 3px solid #e6a23c;
}

.alert-item.alert-critical {
  border-left: 3px solid #f56c6c;
}

.alert-time {
  color: #999;
}

.alert-level {
  font-weight: bold;
}

.alert-warning .alert-level {
  color: #e6a23c;
}

.alert-critical .alert-level {
  color: #f56c6c;
}

.alert-name {
  color: #fff;
  flex: 1;
}

.alert-target {
  color: #67c23a;
}

.topology-container {
  background: rgba(0, 0, 0, 0.2);
  border-radius: 8px;
}

.ticket-stats {
  display: flex;
  justify-content: space-around;
  text-align: center;
}

.stat-number {
  font-size: 32px;
  font-weight: bold;
}

.stat-label {
  font-size: 12px;
  color: #999;
  margin-top: 5px;
}

.availability {
  text-align: center;
}

.availability-number {
  font-size: 48px;
  font-weight: bold;
  color: #67c23a;
  text-shadow: 0 0 20px rgba(103, 194, 58, 0.5);
}

.availability-label {
  color: #999;
  margin-top: 10px;
}

.text-warning {
  color: #e6a23c;
}

.text-primary {
  color: #409eff;
}

.text-success {
  color: #67c23a;
}

.mt-20 {
  margin-top: 20px;
}
</style>
