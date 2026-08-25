<template>
  <div class="dashboard">
    <el-row :gutter="20" class="mb-20">
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #409eff">
              <el-icon><Monitor /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats?.targets?.total || 0 }}</div>
              <div class="stat-label">监控对象</div>
            </div>
          </div>
          <div class="stat-footer">
            <span class="text-success">在线: {{ stats?.targets?.online || 0 }}</span>
            <span class="text-danger">离线: {{ stats?.targets?.offline || 0 }}</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #e6a23c">
              <el-icon><Warning /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats?.alerts?.active || 0 }}</div>
              <div class="stat-label">活跃告警</div>
            </div>
          </div>
          <div class="stat-footer">
            <span>今日告警: {{ stats?.alerts?.today || 0 }}</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #67c23a">
              <el-icon><Tickets /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats?.tickets?.total || 0 }}</div>
              <div class="stat-label">运维工单</div>
            </div>
          </div>
          <div class="stat-footer">
            <span class="text-warning">待处理: {{ stats?.tickets?.pending || 0 }}</span>
            <span>处理中: {{ stats?.tickets?.processing || 0 }}</span>
          </div>
        </el-card>
      </el-col>
      <el-col :span="6">
        <el-card class="stat-card">
          <div class="stat-content">
            <div class="stat-icon" style="background: #f56c6c">
              <el-icon><Odometer /></el-icon>
            </div>
            <div class="stat-info">
              <div class="stat-value">{{ stats?.healthScore || 0 }}%</div>
              <div class="stat-label">系统健康度</div>
            </div>
          </div>
          <div class="stat-footer">
            <el-progress
              :percentage="stats?.healthScore || 0"
              :color="healthColor"
              :show-text="false"
              :stroke-width="8"
            />
          </div>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20" class="mb-20">
      <el-col :span="16">
        <el-card title="监控指标趋势" class="chart-card">
          <v-chart :option="chartOption" style="height: 350px" autoresize />
        </el-card>
      </el-col>
      <el-col :span="8">
        <el-card title="最近告警" class="alert-card">
          <el-timeline>
            <el-timeline-item
              v-for="alert in recentAlerts.slice(0, 5)"
              :key="alert.id"
              :type="alertTypeMap[alert.level] || 'info'"
              :timestamp="formatTime(alert.createdAt)"
            >
              <div class="alert-item">
                <div class="alert-title">{{ alert.ruleName }}</div>
                <div class="alert-desc">{{ alert.targetName }} - {{ alert.metricName }}: {{ alert.metricValue }}</div>
              </div>
            </el-timeline-item>
            <el-empty v-if="!recentAlerts.length" description="暂无告警" :image-size="100" />
          </el-timeline>
        </el-card>
      </el-col>
    </el-row>

    <el-row :gutter="20">
      <el-col :span="12">
        <el-card title="监控对象分布" class="chart-card">
          <v-chart :option="pieOption" style="height: 300px" autoresize />
        </el-card>
      </el-col>
      <el-col :span="12">
        <el-card title="工单状态分布" class="chart-card">
          <v-chart :option="barOption" style="height: 300px" autoresize />
        </el-card>
      </el-col>
    </el-row>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import dayjs from 'dayjs'
import { useOpsStore } from '@/stores/opsStore'

const opsStore = useOpsStore()
const stats = ref<any>(null)
const recentAlerts = ref<any[]>([])
let refreshTimer: NodeJS.Timeout | null = null

const alertTypeMap: Record<string, string> = {
  info: 'primary',
  warning: 'warning',
  critical: 'danger',
  emergency: 'danger'
}

const healthColor = computed(() => {
  const score = stats.value?.healthScore || 0
  if (score >= 90) return '#67c23a'
  if (score >= 70) return '#e6a23c'
  return '#f56c6c'
})

const chartOption = computed(() => {
  const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`)
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['CPU', '内存', '磁盘'] },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', boundaryGap: false, data: hours },
    yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
    series: [
      { name: 'CPU', type: 'line', smooth: true, data: Array(24).fill(0).map(() => 20 + Math.random() * 60) },
      { name: '内存', type: 'line', smooth: true, data: Array(24).fill(0).map(() => 30 + Math.random() * 50) },
      { name: '磁盘', type: 'line', smooth: true, data: Array(24).fill(0).map(() => 40 + Math.random() * 30) }
    ]
  }
})

const pieOption = computed(() => ({
  tooltip: { trigger: 'item' },
  legend: { bottom: '5%', left: 'center' },
  series: [{
    type: 'pie',
    radius: ['40%', '70%'],
    avoidLabelOverlap: false,
    itemStyle: { borderRadius: 10, borderColor: '#fff', borderWidth: 2 },
    label: { show: false },
    data: [
      { value: stats.value?.targets?.online || 0, name: '在线', itemStyle: { color: '#67c23a' } },
      { value: stats.value?.targets?.offline || 0, name: '离线', itemStyle: { color: '#f56c6c' } },
      { value: stats.value?.targets?.warning || 0, name: '告警', itemStyle: { color: '#e6a23c' } },
      { value: stats.value?.targets?.unknown || 0, name: '未知', itemStyle: { color: '#909399' } }
    ]
  }]
}))

const barOption = computed(() => ({
  tooltip: { trigger: 'axis' },
  grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
  xAxis: { type: 'category', data: ['待处理', '处理中', '已解决', '已关闭'] },
  yAxis: { type: 'value' },
  series: [{
    type: 'bar',
    data: [
      { value: stats.value?.tickets?.pending || 0, itemStyle: { color: '#e6a23c' } },
      { value: stats.value?.tickets?.processing || 0, itemStyle: { color: '#409eff' } },
      { value: stats.value?.tickets?.resolved || 0, itemStyle: { color: '#67c23a' } },
      { value: stats.value?.tickets?.closed || 0, itemStyle: { color: '#909399' } }
    ],
    barWidth: '50%'
  }]
}))

const formatTime = (time: string) => {
  return dayjs(time).format('MM-DD HH:mm')
}

const fetchData = async () => {
  await opsStore.fetchStats()
  await opsStore.fetchRecentAlerts(10)
  stats.value = opsStore.stats
  recentAlerts.value = opsStore.recentAlerts
}

onMounted(() => {
  fetchData()
  refreshTimer = setInterval(fetchData, 30000)
})

onUnmounted(() => {
  if (refreshTimer) clearInterval(refreshTimer)
})
</script>

<style scoped>
.stat-card {
  border-radius: 8px;
}

.stat-content {
  display: flex;
  align-items: center;
  margin-bottom: 15px;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-right: 15px;
}

.stat-icon .el-icon {
  font-size: 30px;
  color: #fff;
}

.stat-info {
  flex: 1;
}

.stat-value {
  font-size: 32px;
  font-weight: bold;
  color: #303133;
}

.stat-label {
  font-size: 14px;
  color: #909399;
}

.stat-footer {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  padding-top: 10px;
  border-top: 1px solid #ebeef5;
}

.chart-card {
  height: 100%;
}

.alert-card {
  height: 100%;
  max-height: 400px;
  overflow-y: auto;
}

.alert-item {
  padding: 5px 0;
}

.alert-title {
  font-weight: 500;
  color: #303133;
  margin-bottom: 3px;
}

.alert-desc {
  font-size: 12px;
  color: #909399;
}
</style>
