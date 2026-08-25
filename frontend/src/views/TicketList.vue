<template>
  <div class="ticket-list">
    <el-card>
      <template #header>
        <div class="flex-between">
          <span>运维工单列表</span>
          <el-button type="primary" @click="handleAdd">
            <el-icon><Plus /></el-icon>
            创建工单
          </el-button>
        </div>
      </template>

      <div class="filter-bar mb-20">
        <el-form :inline="true" :model="filterForm">
          <el-form-item label="类型">
            <el-select v-model="filterForm.type" placeholder="全部类型" clearable style="width: 150px">
              <el-option label="故障工单" value="fault" />
              <el-option label="变更工单" value="change" />
              <el-option label="巡检工单" value="inspection" />
              <el-option label="其他" value="other" />
            </el-select>
          </el-form-item>
          <el-form-item label="优先级">
            <el-select v-model="filterForm.priority" placeholder="全部优先级" clearable style="width: 150px">
              <el-option label="低" value="low" />
              <el-option label="中" value="medium" />
              <el-option label="高" value="high" />
              <el-option label="紧急" value="urgent" />
            </el-select>
          </el-form-item>
          <el-form-item label="状态">
            <el-select v-model="filterForm.status" placeholder="全部状态" clearable style="width: 150px">
              <el-option label="待处理" value="pending" />
              <el-option label="处理中" value="processing" />
              <el-option label="已解决" value="resolved" />
              <el-option label="已关闭" value="closed" />
              <el-option label="已取消" value="cancelled" />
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
        <el-table-column prop="ticketNo" label="工单号" width="180" />
        <el-table-column prop="title" label="标题" min-width="200" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="100">
          <template #default="{ row }">
            <el-tag :type="typeTagMap[row.type]">{{ typeLabelMap[row.type] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="priority" label="优先级" width="100">
          <template #default="{ row }">
            <el-tag :type="priorityTagMap[row.priority]" effect="dark">
              {{ priorityLabelMap[row.priority] }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="statusTagMap[row.status]">{{ statusLabelMap[row.status] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="creator.realName" label="创建人" width="100" />
        <el-table-column prop="assignee.realName" label="处理人" width="100">
          <template #default="{ row }">
            {{ row.assignee?.realName || '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="slaDeadline" label="SLA截止时间" width="180">
          <template #default="{ row }">
            {{ row.slaDeadline ? formatTime(row.slaDeadline) : '-' }}
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="200" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="handleView(row)">查看</el-button>
            <template v-if="row.status === 'pending'">
              <el-button type="success" link size="small" @click="handleStart(row)">处理</el-button>
            </template>
            <template v-if="row.status === 'processing'">
              <el-button type="success" link size="small" @click="handleResolve(row)">解决</el-button>
            </template>
            <template v-if="row.status === 'resolved'">
              <el-button type="primary" link size="small" @click="handleClose(row)">关闭</el-button>
            </template>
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

    <el-dialog v-model="dialogVisible" title="创建运维工单" width="600px" destroy-on-close>
      <el-form ref="formRef" :model="formData" :rules="formRules" label-width="100px">
        <el-form-item label="工单标题" prop="title">
          <el-input v-model="formData.title" placeholder="请输入工单标题" />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="工单类型" prop="type">
              <el-select v-model="formData.type" style="width: 100%">
                <el-option label="故障工单" value="fault" />
                <el-option label="变更工单" value="change" />
                <el-option label="巡检工单" value="inspection" />
                <el-option label="其他" value="other" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="优先级" prop="priority">
              <el-select v-model="formData.priority" style="width: 100%">
                <el-option label="低" value="low" />
                <el-option label="中" value="medium" />
                <el-option label="高" value="high" />
                <el-option label="紧急" value="urgent" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-form-item label="监控对象">
          <el-select v-model="formData.targetId" placeholder="选择关联监控对象（可选）" clearable style="width: 100%">
            <el-option v-for="t in targets" :key="t.id" :label="t.name" :value="t.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="SLA截止">
          <el-date-picker v-model="formData.slaDeadline" type="datetime" placeholder="选择SLA截止时间" style="width: 100%" />
        </el-form-item>
        <el-form-item label="工单描述">
          <el-input v-model="formData.description" type="textarea" :rows="4" placeholder="请输入问题描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import dayjs from 'dayjs'
import { ticketApi, targetApi } from '@/api'

const router = useRouter()
const loading = ref(false)
const tableData = ref<any[]>([])
const filterForm = reactive({
  type: '',
  priority: '',
  status: ''
})
const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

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
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss')
}

const fetchData = async () => {
  loading.value = true
  try {
    const res: any = await ticketApi.getList({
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
  filterForm.type = ''
  filterForm.priority = ''
  filterForm.status = ''
  pagination.page = 1
  fetchData()
}

const dialogVisible = ref(false)
const submitLoading = ref(false)
const formRef = ref<FormInstance>()
const formData = reactive({
  title: '',
  description: '',
  type: 'fault',
  priority: 'medium',
  targetId: null as number | null,
  slaDeadline: ''
})

const formRules: FormRules = {
  title: [{ required: true, message: '请输入工单标题', trigger: 'blur' }],
  type: [{ required: true, message: '请选择工单类型', trigger: 'change' }],
  priority: [{ required: true, message: '请选择优先级', trigger: 'change' }]
}

const targets = ref<any[]>([])

const handleAdd = () => {
  const now = new Date()
  formData.title = ''
  formData.description = ''
  formData.type = 'fault'
  formData.priority = 'medium'
  formData.targetId = null
  const slaHours: Record<string, number> = { low: 72, medium: 24, high: 4, urgent: 1 }
  formData.slaDeadline = new Date(Date.now() + slaHours[formData.priority] * 3600000).toISOString().slice(0, 16)
  dialogVisible.value = true
}

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()
  submitLoading.value = true
  try {
    const now = new Date()
    const ticketNo = 'TK' + now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0') + String(Math.floor(Math.random() * 10000)).padStart(4, '0')
    await ticketApi.create({
      ticketNo,
      ...formData,
      slaDeadline: formData.slaDeadline ? new Date(formData.slaDeadline).toISOString() : undefined
    })
    ElMessage.success('工单创建成功')
    dialogVisible.value = false
    fetchData()
  } finally {
    submitLoading.value = false
  }
}

const handleView = (row: any) => {
  router.push(`/tickets/${row.id}`)
}

const handleStart = async (row: any) => {
  await ticketApi.start(row.id)
  ElMessage.success('已开始处理')
  fetchData()
}

const handleResolve = (row: any) => {
  ElMessageBox.prompt('请输入解决方案', '解决工单', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    inputPattern: /.+/,
    inputErrorMessage: '请输入解决方案'
  }).then(async ({ value }) => {
    await ticketApi.resolve(row.id, { resolution: value })
    ElMessage.success('已解决')
    fetchData()
  }).catch(() => {})
}

const handleClose = async (row: any) => {
  ElMessageBox.confirm('确定要关闭此工单吗？', '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await ticketApi.close(row.id)
    ElMessage.success('已关闭')
    fetchData()
  }).catch(() => {})
}

onMounted(() => {
  fetchData()
  targetApi.getList({ pageSize: 100 }).then((res: any) => {
    targets.value = res.list || []
  }).catch(() => {})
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
</style>
