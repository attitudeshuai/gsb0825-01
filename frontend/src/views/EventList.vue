<template>
  <div class="event-list">
    <el-card>
      <template #header>告警事件列表</template>

      <div class="filter-bar mb-20">
        <el-form :inline="true" :model="filterForm">
          <el-form-item label="状态">
            <el-select v-model="filterForm.status" placeholder="全部状态" clearable style="width: 150px">
              <el-option label="触发中" value="triggered" />
              <el-option label="已确认" value="acknowledged" />
              <el-option label="已解决" value="resolved" />
              <el-option label="已忽略" value="ignored" />
            </el-select>
          </el-form-item>
          <el-form-item label="级别">
            <el-select v-model="filterForm.level" placeholder="全部级别" clearable style="width: 150px">
              <el-option label="信息" value="info" />
              <el-option label="警告" value="warning" />
              <el-option label="严重" value="critical" />
              <el-option label="紧急" value="emergency" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="fetchData">
              <el-icon><Search /></el-icon>
              搜索
            </el-button>
            <el-button @click="handleReset">
              <el-icon><Refresh /></el-icon>
              重置
            </el-button>
          </el-form-item>
        </el-form>
      </div>

      <el-table :data="tableData" stripe style="width: 100%" v-loading="loading">
        <el-table-column prop="ruleName" label="告警规则" min-width="150" />
        <el-table-column prop="targetName" label="监控对象" width="150" />
        <el-table-column prop="metricName" label="指标" width="120" />
        <el-table-column label="当前值/阈值" width="150">
          <template #default="{ row }">
            <span class="text-danger">{{ row.metricValue }}</span>
            <span> / {{ row.threshold }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="level" label="级别" width="100">
          <template #default="{ row }">
            <el-tag :type="levelTagMap[row.level]" effect="dark">{{ levelLabelMap[row.level] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTagMap[row.status]">{{ statusLabelMap[row.status] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="triggerCount" label="触发次数" width="100" />
        <el-table-column prop="lastTriggeredAt" label="最近触发" width="180">
          <template #default="{ row }">
            {{ formatTime(row.lastTriggeredAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="250" fixed="right">
          <template #default="{ row }">
            <template v-if="row.status === 'triggered'">
              <el-button type="primary" link size="small" @click="handleAcknowledge(row)">确认</el-button>
              <el-button type="success" link size="small" @click="handleCreateTicket(row)">转工单</el-button>
            </template>
            <template v-if="row.status === 'acknowledged'">
              <el-button type="success" link size="small" @click="handleResolve(row)">解决</el-button>
            </template>
            <el-button type="info" link size="small" @click="handleIgnore(row)">忽略</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div class="pagination mt-20">
        <el-pagination
          v-model:current-page="pagination.page"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="fetchData"
          @current-change="fetchData"
        />
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { alertApi } from '@/api'

const loading = ref(false)
const tableData = ref<any[]>([])
const filterForm = reactive({
  status: '',
  level: ''
})
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const levelLabelMap: Record<string, string> = {
  info: '信息',
  warning: '警告',
  critical: '严重',
  emergency: '紧急'
}

const levelTagMap: Record<string, string> = {
  info: 'info',
  warning: 'warning',
  critical: 'danger',
  emergency: 'danger'
}

const statusLabelMap: Record<string, string> = {
  triggered: '触发中',
  acknowledged: '已确认',
  resolved: '已解决',
  ignored: '已忽略'
}

const statusTagMap: Record<string, string> = {
  triggered: 'danger',
  acknowledged: 'warning',
  resolved: 'success',
  ignored: 'info'
}

const formatTime = (time: string) => {
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss')
}

const fetchData = async () => {
  loading.value = true
  try {
    const res: any = await alertApi.getEvents({
      page: pagination.page,
      pageSize: pagination.pageSize,
      ...filterForm
    })
    tableData.value = res.list
    pagination.total = res.total
  } finally {
    loading.value = false
  }
}

const handleReset = () => {
  filterForm.status = ''
  filterForm.level = ''
  pagination.page = 1
  fetchData()
}

const handleAcknowledge = async (row: any) => {
  await alertApi.acknowledgeEvent(row.id)
  ElMessage.success('已确认')
  fetchData()
}

const handleResolve = (row: any) => {
  ElMessageBox.prompt('请输入解决说明', '解决告警', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /.+/,
    inputErrorMessage: '请输入解决说明'
  }).then(async ({ value }) => {
    await alertApi.resolveEvent(row.id, { resolvedNote: value })
    ElMessage.success('已解决')
    fetchData()
  }).catch(() => {})
}

const handleIgnore = async (row: any) => {
  ElMessageBox.confirm('确定要忽略此告警吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await alertApi.ignoreEvent(row.id)
    ElMessage.success('已忽略')
    fetchData()
  }).catch(() => {})
}

const handleCreateTicket = (row: any) => {
  ElMessageBox.confirm(
    `确定要为告警 "${row.ruleName}" 创建运维工单吗？`,
    '创建工单',
    {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'info'
    }
  ).then(async () => {
    const now = new Date()
    const ticketNo = 'TK' + now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + String(Math.floor(Math.random() * 10000)).padStart(4, '0')
    const levelToPriority: Record<string, string> = {
      info: 'low',
      warning: 'medium',
      critical: 'high',
      emergency: 'urgent'
    }
    const slaHours: Record<string, number> = { low: 72, medium: 24, high: 4, urgent: 1 }
    const priority = levelToPriority[row.level] || 'medium'
    await ticketApi.create({
      ticketNo,
      title: `[告警] ${row.targetName} - ${row.ruleName}`,
      description: `告警规则: ${row.ruleName}\n监控对象: ${row.targetName}\n指标: ${row.metricName} = ${row.metricValue} (阈值: ${row.threshold})\n触发次数: ${row.triggerCount}\n首次触发: ${row.firstTriggeredAt}\n最近触发: ${row.lastTriggeredAt}`,
      type: 'fault',
      priority,
      targetId: row.targetId,
      slaDeadline: new Date(Date.now() + (slaHours[priority] || 24) * 3600000).toISOString()
    })
    ElMessage.success('工单创建成功')
    fetchData()
  }).catch(() => {})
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

.pagination {
  display: flex;
  justify-content: flex-end;
}

.mb-20 {
  margin-bottom: 20px;
}

.mt-20 {
  margin-top: 20px;
}

.text-danger {
  color: #f56c6c;
  font-weight: bold;
}
</style>
