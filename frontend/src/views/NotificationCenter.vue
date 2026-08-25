<template>
  <div class="notification-center">
    <el-card>
      <template #header>
        <div class="flex-between">
          <span>通知中心</span>
          <el-button type="primary" @click="handleMarkAllRead" :disabled="!hasUnread">
            全部标记已读
          </el-button>
        </div>
      </template>

      <div class="filter-bar mb-20">
        <el-form :inline="true" :model="filterForm">
          <el-form-item label="状态">
            <el-select v-model="filterForm.readStatus" placeholder="全部" clearable style="width: 140px">
              <el-option label="未读" value="unread" />
              <el-option label="已读" value="read" />
            </el-select>
          </el-form-item>
          <el-form-item label="渠道">
            <el-select v-model="filterForm.channel" placeholder="全部渠道" clearable style="width: 140px">
              <el-option label="站内通知" value="in_app" />
              <el-option label="邮件" value="email" />
              <el-option label="Webhook" value="webhook" />
            </el-select>
          </el-form-item>
          <el-form-item>
            <el-button type="primary" @click="handleSearch">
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

      <el-table
        :data="tableData"
        stripe
        style="width: 100%"
        v-loading="loading"
        :row-class-name="rowClassName"
        @row-click="handleRowClick"
      >
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-tag v-if="!row.readAt" type="danger" size="small" effect="dark">未读</el-tag>
            <el-tag v-else type="info" size="small">已读</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="通知标题" min-width="260">
          <template #default="{ row }">
            <span :class="{ 'unread-title': !row.readAt }">{{ row.title }}</span>
          </template>
        </el-table-column>
        <el-table-column label="内容" min-width="260" show-overflow-tooltip>
          <template #default="{ row }">
            <span class="content-text">{{ row.content }}</span>
          </template>
        </el-table-column>
        <el-table-column label="渠道" width="110">
          <template #default="{ row }">
            <el-tag :type="channelTagMap[row.channel]" size="small">{{ channelLabelMap[row.channel] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="发送状态" width="100">
          <template #default="{ row }">
            <el-tag :type="deliveryTagMap[row.status]" size="small" effect="plain">
              {{ deliveryLabelMap[row.status] }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="!row.readAt"
              type="primary"
              link
              size="small"
              @click.stop="handleMarkRead(row)"
            >
              标为已读
            </el-button>
            <span v-else class="text-muted">-</span>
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
import { computed, reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import { notificationApi } from '@/api'
import { useNotificationStore } from '@/stores/notificationStore'

const router = useRouter()
const notificationStore = useNotificationStore()

const loading = ref(false)
const tableData = ref<any[]>([])
const filterForm = reactive({
  readStatus: '',
  channel: ''
})
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const channelLabelMap: Record<string, string> = {
  in_app: '站内通知',
  email: '邮件',
  webhook: 'Webhook',
  sms: '短信'
}

const channelTagMap: Record<string, string> = {
  in_app: 'primary',
  email: 'success',
  webhook: 'warning',
  sms: 'info'
}

const deliveryLabelMap: Record<string, string> = {
  pending: '待发送',
  sent: '已发送',
  failed: '发送失败',
  read: '已读'
}

const deliveryTagMap: Record<string, string> = {
  pending: 'info',
  sent: 'success',
  failed: 'danger',
  read: 'primary'
}

const hasUnread = computed(() => tableData.value.some((item: any) => !item.readAt))

const formatTime = (time: string) => {
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss')
}

const rowClassName = ({ row }: { row: any }) => {
  return row.readAt ? '' : 'unread-row'
}

const fetchData = async () => {
  loading.value = true
  try {
    const res: any = await notificationApi.getList({
      page: pagination.page,
      pageSize: pagination.pageSize,
      ...filterForm
    })
    tableData.value = res.list
    pagination.total = res.total
    notificationStore.fetchUnreadCount()
  } finally {
    loading.value = false
  }
}

const handleSearch = () => {
  pagination.page = 1
  fetchData()
}

const handleReset = () => {
  filterForm.readStatus = ''
  filterForm.channel = ''
  pagination.page = 1
  fetchData()
}

const handleMarkRead = async (row: any) => {
  await notificationApi.markRead(row.id)
  row.readAt = new Date().toISOString()
  row.status = 'read'
  ElMessage.success('已标记为已读')
  notificationStore.fetchUnreadCount()
}

const handleMarkAllRead = async () => {
  await notificationApi.markAllRead()
  ElMessage.success('已全部标记为已读')
  fetchData()
}

const handleRowClick = async (row: any) => {
  if (!row.readAt) {
    await notificationApi.markRead(row.id)
    row.readAt = new Date().toISOString()
    row.status = 'read'
    notificationStore.fetchUnreadCount()
  }
  if (row.relatedType === 'AlertEvent') {
    router.push('/alert-events')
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

.unread-title {
  font-weight: bold;
  color: #303133;
}

.content-text {
  color: #606266;
  white-space: pre-line;
}

.text-muted {
  color: #c0c4cc;
}

:deep(.unread-row) {
  background-color: #fef0f0;
}

:deep(.unread-row:hover > td) {
  background-color: #fde2e2 !important;
}
</style>
