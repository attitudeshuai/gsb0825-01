<template>
  <div class="alert-rule">
    <el-card>
      <template #header>
        <div class="flex-between">
          <span>告警规则列表</span>
          <el-button type="primary" @click="handleAdd">
            <el-icon><Plus /></el-icon>
            添加规则
          </el-button>
        </div>
      </template>

      <el-table :data="tableData" stripe style="width: 100%" v-loading="loading">
        <el-table-column prop="name" label="规则名称" min-width="150" />
        <el-table-column prop="metricName" label="监控指标" width="120" />
        <el-table-column prop="condition" label="条件" width="100">
          <template #default="{ row }">
            {{ conditionMap[row.condition] }}
          </template>
        </el-table-column>
        <el-table-column prop="threshold" label="阈值" width="100" />
        <el-table-column prop="duration" label="持续时间" width="120">
          <template #default="{ row }">
            {{ row.duration ? `${row.duration}秒` : '立即' }}
          </template>
        </el-table-column>
        <el-table-column prop="level" label="级别" width="100">
          <template #default="{ row }">
            <el-tag :type="levelTagMap[row.level]" effect="dark">{{ levelLabelMap[row.level] }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column label="通知方式" width="180">
          <template #default="{ row }">
            <template v-if="row.notificationChannels">
              <el-tag v-if="row.notificationChannels.in_app?.enabled" size="small" type="primary" effect="plain" style="margin-right: 4px;">站内</el-tag>
              <el-tag v-if="row.notificationChannels.email?.enabled" size="small" type="warning" effect="plain" style="margin-right: 4px;">邮件</el-tag>
              <el-tag v-if="row.notificationChannels.webhook?.enabled" size="small" type="success" effect="plain">Webhook</el-tag>
              <span v-if="!hasAnyChannel(row)" style="color: #909399; font-size: 12px;">未配置</span>
            </template>
            <span v-else style="color: #909399; font-size: 12px;">未配置</span>
          </template>
        </el-table-column>
        <el-table-column prop="enabled" label="状态" width="100">
          <template #default="{ row }">
            <el-switch v-model="row.enabled" @change="handleToggle(row)" />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="handleEdit(row)">编辑</el-button>
            <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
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

    <el-dialog
      v-model="dialogVisible"
      :title="dialogType === 'add' ? '添加告警规则' : '编辑告警规则'"
      width="720px"
      destroy-on-close
    >
      <el-form ref="formRef" :model="formData" :rules="formRules" label-width="100px">
        <el-divider content-position="left">基本信息</el-divider>
        <el-form-item label="规则名称" prop="name">
          <el-input v-model="formData.name" placeholder="如：CPU使用率过高" />
        </el-form-item>
        <el-form-item label="规则描述">
          <el-input v-model="formData.description" type="textarea" :rows="2" placeholder="请输入规则描述" />
        </el-form-item>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="监控指标" prop="metricName">
              <el-select v-model="formData.metricName" placeholder="选择指标" style="width: 100%">
                <el-option label="CPU使用率" value="cpu_usage" />
                <el-option label="内存使用率" value="memory_usage" />
                <el-option label="磁盘使用率" value="disk_usage" />
                <el-option label="响应时间" value="response_time" />
                <el-option label="错误率" value="error_rate" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="告警级别" prop="level">
              <el-select v-model="formData.level" style="width: 100%">
                <el-option label="信息" value="info" />
                <el-option label="警告" value="warning" />
                <el-option label="严重" value="critical" />
                <el-option label="紧急" value="emergency" />
              </el-select>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="8">
            <el-form-item label="条件" prop="condition">
              <el-select v-model="formData.condition" style="width: 100%">
                <el-option label="大于 (>)" value="gt" />
                <el-option label="大于等于 (>=)" value="gte" />
                <el-option label="小于 (<)" value="lt" />
                <el-option label="小于等于 (<=)" value="lte" />
                <el-option label="等于 (=)" value="eq" />
                <el-option label="不等于 (!=)" value="neq" />
              </el-select>
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="阈值" prop="threshold">
              <el-input-number v-model="formData.threshold" :precision="1" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="8">
            <el-form-item label="持续时间">
              <el-input-number v-model="formData.duration" :min="0" :step="60" style="width: 100%" />
              <div class="form-tip">秒，0表示立即触发</div>
            </el-form-item>
          </el-col>
        </el-row>
        <el-row :gutter="20">
          <el-col :span="12">
            <el-form-item label="生效开始">
              <el-time-select v-model="formData.effectiveTimeStart" :max-time="formData.effectiveTimeEnd" placeholder="起始时间" start="00:00" step="00:30" end="23:30" style="width: 100%" />
            </el-form-item>
          </el-col>
          <el-col :span="12">
            <el-form-item label="生效结束">
              <el-time-select v-model="formData.effectiveTimeEnd" :min-time="formData.effectiveTimeStart" placeholder="结束时间" start="00:00" step="00:30" end="23:30" style="width: 100%" />
            </el-form-item>
          </el-col>
        </el-row>

        <el-divider content-position="left">通知配置</el-divider>

        <el-form-item label="站内通知">
          <div class="channel-config">
            <el-switch v-model="formData.notificationChannels.in_app.enabled" />
            <el-select
              v-if="formData.notificationChannels.in_app.enabled"
              v-model="formData.notificationChannels.in_app.userIds"
              multiple
              filterable
              placeholder="选择接收人"
              style="flex: 1; margin-left: 12px;"
            >
              <el-option
                v-for="u in userOptions"
                :key="u.id"
                :label="`${u.realName || u.username} (${u.role})`"
                :value="u.id"
              />
            </el-select>
          </div>
        </el-form-item>

        <el-form-item label="邮件通知">
          <div class="channel-config">
            <el-switch v-model="formData.notificationChannels.email.enabled" />
            <el-select
              v-if="formData.notificationChannels.email.enabled"
              v-model="formData.notificationChannels.email.userIds"
              multiple
              filterable
              placeholder="选择接收人（需配置邮箱）"
              style="flex: 1; margin-left: 12px;"
            >
              <el-option
                v-for="u in userOptions"
                :key="u.id"
                :label="`${u.realName || u.username}${u.email ? ' <' + u.email + '>' : ''}`"
                :value="u.id"
              />
            </el-select>
          </div>
        </el-form-item>

        <el-form-item label="Webhook">
          <div class="channel-config">
            <el-switch v-model="formData.notificationChannels.webhook.enabled" />
            <el-input
              v-if="formData.notificationChannels.webhook.enabled"
              v-model="formData.notificationChannels.webhook.url"
              placeholder="https://hooks.example.com/alert"
              style="flex: 1; margin-left: 12px;"
            />
          </div>
        </el-form-item>

        <el-divider content-position="left">告警升级</el-divider>

        <el-form-item label="启用升级">
          <el-switch v-model="formData.escalationPolicy.enabled" />
          <span class="form-tip" style="margin-left: 12px;">告警未认领超时后自动升级级别并再次通知</span>
        </el-form-item>

        <div v-if="formData.escalationPolicy.enabled" class="escalation-steps">
          <div
            v-for="(step, index) in formData.escalationPolicy.steps"
            :key="index"
            class="escalation-step"
          >
            <div class="step-header">
              <span class="step-title">升级步骤 {{ index + 1 }}</span>
              <el-button
                v-if="formData.escalationPolicy.steps.length > 1"
                type="danger"
                link
                size="small"
                @click="removeEscalationStep(index)"
              >
                删除
              </el-button>
            </div>
            <el-row :gutter="20">
              <el-col :span="8">
                <el-form-item label="超时时间">
                  <el-input-number v-model="step.afterMinutes" :min="1" :step="5" style="width: 100%" />
                  <div class="form-tip">分钟</div>
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="升级至">
                  <el-select v-model="step.level" style="width: 100%">
                    <el-option label="警告" value="warning" />
                    <el-option label="严重" value="critical" />
                    <el-option label="紧急" value="emergency" />
                  </el-select>
                </el-form-item>
              </el-col>
              <el-col :span="8">
                <el-form-item label="通知方式">
                  <el-checkbox-group v-model="step.channels">
                    <el-checkbox label="in_app">站内</el-checkbox>
                    <el-checkbox label="email">邮件</el-checkbox>
                    <el-checkbox label="webhook">Webhook</el-checkbox>
                  </el-checkbox-group>
                </el-form-item>
              </el-col>
            </el-row>
          </div>
          <el-button type="primary" plain size="small" @click="addEscalationStep" style="margin-left: 100px;">
            <el-icon><Plus /></el-icon> 添加升级步骤
          </el-button>
        </div>

        <el-form-item label="启用">
          <el-switch v-model="formData.enabled" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import type { FormInstance, FormRules } from 'element-plus'
import dayjs from 'dayjs'
import { alertApi, authApi } from '@/api'

const loading = ref(false)
const submitLoading = ref(false)
const tableData = ref<any[]>([])
const dialogVisible = ref(false)
const dialogType = ref<'add' | 'edit'>('add')
const editingId = ref<number | null>(null)
const formRef = ref<FormInstance>()
const userOptions = ref<any[]>([])

const pagination = reactive({
  page: 1,
  pageSize: 10,
  total: 0
})

const defaultNotificationChannels = () => ({
  in_app: { enabled: false, userIds: [] as number[] },
  email: { enabled: false, userIds: [] as number[] },
  webhook: { enabled: false, url: '' }
})

const defaultEscalationPolicy = () => ({
  enabled: false,
  steps: [
    { afterMinutes: 15, level: 'critical', channels: ['in_app'] }
  ]
})

const formData = reactive<any>({
  name: '',
  description: '',
  metricName: 'cpu_usage',
  condition: 'gt',
  threshold: 80,
  duration: 300,
  level: 'warning',
  effectiveTimeStart: '',
  effectiveTimeEnd: '',
  enabled: true,
  notificationChannels: defaultNotificationChannels(),
  escalationPolicy: defaultEscalationPolicy()
})

const formRules: FormRules = {
  name: [{ required: true, message: '请输入规则名称', trigger: 'blur' }],
  metricName: [{ required: true, message: '请选择监控指标', trigger: 'change' }],
  condition: [{ required: true, message: '请选择条件', trigger: 'change' }],
  threshold: [{ required: true, message: '请输入阈值', trigger: 'blur' }],
  level: [{ required: true, message: '请选择告警级别', trigger: 'change' }]
}

const conditionMap: Record<string, string> = {
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
  eq: '=',
  neq: '!='
}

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

const hasAnyChannel = (row: any) => {
  const ch = row.notificationChannels
  if (!ch) return false
  return ch.in_app?.enabled || ch.email?.enabled || ch.webhook?.enabled
}

const formatTime = (time: string) => {
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss')
}

const resetForm = () => {
  formData.name = ''
  formData.description = ''
  formData.metricName = 'cpu_usage'
  formData.condition = 'gt'
  formData.threshold = 80
  formData.duration = 300
  formData.level = 'warning'
  formData.effectiveTimeStart = ''
  formData.effectiveTimeEnd = ''
  formData.enabled = true
  formData.notificationChannels = defaultNotificationChannels()
  formData.escalationPolicy = defaultEscalationPolicy()
}

const normalizeChannels = (channels: any) => {
  const defaults = defaultNotificationChannels()
  if (!channels) return defaults
  return {
    in_app: {
      enabled: channels.in_app?.enabled ?? false,
      userIds: channels.in_app?.userIds ?? []
    },
    email: {
      enabled: channels.email?.enabled ?? false,
      userIds: channels.email?.userIds ?? []
    },
    webhook: {
      enabled: channels.webhook?.enabled ?? false,
      url: channels.webhook?.url ?? ''
    }
  }
}

const normalizeEscalation = (policy: any) => {
  const defaults = defaultEscalationPolicy()
  if (!policy) return defaults
  return {
    enabled: policy.enabled ?? false,
    steps: Array.isArray(policy.steps) && policy.steps.length > 0
      ? policy.steps.map((s: any) => ({
          afterMinutes: s.afterMinutes ?? 15,
          level: s.level ?? 'critical',
          channels: s.channels ?? ['in_app']
        }))
      : defaults.steps
  }
}

const addEscalationStep = () => {
  formData.escalationPolicy.steps.push({
    afterMinutes: 30,
    level: 'emergency',
    channels: ['in_app']
  })
}

const removeEscalationStep = (index: number) => {
  formData.escalationPolicy.steps.splice(index, 1)
}

const fetchData = async () => {
  loading.value = true
  try {
    const res: any = await alertApi.getRules({
      page: pagination.page,
      pageSize: pagination.pageSize
    })
    tableData.value = res.list
    pagination.total = res.total
  } finally {
    loading.value = false
  }
}

const fetchUsers = async () => {
  try {
    const res: any = await authApi.getUsers()
    userOptions.value = res || []
  } catch (error) {
    console.error('获取用户列表失败:', error)
  }
}

const handleAdd = () => {
  dialogType.value = 'add'
  resetForm()
  dialogVisible.value = true
}

const handleEdit = (row: any) => {
  dialogType.value = 'edit'
  editingId.value = row.id
  formData.name = row.name
  formData.description = row.description || ''
  formData.metricName = row.metricName
  formData.condition = row.condition
  formData.threshold = row.threshold
  formData.duration = row.duration || 0
  formData.level = row.level
  formData.effectiveTimeStart = row.effectiveTimeStart || ''
  formData.effectiveTimeEnd = row.effectiveTimeEnd || ''
  formData.enabled = row.enabled
  formData.notificationChannels = normalizeChannels(row.notificationChannels)
  formData.escalationPolicy = normalizeEscalation(row.escalationPolicy)
  dialogVisible.value = true
}

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()
  submitLoading.value = true
  try {
    const payload = { ...formData }
    if (payload.notificationChannels.webhook?.enabled && !payload.notificationChannels.webhook.url) {
      ElMessage.warning('请填写 Webhook URL')
      submitLoading.value = false
      return
    }
    if (payload.escalationPolicy.enabled) {
      for (const step of payload.escalationPolicy.steps) {
        if (!step.afterMinutes || step.afterMinutes <= 0) {
          ElMessage.warning('升级超时时间必须大于0')
          submitLoading.value = false
          return
        }
      }
    }
    if (dialogType.value === 'add') {
      await alertApi.createRule(payload)
      ElMessage.success('添加成功')
    } else {
      await alertApi.updateRule(editingId.value!, payload)
      ElMessage.success('编辑成功')
    }
    dialogVisible.value = false
    fetchData()
  } finally {
    submitLoading.value = false
  }
}

