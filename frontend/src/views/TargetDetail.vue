<template>
  <div class="target-detail">
    <el-card v-loading="loading">
      <template #header>
        <div class="flex-between">
          <div>
            <el-button type="primary" link @click="$router.back()">
              <el-icon><ArrowLeft /></el-icon>
              返回
            </el-button>
            <span style="margin-left: 10px; font-size: 16px; font-weight: 500;">
              {{ target?.name }} - 监控详情
            </span>
          </div>
          <el-tag :type="statusTagMap[target?.status || '']" effect="dark" size="large">
            {{ statusLabelMap[target?.status || ''] }}
          </el-tag>
        </div>
      </template>

      <el-descriptions :column="3" border class="mb-20">
        <el-descriptions-item label="类型">
          <el-tag :type="typeTagMap[target?.type || '']">{{ typeLabelMap[target?.type || ''] }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="IP地址">{{ target?.ip }}</el-descriptions-item>
        <el-descriptions-item label="主机名">{{ target?.hostname }}</el-descriptions-item>
        <el-descriptions-item label="端口">{{ target?.port || '-' }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ formatTime(target?.createdAt) }}</el-descriptions-item>
        <el-descriptions-item label="更新时间">{{ formatTime(target?.updatedAt) }}</el-descriptions-item>
        <el-descriptions-item label="描述" :span="3">{{ target?.description }}</el-descriptions-item>
      </el-descriptions>

      <h3 class="mb-10">监控指标趋势</h3>
      <el-row :gutter="20" class="mb-20">
        <el-col :span="12">
          <el-card title="CPU使用率">
            <v-chart :option="cpuChartOption" style="height: 250px" autoresize />
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card title="内存使用率">
            <v-chart :option="memoryChartOption" style="height: 250px" autoresize />
          </el-card>
        </el-col>
      </el-row>
      <el-row :gutter="20">
        <el-col :span="12">
          <el-card title="磁盘使用率">
            <v-chart :option="diskChartOption" style="height: 250px" autoresize />
          </el-card>
        </el-col>
        <el-col :span="12">
          <el-card title="网络流量">
            <v-chart :option="networkChartOption" style="height: 250px" autoresize />
          </el-card>
        </el-col>
      </el-row>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, computed } from 'vue'
import { useRoute } from 'vue-router'
import dayjs from 'dayjs'
import { targetApi } from '@/api'

const route = useRoute()
const loading = ref(false)
const target = ref<any>(null)

const typeLabelMap: Record<string, string> = {
  server: '服务器',
  application: '应用服务',
  database: '数据库',
  middleware: '中间件',
  api: 'API端点'
}

const typeTagMap: Record<string, string> = {
  server: 'primary',
  application: 'success',
  database: 'warning',
  middleware: 'info',
  api: ''
}

const statusLabelMap: Record<string, string> = {
  online: '在线',
  offline: '离线',
  warning: '告警',
  unknown: '未知'
}

const statusTagMap: Record<string, string> = {
  online: 'success',
  offline: 'danger',
  warning: 'warning',
  unknown: 'info'
}

const formatTime = (time: string) => {
  return time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '-'
}

const generateChartOption = (name: string, color: string) => {
  const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`)
  return {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', boundaryGap: false, data: hours },
    yAxis: { type: 'value', max: 100, axisLabel: { formatter: '{value}%' } },
    series: [{
      name,
      type: 'line',
      smooth: true,
      areaStyle: { color: `${color}33` },
      lineStyle: { color },
      itemStyle: { color },
      data: Array(24).fill(0).map(() => 20 + Math.random() * 60)
    }]
  }
}

const cpuChartOption = computed(() => generateChartOption('CPU', '#409eff'))
const memoryChartOption = computed(() => generateChartOption('内存', '#67c23a'))
const diskChartOption = computed(() => generateChartOption('磁盘', '#e6a23c'))

const networkChartOption = computed(() => {
  const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`)
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['入站', '出站'] },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', boundaryGap: false, data: hours },
    yAxis: { type: 'value', axisLabel: { formatter: '{value} MB/s' } },
    series: [
      {
        name: '入站',
        type: 'line',
        smooth: true,
        data: Array(24).fill(0).map(() => Math.random() * 100)
      },
      {
        name: '出站',
        type: 'line',
        smooth: true,
        data: Array(24).fill(0).map(() => Math.random() * 80)
      }
    ]
  }
})

const fetchData = async () => {
  loading.value = true
  try {
    const res: any = await targetApi.getDetail(parseInt(route.params.id as string))
    target.value = res
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped>
.target-detail {
  padding: 0;
}

.mb-10 {
  margin-bottom: 10px;
}

.mb-20 {
  margin-bottom: 20px;
}
</style>
