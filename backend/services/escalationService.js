const { AlertEvent, AlertRule } = require('../models');
const { notifyAlertEscalated } = require('./notificationService');

const LEVEL_ORDER = ['info', 'warning', 'critical', 'emergency'];

const getHigherLevel = (currentLevel, targetLevel) => {
  const currentIdx = LEVEL_ORDER.indexOf(currentLevel);
  const targetIdx = LEVEL_ORDER.indexOf(targetLevel);
  return targetIdx > currentIdx ? targetLevel : null;
};

const checkAndEscalateAlerts = async (io) => {
  try {
    const unacknowledgedEvents = await AlertEvent.findAll({
      where: {
        status: 'triggered'
      },
      include: [{
        model: AlertRule,
        as: 'alertRule',
        required: true
      }]
    });

    for (const event of unacknowledgedEvents) {
      const rule = event.alertRule;
      if (!rule || !rule.escalationPolicy || !rule.escalationPolicy.enabled) {
        continue;
      }

      const steps = rule.escalationPolicy.steps;
      if (!steps || !Array.isArray(steps) || steps.length === 0) {
        continue;
      }

      const escalationCount = event.escalationCount || 0;
      if (escalationCount >= steps.length) {
        continue;
      }

      const currentStep = steps[escalationCount];
      if (!currentStep || !currentStep.afterMinutes) {
        continue;
      }

      const referenceTime = event.lastEscalatedAt || event.firstTriggeredAt;
      const elapsedMinutes = (Date.now() - new Date(referenceTime).getTime()) / 60000;

      if (elapsedMinutes < currentStep.afterMinutes) {
        continue;
      }

      const newLevel = getHigherLevel(event.level, currentStep.level);
      const stepChannels = currentStep.channels || null;
      if (newLevel) {
        event.level = newLevel;
      }
      event.escalationCount = escalationCount + 1;
      event.lastEscalatedAt = new Date();
      await event.save();

      await notifyAlertEscalated(event, rule, stepChannels);

      if (io) {
        io.emit('alert:escalated', {
          id: event.id,
          level: event.level,
          escalationCount: event.escalationCount
        });
      }

      console.log(`告警 #${event.id} 已升级至 ${event.level} (第 ${event.escalationCount} 次升级)`);
    }
  } catch (error) {
    console.error('告警升级检查错误:', error);
  }
};

const startEscalationJob = (io, intervalMs = 60000) => {
  console.log('告警升级定时任务已启动，检查间隔:', intervalMs / 1000, '秒');
  const timer = setInterval(() => {
    checkAndEscalateAlerts(io);
  }, intervalMs);
  return timer;
};

module.exports = {
  checkAndEscalateAlerts,
  startEscalationJob
};
