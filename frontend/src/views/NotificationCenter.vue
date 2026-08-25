<template>
  <div class="notification-center">
    <el-card>
      <template #header>
        <div class="flex-between">
          <span>通知中心</span>
          <el-button type="primary" link :disabled="!tableData.length" @click="handleMarkAllRead">
            全部已读
          </el-button>
        </div>
      </template>

      <div class="filter-bar mb-20">
        <el-radio-group v-model="statusFilter" @change="handleFilterChange">
          <el-radio-button value="">全部</el-radio-button>
          <el-radio-button value="unread">未读</el-radio-button>
          <el-radio-button value="read">已读</el-radio-button>
        </el-radio-group>
      </div>

      <el-table :data="tableData" style="width: 100%" v-loading="loading">
        <el-table-column label="状态" width="80">
          <template #default="{ row }">
            <el-badge v-if="row.status !== 'read'" is-dot>
              <el-tag type="danger" size="small">未读</el-tag>
            </el-badge>
            <el-tag v-else type="info" size="small">已读</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="标题" min-width="240">
          <template #default="{ row }">
            <span :class="{ 'unread-title': row.status !== 'read' }">{{ row.title }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="content" label="内容" min-width="300" show-overflow-tooltip />
        <el-table-column prop="createdAt" label="时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status !== 'read'"
              type="primary"
              link
              size="small"
              @click="handleMarkRead(row)"
            >
              标记已读
            </el-button>
            <el-button
              v-if="row.relatedType === 'alert_event'"
              type="info"
              link
              size="small"
              @click="router.push('/alert-events')"
            >
              查看告警
            </el-button>
          </template>
        </el-table-column>
        <template #empty>暂无通知</template>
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
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import dayjs from 'dayjs'
import { notificationApi } from '@/api'
import { useNotificationStore } from '@/stores/notificationStore'

const router = useRouter()
const notificationStore = useNotificationStore()

const loading = ref(false)
const tableData = ref<any[]>([])
const statusFilter = ref('')
const pagination = reactive({
  page: 1,
  pageSize: 20,
  total: 0
})

const formatTime = (time: string) => {
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss')
}

const fetchData = async () => {
  loading.value = true
  try {
    const res: any = await notificationApi.getList({
      page: pagination.page,
      pageSize: pagination.pageSize,
      status: statusFilter.value || undefined
    })
    tableData.value = res.list
    pagination.total = res.total
  } finally {
    loading.value = false
  }
}

const handleFilterChange = () => {
  pagination.page = 1
  fetchData()
}

const handleMarkRead = async (row: any) => {
  await notificationApi.markRead(row.id)
  ElMessage.success('已标记为已读')
  fetchData()
  notificationStore.fetchUnreadCount()
}

const handleMarkAllRead = async () => {
  await notificationApi.markAllRead()
  ElMessage.success('已全部标记为已读')
  fetchData()
  notificationStore.fetchUnreadCount()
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

.unread-title {
  font-weight: bold;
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
</style>
