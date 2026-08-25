const { Op } = require('sequelize');
const { AlertRule, AlertEvent, Metric } = require('../models');
const notificationService = require('./notificationService');

const CONDITION_OPS = {
  gt: (a, b) => a > b,
  gte: (a, b) => a >= b,
  lt: (a, b) => a < b,
  lte: (a, b) => a <= b,
  eq: (a, b) => a === b,
  neq: (a, b) => a !== b
};

const matchCondition = (condition, value, threshold) => {
  const op = CONDITION_OPS[condition];
  return op ? op(Number(value), Number(threshold)) : false;
};

const isInEffectiveTime = (rule) => {
  const start = rule.effectiveTimeStart || '00:00';
  const end = rule.effectiveTimeEnd || '23:59';
  const now = new Date();
  const current = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = start.split(':').map(Number);
  const [eh, em] = end.split(':').map(Number);
  return current >= sh * 60 + sm && current <= eh * 60 + em;
};

const matchTargetScope = (rule, target) => {
  if (rule.targetType && target.type && rule.targetType !== target.type) {
    return false;
  }
  const targetIds = Array.isArray(rule.targetIds) ? rule.targetIds : [];
  if (targetIds.length > 0 && !targetIds.includes(target.id)) {
    return false;
  }
  return true;
};

const DEFAULT_REPORT_INTERVAL_MS = 60 * 1000;

const estimateReportInterval = (samples) => {
  if (samples.length < 2) {
    return DEFAULT_REPORT_INTERVAL_MS;
  }
  const gaps = [];
  for (let i = 1; i < samples.length; i++) {
    const gap = new Date(samples[i].timestamp).getTime()
      - new Date(samples[i - 1].timestamp).getTime();
    if (gap > 0) gaps.push(gap);
  }
  if (gaps.length === 0) {
    return DEFAULT_REPORT_INTERVAL_MS;
  }
  gaps.sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
};

const isBreachHeld = async (targetId, metricName, rule) => {
  const durationSec = Number(rule.duration) || 0;
  if (durationSec <= 0) {
    return true;
  }

  const now = Date.now();
  const durationMs = durationSec * 1000;
  const windowStart = now - durationMs;

  // 多取一个默认上报周期的样本，用于回溯越界起点、校验窗口起点被覆盖
  const samples = await Metric.findAll({
    where: {
      targetId,
      metricName,
      timestamp: { [Op.gte]: new Date(windowStart - DEFAULT_REPORT_INTERVAL_MS) }
    },
    order: [['timestamp', 'ASC']]
  });
  if (samples.length === 0) {
    return false;
  }

  const intervalMs = estimateReportInterval(samples);

  // 从最新样本向前回溯，找到连续越界样本段的起点（遇到正常样本即重新计时）
  let streakStart = null;
  for (let i = samples.length - 1; i >= 0; i--) {
    if (!matchCondition(rule.condition, samples[i].metricValue, rule.threshold)) {
      break;
    }
    streakStart = new Date(samples[i].timestamp).getTime();
  }
  if (streakStart === null) {
    return false;
  }

  // 持续窗口内的每一个样本都必须越界（窗口内恢复过则未持续满 duration）
  const inWindow = samples.filter(
    s => new Date(s.timestamp).getTime() >= windowStart
  );
  if (inWindow.length === 0) {
    return false;
  }
  if (!inWindow.every(s => matchCondition(rule.condition, s.metricValue, rule.threshold))) {
    return false;
  }

  // 起点覆盖：连续越界段必须能证明窗口起点时刻已经越界（稀疏上报时容忍一个实测上报间隔）
  if (streakStart > windowStart + intervalMs) {
    return false;
  }

  // 单条越界读数不能证明“持续”：连续越界段至少要跨越一个上报间隔（首条越界即不触发）
  if (now - streakStart < intervalMs) {
    return false;
  }

  return true;
};

const OPEN_STATUSES = ['triggered', 'acknowledged'];

const findOpenEvent = (ruleId, targetId) => {
  return AlertEvent.findOne({
    where: {
      ruleId,
      targetId,
      status: { [Op.in]: OPEN_STATUSES }
    }
  });
};

const bumpEvent = async (event, value) => {
  event.metricValue = value;
  event.lastTriggeredAt = new Date();
  event.triggerCount = (event.triggerCount || 1) + 1;
  await event.save();
};

const createOpenEvent = async (payload) => {
  try {
    const event = await AlertEvent.create({ ...payload, status: 'triggered' });
    return { event, created: true };
  } catch (error) {
    // 并发上报时唯一约束兜底：另一路请求已创建同一规则+目标的开放事件
    if (error.name === 'SequelizeUniqueConstraintError') {
      const existing = await findOpenEvent(payload.ruleId, payload.targetId);
      if (existing) {
        await bumpEvent(existing, payload.metricValue);
        return { event: existing, created: false };
      }
    }
    throw error;
  }
};

const evaluateMetric = async (target, metricName, value) => {
  const rules = await AlertRule.findAll({
    where: { enabled: true, metricName }
  });

  for (const rule of rules) {
    try {
      if (!matchTargetScope(rule, target)) continue;
      if (!isInEffectiveTime(rule)) continue;
      if (!matchCondition(rule.condition, value, rule.threshold)) continue;
      if (!(await isBreachHeld(target.id, metricName, rule))) continue;

      const existing = await findOpenEvent(rule.id, target.id);
      if (existing) {
        await bumpEvent(existing, value);
        continue;
      }

      const now = new Date();
      const { event, created } = await createOpenEvent({
        ruleId: rule.id,
        ruleName: rule.name,
        targetId: target.id,
        targetName: target.name,
        metricName,
        metricValue: value,
        threshold: rule.threshold,
        condition: rule.condition,
        level: rule.level,
        firstTriggeredAt: now,
        lastTriggeredAt: now,
        triggerCount: 1
      });

      // 仅在真正新建事件时通知，并发冲突复用的事件不重复通知
      if (created) {
        console.log(`告警触发: [${event.level}] ${rule.name} - ${target.name} ${metricName}=${value}`);

        notificationService
          .dispatchAlertNotifications(event, rule, 'trigger')
          .catch(err => console.error('触发通知发送失败:', err.message));
      }
    } catch (error) {
      console.error(`评估告警规则 #${rule.id} 出错:`, error.message);
    }
  }
};

const evaluateMetrics = async (target, metrics) => {
  for (const m of metrics) {
    await evaluateMetric(target, m.name, m.value);
  }
};

module.exports = {
  evaluateMetrics,
  matchCondition
};
