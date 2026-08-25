const { Op } = require('sequelize');
const { AlertRule, AlertEvent, Metric, MonitorTarget } = require('../models');
const { notifyAlertTriggered } = require('./notificationService');

const checkCondition = (value, condition, threshold) => {
  const v = Number(value);
  const t = Number(threshold);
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

const isInEffectiveTime = (start, end) => {
  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const parseTime = (timeStr) => {
    if (!timeStr) return null;
    const [h, m] = timeStr.split(':').map(Number);
    return h * 60 + m;
  };

  const startMin = parseTime(start) ?? 0;
  const endMin = parseTime(end) ?? 23 * 60 + 59;

  if (startMin <= endMin) {
    return currentMinutes >= startMin && currentMinutes <= endMin;
  } else {
    return currentMinutes >= startMin || currentMinutes <= endMin;
  }
};

const evaluateMetrics = async (targetId, metrics) => {
  try {
    const target = await MonitorTarget.findByPk(targetId);
    if (!target) return;

    const metricNames = [...new Set(metrics.map(m => m.name))];

    const rules = await AlertRule.findAll({
      where: {
        enabled: true,
        metricName: { [Op.in]: metricNames }
      }
    });

    if (rules.length === 0) return;

    for (const rule of rules) {
      if (rule.targetType || (rule.targetIds && rule.targetIds.length > 0)) {
        if (rule.targetIds && !rule.targetIds.includes(targetId)) {
          continue;
        }
      }

      if (!isInEffectiveTime(rule.effectiveTimeStart, rule.effectiveTimeEnd)) {
        continue;
      }

      const matchingMetrics = metrics.filter(m => m.name === rule.metricName);
      for (const metric of matchingMetrics) {
        const isBreaching = checkCondition(metric.value, rule.condition, rule.threshold);

        if (!isBreaching) continue;

        if (rule.duration && rule.duration > 0) {
          const sinceTime = new Date(Date.now() - rule.duration * 1000);
          const recentMetrics = await Metric.findAll({
            where: {
              targetId,
              metricName: rule.metricName,
              timestamp: { [Op.gte]: sinceTime }
            },
            order: [['timestamp', 'ASC']]
          });

          if (recentMetrics.length === 0) continue;

          const allBreaching = recentMetrics.every(m =>
            checkCondition(m.metricValue, rule.condition, rule.threshold)
          );

          if (!allBreaching) continue;

          const boundaryMetric = await Metric.findOne({
            where: {
              targetId,
              metricName: rule.metricName,
              timestamp: { [Op.lte]: sinceTime }
            },
            order: [['timestamp', 'DESC']]
          });

          if (!boundaryMetric) continue;

          if (!checkCondition(boundaryMetric.metricValue, rule.condition, rule.threshold)) {
            continue;
          }
        }

        const existingEvent = await AlertEvent.findOne({
          where: {
            ruleId: rule.id,
            targetId,
            status: { [Op.in]: ['triggered', 'acknowledged'] }
          }
        });

        if (existingEvent) {
          existingEvent.metricValue = metric.value;
          existingEvent.lastTriggeredAt = new Date();
          existingEvent.triggerCount += 1;
          await existingEvent.save();
        } else {
          const event = await AlertEvent.create({
            ruleId: rule.id,
            ruleName: rule.name,
            targetId,
            targetName: target.name,
            metricName: rule.metricName,
            metricValue: metric.value,
            threshold: rule.threshold,
            condition: rule.condition,
            level: rule.level,
            originalLevel: rule.level,
            status: 'triggered',
            firstTriggeredAt: new Date(),
            lastTriggeredAt: new Date(),
            triggerCount: 1
          });

          if (ioInstance) {
            ioInstance.emit('alert:new', {
              id: event.id,
              ruleName: event.ruleName,
              targetName: event.targetName,
              level: event.level,
              metricValue: event.metricValue,
              createdAt: event.createdAt
            });
          }

          await notifyAlertTriggered(event, rule);
        }
      }
    }
  } catch (error) {
    console.error('评估告警规则错误:', error);
  }
};

let ioInstance = null;

const setIO = (io) => {
  ioInstance = io;
};

module.exports = {
  evaluateMetrics,
  checkCondition,
  setIO
};
