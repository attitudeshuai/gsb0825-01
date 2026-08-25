const { AlertEvent, AlertRule } = require('../models');
const notificationService = require('./notificationService');

const LEVEL_ORDER = ['info', 'warning', 'critical', 'emergency'];

const stepUpLevel = (level) => {
  const idx = LEVEL_ORDER.indexOf(level);
  if (idx === -1 || idx >= LEVEL_ORDER.length - 1) return 'emergency';
  return LEVEL_ORDER[idx + 1];
};

const resolveEscalatedLevel = (event, policy, round) => {
  if (round === 1 && policy.escalateLevel) {
    const targetIdx = LEVEL_ORDER.indexOf(policy.escalateLevel);
    const currentIdx = LEVEL_ORDER.indexOf(event.level);
    if (targetIdx > currentIdx) return policy.escalateLevel;
  }
  return stepUpLevel(event.level);
};

const checkEscalations = async () => {
  try {
    const events = await AlertEvent.findAll({
      where: { status: 'triggered' },
      include: [{ model: AlertRule, as: 'alertRule', required: true }]
    });

    const now = Date.now();

    for (const event of events) {
      try {
        const rule = event.alertRule;
        if (!rule || !rule.enabled) continue;

        const policy = rule.escalationPolicy;
        if (!policy || !policy.enabled) continue;

        const count = event.escalationCount || 0;
        const maxRounds = Number(policy.maxRounds) > 0 ? Number(policy.maxRounds) : 5;
        if (count >= maxRounds) continue;

        const timeoutSec = Number(policy.timeout) > 0 ? Number(policy.timeout) : 1800;
        const intervalSec = Number(policy.repeatInterval) > 0 ? Number(policy.repeatInterval) : timeoutSec;

        const base = new Date(event.firstTriggeredAt).getTime();
        const dueAt = base + timeoutSec * 1000 + count * intervalSec * 1000;

        if (now < dueAt) continue;

        const round = count + 1;
        const previousLevel = event.level;
        event.level = resolveEscalatedLevel(event, policy, round);
        event.escalationCount = round;
        event.escalatedAt = new Date();
        await event.save();

        console.log(`告警升级: 事件 #${event.id} ${previousLevel} -> ${event.level}（第 ${round} 轮）`);

        await notificationService.dispatchAlertNotifications(event, rule, 'escalation');
      } catch (error) {
        console.error(`处理告警事件 #${event.id} 升级出错:`, error.message);
      }
    }
  } catch (error) {
    console.error('告警升级检查失败:', error.message);
  }
};

let timer = null;

const startEscalationScheduler = () => {
  const interval = Number(process.env.ESCALATION_CHECK_INTERVAL) || 30000;
  if (timer) clearInterval(timer);
  timer = setInterval(() => {
    checkEscalations().catch(err => console.error('升级调度异常:', err.message));
  }, interval);
  console.log(`告警升级调度器已启动，检查间隔 ${interval / 1000} 秒`);
};

const stopEscalationScheduler = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};

module.exports = {
  checkEscalations,
  startEscalationScheduler,
  stopEscalationScheduler
};