const handleToggle = async (row: any) => {
  try {
    await alertApi.updateRule(row.id, { enabled: row.enabled })
    ElMessage.success(row.enabled ? '已启用' : '已禁用')
  } catch (error) {
    row.enabled = !row.enabled
  }
}

const handleDelete = (row: any) => {
  ElMessageBox.confirm(`确定要删除规则 "${row.name}" 吗？`, '提示', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    await alertApi.deleteRule(row.id)
    ElMessage.success('删除成功')
    fetchData()
  }).catch(() => {})
}

onMounted(() => {
  fetchData()
  fetchUsers()
})
</script>

<style scoped>
.pagination {
  display: flex;
  justify-content: flex-end;
}

.mt-20 {
  margin-top: 20px;
}

.form-tip {
  font-size: 12px;
  color: #909399;
  line-height: 1;
  padding-top: 4px;
}

.channel-config {
  display: flex;
  align-items: center;
  width: 100%;
}

.escalation-steps {
  margin-left: 100px;
  margin-bottom: 18px;
}

.escalation-step {
  background: #f9fafb;
  border: 1px solid #e5e7eb;
  border-radius: 6px;
  padding: 12px 16px 0;
  margin-bottom: 12px;
}

.step-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.step-title {
  font-weight: 600;
  font-size: 13px;
  color: #374151;
}
</style>
