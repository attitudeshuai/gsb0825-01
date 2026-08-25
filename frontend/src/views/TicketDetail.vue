<template>
  <div class="ticket-detail">
    <el-card v-loading="loading">
      <template #header>
        <div class="flex-between">
          <div>
            <el-button type="primary" link @click="$router.back()">
              <el-icon><ArrowLeft /></el-icon>
              返回
            </el-button>
            <span style="margin-left: 10px; font-size: 16px; font-weight: 500;">
              工单详情 - {{ ticket?.ticketNo }}
            </span>
          </div>
          <el-tag :type="statusTagMap[ticket?.status || '']" size="large">
            {{ statusLabelMap[ticket?.status || ''] }}
          </el-tag>
        </div>
      </template>

      <el-descriptions :column="2" border class="mb-20">
        <el-descriptions-item label="工单标题" :span="2">
          {{ ticket?.title }}
        </el-descriptions-item>
        <el-descriptions-item label="工单类型">
          <el-tag :type="typeTagMap[ticket?.type || '']">{{ typeLabelMap[ticket?.type || ''] }}</el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="优先级">
          <el-tag :type="priorityTagMap[ticket?.priority || '']" effect="dark">
            {{ priorityLabelMap[ticket?.priority || ''] }}
          </el-tag>
        </el-descriptions-item>
        <el-descriptions-item label="创建人">{{ ticket?.creator?.realName }}</el-descriptions-item>
        <el-descriptions-item label="处理人">{{ ticket?.assignee?.realName || '-' }}</el-descriptions-item>
        <el-descriptions-item label="创建时间">{{ formatTime(ticket?.createdAt) }}</el-descriptions-item>
        <el-descriptions-item label="SLA截止时间">{{ formatTime(ticket?.slaDeadline) }}</el-descriptions-item>
        <el-descriptions-item label="工单描述" :span="2">
          {{ ticket?.description || '暂无描述' }}
        </el-descriptions-item>
        <el-descriptions-item v-if="ticket?.resolution" label="解决方案" :span="2">
          {{ ticket.resolution }}
        </el-descriptions-item>
      </el-descriptions>

      <el-alert
        v-if="ticket?.status === 'pending'"
        type="warning"
        title="工单待处理"
        description="请及时处理此工单，避免SLA超时"
        :closable="false"
        class="mb-20"
      />

      <div class="action-bar">
        <el-button v-if="ticket?.status === 'pending'" type="primary" @click="handleStart">
          开始处理
        </el-button>
        <el-button v-if="ticket?.status === 'processing'" type="success" @click="handleResolve">
          标记解决
        </el-button>
        <el-button v-if="ticket?.status === 'resolved'" type="primary" @click="handleClose">
          关闭工单
        </el-button>
      </div>
    </el-card>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import dayjs from 'dayjs'
import { ticketApi } from '@/api'

const route = useRoute()
const router = useRouter()
const loading = ref(false)
const ticket = ref<any>(null)

const typeLabelMap: Record<string, string> = {
  fault: '故障工单',
  change: '变更工单',
  inspection: '巡检工单',
  other: '其他'
}

const typeTagMap: Record<string, string> = {
  fault: 'danger',
  change: 'warning',
  inspection: 'info',
  other: ''
}

const priorityLabelMap: Record<string, string> = {
  low: '低',
  medium: '中',
  high: '高',
  urgent: '紧急'
}

const priorityTagMap: Record<string, string> = {
  low: 'info',
  medium: 'warning',
  high: 'danger',
  urgent: 'danger'
}

const statusLabelMap: Record<string, string> = {
  pending: '待处理',
  processing: '处理中',
  resolved: '已解决',
  closed: '已关闭',
  cancelled: '已取消'
}

const statusTagMap: Record<string, string> = {
  pending: 'warning',
  processing: 'primary',
  resolved: 'success',
  closed: 'info',
  cancelled: 'info'
}

const formatTime = (time: string) => {
  return time ? dayjs(time).format('YYYY-MM-DD HH:mm:ss') : '-'
}

const fetchData = async () => {
  loading.value = true
  try {
    const res: any = await ticketApi.getDetail(parseInt(route.params.id as string))
    ticket.value = res
  } finally {
    loading.value = false
  }
}

const handleStart = async () => {
  await ticketApi.start(ticket.value.id)
  ElMessage.success('已开始处理')
  fetchData()
}

const handleResolve = () => {
  ElMessageBox.prompt('请输入解决方案', '解决工单', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /.+/,
    inputErrorMessage: '请输入解决方案'
  }).then(async ({ value }) => {
    await ticketApi.resolve(ticket.value.id, { resolution: value })
    ElMessage.success('已解决')
    fetchData()
  }).catch(() => {})
}

const handleClose = async () => {
  ElMessageBox.confirm('确定要关闭此工单吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await ticketApi.close(ticket.value.id)
    ElMessage.success('已关闭')
    fetchData()
  }).catch(() => {})
}

onMounted(() => {
  fetchData()
})
</script>

<style scoped>
.ticket-detail {
  padding: 0;
}

.mb-20 {
  margin-bottom: 20px;
}

.action-bar {
  display: flex;
  gap: 10px;
  justify-content: center;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
}
</style>
