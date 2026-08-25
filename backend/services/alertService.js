const { Op } = require('sequelize');
const { AlertRule, AlertEvent, Metric, MonitorTarget } = require('../models');
const notificationService = require('./notificationService');

const conditionOps = {
  gt: (value, threshold) => value > threshold,
  gte: (value, threshold) => value >= threshold,
  lt: (value, threshold) => value < threshold,
  lte: (value, threshold) => value <= threshold,
  eq: (value, threshold) => value === threshold,
  neq: (value, threshold) => value !== threshold
};

// 判断当前时间是否在规则生效时间段内（支持跨天，如 22:00 - 06:00）
const isInEffectiveTime = (rule, now = new Date()) => {
  const start = rule.effectiveTimeStart || '00:00';
  const end = rule.effectiveTimeEnd || '23:59';
  const current = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  if (start <= end) {
    return current >= start && current <= end;
  }
  return current >= start || current <= end;
};

const matchTarget = (rule, target) => {
  if (rule.targetType && rule.targetType !== target.type) return false;
  if (Array.isArray(rule.targetIds) && rule.targetIds.length > 0) {
    return rule.targetIds.includes(target.id);
  }
  return true;
};

// 持续时间 > 0 时，要求窗口内指标持续越限
const isSustained = async (rule, targetId, now) => {
  if (!rule.duration || rule.duration <= 0) return true;
  const windowStart = new Date(now.getTime() - rule.duration * 1000);
  const records = await Metric.findAll({
    where: {
      targetId,
      metricName: rule.metricName,
      timestamp: { [Op.gte]: windowStart }
    },
    order: [['timestamp', 'ASC']],
    attributes: ['metricValue', 'timestamp']
  });
  if (!records.length) return false;
  const oldest = records[0];
  if (now - new Date(oldest.timestamp) < rule.duration * 1000) return false;
  const check = conditionOps[rule.condition];
  const threshold = parseFloat(rule.threshold);
  return records.every(r => check(parseFloat(r.metricValue), threshold));
};

// 指标上报后评估告警规则：新触发创建事件并通知，已有活动事件仅更新触发信息
const evaluateMetrics = async (targetId, metrics) => {
  const target = await MonitorTarget.findByPk(targetId);
  if (!target) return;

  const now = new Date();
  const latestValues = {};
  metrics.forEach(m => {
    latestValues[m.name] = parseFloat(m.value);
  });

  const rules = await AlertRule.findAll({
    where: {
      enabled: true,
      metricName: { [Op.in]: Object.keys(latestValues) }
    }
  });

  for (const rule of rules) {
    try {
      if (!matchTarget(rule, target)) continue;
      if (!isInEffectiveTime(rule, now)) continue;

      const value = latestValues[rule.metricName];
      const threshold = parseFloat(rule.threshold);
      const violated = conditionOps[rule.condition](value, threshold);

      const activeEvent = await AlertEvent.findOne({
        where: {
          ruleId: rule.id,
          targetId: target.id,
          status: { [Op.in]: ['triggered', 'acknowledged'] }
        },
        order: [['createdAt', 'DESC']]
      });

      if (!violated) continue;
      if (!(await isSustained(rule, target.id, now))) continue;

      if (activeEvent) {
        activeEvent.lastTriggeredAt = now;
        activeEvent.metricValue = value;
        activeEvent.triggerCount += 1;
        await activeEvent.save();
        continue;
      }

      // activeKey 有唯一索引，并发上报同时触发时只会建出一个事件
      const activeKey = `${rule.id}:${target.id}`;
      try {
        const event = await AlertEvent.create({
          ruleId: rule.id,
          ruleName: rule.name,
          targetId: target.id,
          targetName: target.name,
          metricName: rule.metricName,
          metricValue: value,
          threshold,
          condition: rule.condition,
          level: rule.level,
          status: 'triggered',
          firstTriggeredAt: now,
          lastTriggeredAt: now,
          triggerCount: 1,
          activeKey
        });

        await notificationService.dispatchAlertNotifications(event, rule);
      } catch (error) {
        if (error.name !== 'SequelizeUniqueConstraintError') throw error;
        // 并发下事件已被其他请求创建，转为更新触发信息
        const existing = await AlertEvent.findOne({ where: { activeKey } });
        if (existing) {
          existing.lastTriggeredAt = now;
          existing.metricValue = value;
          existing.triggerCount += 1;
          await existing.save();
        }
      }
    } catch (error) {
      console.error(`告警规则评估失败 (ruleId: ${rule.id}):`, error);
    }
  }
};

module.exports = {
  evaluateMetrics
};
