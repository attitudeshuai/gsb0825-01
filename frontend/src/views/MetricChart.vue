<template>
  <div class="metric-chart">
    <el-card>
      <template #header>监控指标分析</template>
      
      <div class="filter-bar mb-20">
        <el-form :inline="true" :model="filterForm">
          <el-form-item label="监控对象">
            <el-select v-model="filterForm.targetId" placeholder="选择监控对象" style="width: 200px">
              <el-option
                v-for="target in targets"
                :key="target.id"
                :label="target.name"
                :value="target.id"
              />
            </el-select>
          </el-form-item>
          <el-form-item label="时间范围">
            <el-date-picker
              v-model="filterForm.timeRange"
              type="datetimerange"
              range-separator="至"
              start-placeholder="开始时间"
              end-placeholder="结束时间"
              style="width: 350px"
            />
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="fetchData">
              <el-icon><Search /></el-icon>
              查询
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <el-row :gutter="20" class="mb-20">
        <el-col :span="8">
          <el-card class="metric-card">
            <div class="metric-header">
              <span class="metric-name">CPU使用率</span>
              <span class="metric-value text-primary">45.2%</span>
            </div>
            <v-chart :option="gaugeOption(45.2)" style="height: 150px" autoresize />
          </el-card>
        </el-col>
        <el-col :span="8">
          <el-card class="metric-card">
            <div class="metric-header">
              <span class="metric-name">内存使用率</span>
              <span class="metric-value text-warning">72.8%</span>
            </div>
            <v-chart :option="gaugeOption(72.8)" style="height: 150px" autoresize />
          </el-card>
        </el-col>
        <el-col :span="8">
          <el-card class="metric-card">
            <div class="metric-header">
              <span class="metric-name">磁盘使用率</span>
              <span class="metric-value text-danger">85.3%</span>
            </div>
            <v-chart :option="gaugeOption(85.3)" style="height: 150px" autoresize />
          </el-card>
        </el-col>
      </el-row>

      <el-card title="指标趋势图" class="mb-20">
        <v-chart :option="lineChartOption" style="height: 400px" autoresize />
      </el-card>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, computed, onMounted } from 'vue'
import { targetApi } from '@/api'

const targets = ref<any[]>([])
const filterForm = reactive({
  targetId: null as number | null,
  timeRange: [] as any[]
})

const gaugeOption = (value: number) => ({
  series: [{
    type: 'gauge',
    startAngle: 180,
    endAngle: 0,
    min: 0,
    max: 100,
    splitNumber: 10,
    radius: '100%',
    axisLine: {
      lineStyle: {
        width: 10,
        color: [
          [0.6, '#67c23a'],
          [0.8, '#e6a23c'],
          [1, '#f56c6c']
        ]
      }
    },
    pointer: {
      icon: 'path://M12.8,0.7l12,40.1H0.7L12.8,0.7z',
      length: '60%',
      width: 10,
      itemStyle: { color: 'auto' }
    },
    axisTick: { show: false },
    splitLine: { show: false },
    axisLabel: { show: false },
    detail: { show: false },
    data: [{ value }]
  }]
})

const lineChartOption = computed(() => {
  const hours = Array.from({ length: 24 }, (_, i) => `${i}:00`)
  return {
    tooltip: { trigger: 'axis' },
    legend: { data: ['CPU', '内存', '磁盘', '网络入', '网络出'] },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: { type: 'category', boundaryGap: false, data: hours },
    yAxis: [
      { type: 'value', name: '使用率(%)', max: 100, position: 'left' },
      { type: 'value', name: '流量(MB/s)', position: 'right' }
    ],
    series: [
      { name: 'CPU', type: 'line', smooth: true, yAxisIndex: 0, data: Array(24).fill(0).map(() => 20 + Math.random() * 60) },
      { name: '内存', type: 'line', smooth: true, yAxisIndex: 0, data: Array(24).fill(0).map(() => 40 + Math.random() * 40) },
      { name: '磁盘', type: 'line', smooth: true, yAxisIndex: 0, data: Array(24).fill(0).map(() => 60 + Math.random() * 25) },
      { name: '网络入', type: 'line', smooth: true, yAxisIndex: 1, data: Array(24).fill(0).map(() => Math.random() * 50) },
      { name: '网络出', type: 'line', smooth: true, yAxisIndex: 1, data: Array(24).fill(0).map(() => Math.random() * 40) }
    ]
  }
})

const fetchData = async () => {
  try {
    const res: any = await targetApi.getList({ pageSize: 100 })
    targets.value = res.list
  } catch (error) {
    console.error('获取监控对象失败:', error)
  }
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped>
.filter-bar {
  padding: 15px;
  background: #f5f7fa;
  border-radius: 4px;
}

.metric-card {
  height: 100%;
}

.metric-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}

.metric-name {
  font-size: 14px;
  color: #606266;
}

.metric-value {
  font-size: 24px;
  font-weight: bold;
}

.mb-20 {
  margin-bottom: 20px;
}
</style>
