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
            <el-tag v-if="isChannelEnabled(row, 'in_app')" type="primary" size="small" class="channel-tag">站内</el-tag>
            <el-tag v-if="isChannelEnabled(row, 'email')" type="success" size="small" class="channel-tag">邮件</el-tag>
            <el-tag v-if="isChannelEnabled(row, 'webhook')" type="warning" size="small" class="channel-tag">Webhook</el-tag>
            <span v-if="enabledChannelCount(row) === 0" class="text-muted">未配置</span>
          </template>
        </el-table-column>
        <el-table-column label="超时升级" width="90">
          <template #default="{ row }">
            <el-tag v-if="row.escalationPolicy && row.escalationPolicy.enabled" type="danger" size="small" effect="plain">已启用</el-tag>
            <span v-else class="text-muted">-</span>
          </template>
        </el-table-column>
        <el-table-column prop="enabled" label="状态" width="100">
          <template #default="{ row }">
            <el-switch v-model="row.enabled" @change="handleToggle(row)" />
          </template>
        </el-table-column>
        <el-table-column prop="effectiveTimeStart" label="生效时间" width="150">
          <template #default="{ row }">
            {{ row.effectiveTimeStart || '00:00' }} - {{ row.effectiveTimeEnd || '23:59' }}
          </template>
        </el-table-column>
        <el-table-column prop="createdAt" label="创建时间" width="180">
          <template #default="{ row }">
            {{ formatTime(row.createdAt) }}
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
        <el-form-item label="启用">
          <el-switch v-model="formData.enabled" />
        </el-form-item>

        <el-divider content-position="left">通知配置</el-divider>
        <el-form-item label="通知方式">
          <el-checkbox-group v-model="formData.notifyChannels">
            <el-checkbox label="in_app">站内通知（通知中心 + 顶栏角标）</el-checkbox>
            <el-checkbox label="email">邮件</el-checkbox>
            <el-checkbox label="webhook">Webhook</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
        <el-form-item v-if="hasUserChannel" label="接收人">
          <el-select
            v-model="formData.notifyUserIds"
            multiple
            filterable
            placeholder="选择接收人，不选则默认通知管理员和主管"
            style="width: 100%"
          >
            <el-option
              v-for="u in userOptions"
              :key="u.id"
              :label="`${u.realName || u.username}（${roleLabelMap[u.role] || u.role}）`"
              :value="u.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item v-if="formData.notifyChannels.includes('email')" label="额外邮箱">
          <el-input v-model="formData.notifyExtraEmails" placeholder="除接收人外额外发送的邮箱，多个用逗号或分号分隔" />
        </el-form-item>
        <el-form-item v-if="formData.notifyChannels.includes('webhook')" label="Webhook 地址" prop="webhookUrl">
          <el-input v-model="formData.webhookUrl" placeholder="https://example.com/webhook，告警触发/升级时以 POST JSON 推送" />
        </el-form-item>

        <el-divider content-position="left">升级策略</el-divider>
        <el-form-item label="超时升级">
          <el-switch v-model="formData.escalationEnabled" />
          <span class="form-tip" style="margin-left: 12px">告警触发后超时无人认领，自动升级级别并按通知方式再通知一轮（不会重复创建告警事件）</span>
        </el-form-item>
        <template v-if="formData.escalationEnabled">
          <el-row :gutter="20">
            <el-col :span="12">
              <el-form-item label="超时时间">
                <el-input-number v-model="formData.escalationTimeoutMin" :min="1" :step="5" style="width: 100%" />
                <div class="form-tip">分钟，告警触发后经过该时间仍未认领则升级</div>
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="升级到">
                <el-select v-model="formData.escalateLevel" style="width: 100%">
                  <el-option label="警告" value="warning" />
                  <el-option label="严重" value="critical" />
                  <el-option label="紧急" value="emergency" />
                </el-select>
                <div class="form-tip">首轮升级到该级别，之后逐级提升至紧急</div>
              </el-form-item>
            </el-col>
          </el-row>
          <el-form-item label="重复升级通知">
            <el-switch v-model="formData.escalationRepeat" />
            <span class="form-tip" style="margin-left: 12px">升级后仍无人认领，按间隔继续升级并再次通知</span>
          </el-form-item>
          <el-form-item v-if="formData.escalationRepeat" label="重复间隔">
            <el-input-number v-model="formData.escalationRepeatMin" :min="1" :step="5" style="width: 200px" />
            <span style="margin-left: 8px; color: #909399">分钟</span>
          </el-form-item>
        </template>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="submitLoading" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, onMounted } from 'vue'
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

const formData = reactive({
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
  notifyChannels: ['in_app'] as string[],
  notifyUserIds: [] as number[],
  notifyExtraEmails: '',
  webhookUrl: '',
  escalationEnabled: false,
  escalationTimeoutMin: 30,
  escalateLevel: 'critical',
  escalationRepeat: false,
  escalationRepeatMin: 30
})

