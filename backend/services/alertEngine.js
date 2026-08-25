const { Op } = require('sequelize');
const { AlertRule, AlertEvent, Metric, MonitorTarget } = require('../models');

// 风暴抑制窗口：相同规则+目标在该时间内不重复创建事件（与 PROJECT_FEATURES 约定一致）
const SUPPRESS_WINDOW_MS = 5 * 60 * 1000;

// 阈值比较
const compare = (value, condition, threshold) => {
  const v = parseFloat(value);
  const t = parseFloat(threshold);
  switch (condition) {
    case 'gt': return v > t;
    case 'gte': return v >= t;
    case 'lt': return v < t;
    case 'lte': return v <= t;
    case 'eq': return v === t;
    case 'neq': return v !== t;
    default: return false;
  }
};

// 判断当前时间是否落在规则生效时间段内（支持跨天，如 22:00-06:00）
const isInEffectiveWindow = (rule, now = new Date()) => {
  const start = rule.effectiveTimeStart || '00:00';
  const end = rule.effectiveTimeEnd || '23:59';
  const cur = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (start <= end) {
    return cur >= start && cur <= end;
  }
  // 跨天窗口
  return cur >= start || cur <= end;
};

// 规则是否适用于该监控目标（targetType / targetIds 为空表示不限制）
const ruleAppliesToTarget = (rule, target) => {
  if (rule.targetType && rule.targetType !== target.type) return false;
  if (Array.isArray(rule.targetIds) && rule.targetIds.length > 0) {
    if (!rule.targetIds.includes(target.id)) return false;
  }
  return true;
};

// 持续时间校验：要求过去 duration 秒内该指标持续满足条件，避免瞬时抖动误告警
const sustainedOverThreshold = async (targetId, rule, latestValue) => {
  if (!rule.duration || rule.duration <= 0) return true;

  const since = new Date(Date.now() - rule.duration * 1000);
  const points = await Metric.findAll({
    where: {
      targetId,
      metricName: rule.metricName,
      timestamp: { [Op.gte]: since }
    },
    order: [['timestamp', 'ASC']]
  });

  // 至少要有历史样本，且窗口内所有样本都满足条件才判定为“持续”
  if (points.length === 0) return false;
  return points.every((p) => compare(p.metricValue, rule.condition, rule.threshold));
};

// 针对某个目标的一批指标评估所有匹配规则，超阈值则创建/合并告警事件
const evaluateMetrics = async (targetId, metrics) => {
  try {
    const target = await MonitorTarget.findByPk(targetId);
    if (!target) return;

    const rules = await AlertRule.findAll({ where: { enabled: true } });
    if (rules.length === 0) return;

    const now = new Date();

    for (const rule of rules) {
      if (!ruleAppliesToTarget(rule, target)) continue;
      if (!isInEffectiveWindow(rule, now)) continue;

      // 本批上报中匹配该规则指标的最新一条
      const matched = metrics.filter((m) => m.name === rule.metricName);
      if (matched.length === 0) continue;
      const metricValue = matched[matched.length - 1].value;

      if (!compare(metricValue, rule.condition, rule.threshold)) continue;
      if (!(await sustainedOverThreshold(targetId, rule, metricValue))) continue;

      // 风暴抑制：相同规则+目标在窗口内已有未闭合(触发中/已确认)事件，则累加计数、更新时间，不新建
      const existing = await AlertEvent.findOne({
        where: {
          ruleId: rule.id,
          targetId,
          status: { [Op.in]: ['triggered', 'acknowledged'] },
          lastTriggeredAt: { [Op.gte]: new Date(Date.now() - SUPPRESS_WINDOW_MS) }
        },
        order: [['lastTriggeredAt', 'DESC']]
      });

      if (existing) {
        existing.triggerCount += 1;
        existing.lastTriggeredAt = now;
        existing.metricValue = metricValue;
        await existing.save();
        continue;
      }

      // 新建告警事件 —— 触发 AlertEvent 的 afterCreate hook 自动发送通知
      await AlertEvent.create({
        ruleId: rule.id,
        ruleName: rule.name,
        targetId,
        targetName: target.name,
        metricName: rule.metricName,
        metricValue,
        threshold: rule.threshold,
        condition: rule.condition,
        level: rule.level,
        status: 'triggered',
        firstTriggeredAt: now,
        lastTriggeredAt: now,
        triggerCount: 1
      });
    }
  } catch (error) {
    console.error('告警规则评估失败:', error.message);
  }
};

module.exports = { evaluateMetrics, compare, isInEffectiveWindow, ruleAppliesToTarget };