const hasUserChannel = computed(() =>
  formData.notifyChannels.includes('in_app') || formData.notifyChannels.includes('email')
)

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

const roleLabelMap: Record<string, string> = {
  admin: '管理员',
  manager: '主管',
  engineer: '工程师'
}

const formatTime = (time: string) => {
  return dayjs(time).format('YYYY-MM-DD HH:mm:ss')
}

const isChannelEnabled = (row: any, channel: string) => {
  const config = row.notificationChannels
  if (!config || typeof config !== 'object') {
    return channel === 'in_app'
  }
  const channelConfig = config[channel]
  if (!channelConfig) return false
  return channelConfig.enabled !== false
}

const enabledChannelCount = (row: any) => {
  return ['in_app', 'email', 'webhook'].filter(ch => isChannelEnabled(row, ch)).length
}

const parseExtraEmails = (text: string) => {
  return text.split(/[,;，；\s]+/).map(s => s.trim()).filter(Boolean)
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
  formData.notifyChannels = ['in_app']
  formData.notifyUserIds = []
  formData.notifyExtraEmails = ''
  formData.webhookUrl = ''
  formData.escalationEnabled = false
  formData.escalationTimeoutMin = 30
  formData.escalateLevel = 'critical'
  formData.escalationRepeat = false
  formData.escalationRepeatMin = 30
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

  const nc = (row.notificationChannels && typeof row.notificationChannels === 'object')
    ? row.notificationChannels
    : {}
  const inAppConfig = nc.in_app || {}
  const emailConfig = nc.email || {}
  const webhookConfig = nc.webhook || {}
  const channels: string[] = []
  if (inAppConfig.enabled !== false) channels.push('in_app')
  if (emailConfig.enabled) channels.push('email')
  if (webhookConfig.enabled) channels.push('webhook')
  formData.notifyChannels = channels
  formData.notifyUserIds = inAppConfig.userIds || emailConfig.userIds || []
  formData.notifyExtraEmails = (emailConfig.extraEmails || []).join(', ')
  formData.webhookUrl = webhookConfig.url || ''

  const ep = (row.escalationPolicy && typeof row.escalationPolicy === 'object')
    ? row.escalationPolicy
    : {}
  formData.escalationEnabled = !!ep.enabled
  formData.escalationTimeoutMin = ep.timeout ? Math.round(ep.timeout / 60) : 30
  formData.escalateLevel = ep.escalateLevel || 'critical'
  formData.escalationRepeat = (ep.repeatInterval || 0) > 0
  formData.escalationRepeatMin = ep.repeatInterval ? Math.round(ep.repeatInterval / 60) : 30

  dialogVisible.value = true
}

const buildPayload = () => {
  const channels = formData.notifyChannels
  const userIds = channels.includes('in_app') || channels.includes('email')
    ? [...formData.notifyUserIds]
    : []
  return {
    name: formData.name,
    description: formData.description,
    metricName: formData.metricName,
    condition: formData.condition,
    threshold: formData.threshold,
    duration: formData.duration,
    level: formData.level,
    effectiveTimeStart: formData.effectiveTimeStart,
    effectiveTimeEnd: formData.effectiveTimeEnd,
    enabled: formData.enabled,
    notificationChannels: {
      in_app: {
        enabled: channels.includes('in_app'),
        userIds: channels.includes('in_app') ? [...userIds] : []
      },
      email: {
        enabled: channels.includes('email'),
        userIds: channels.includes('email') ? [...userIds] : [],
        extraEmails: channels.includes('email') ? parseExtraEmails(formData.notifyExtraEmails) : []
      },
      webhook: {
        enabled: channels.includes('webhook'),
        url: channels.includes('webhook') ? formData.webhookUrl.trim() : ''
      }
    },
    escalationPolicy: formData.escalationEnabled ? {
      enabled: true,
      timeout: formData.escalationTimeoutMin * 60,
      escalateLevel: formData.escalateLevel,
      repeatInterval: formData.escalationRepeat ? formData.escalationRepeatMin * 60 : 0,
      maxRounds: 5
    } : { enabled: false }
  }
}

const handleSubmit = async () => {
  if (!formRef.value) return
  await formRef.value.validate()
  if (formData.notifyChannels.includes('webhook') && !formData.webhookUrl.trim()) {
    ElMessage.warning('请填写 Webhook 地址')
    return
  }
  submitLoading.value = true
  try {
    const payload = buildPayload()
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

const fetchUsers = async () => {
  try {
    const res: any = await authApi.getUsers()
    userOptions.value = res
  } catch (error) {
    console.error('获取用户列表失败:', error)
  }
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
  line-height: 1.4;
  padding-top: 4px;
}

.channel-tag {
  margin-right: 4px;
}

.text-muted {
  color: #c0c4cc;
}
</style>
