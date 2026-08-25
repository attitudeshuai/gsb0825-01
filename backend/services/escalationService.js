const { Op } = require('sequelize');
const { AlertEvent, AlertRule } = require('../models');
const { notifyAlert } = require('./notificationService');

// 告警级别升序，用于升级时取下一级
const LEVEL_ORDER = ['info', 'warning', 'critical', 'emergency'];

const nextLevel = (current, maxLevel) => {
  const idx = LEVEL_ORDER.indexOf(current);
  if (idx === -1 || idx >= LEVEL_ORDER.length - 1) return current;

  // 升级目标为下一级
  let targetIdx = idx + 1;

  // 受策略最高级别约束：只做上限封顶，绝不降级。
  // 若当前级别已达到或超过 maxLevel，则保持当前级别（不再升级，也不降级）。
  if (maxLevel) {
    const maxIdx = LEVEL_ORDER.indexOf(maxLevel);
    if (maxIdx !== -1) {
      if (maxIdx <= idx) return current;
      if (targetIdx > maxIdx) targetIdx = maxIdx;
    }
  }

  return LEVEL_ORDER[targetIdx];
};

// 单次升级扫描：找出触发中且长时间未认领的事件，升级级别并追加一轮通知
const runEscalationOnce = async () => {
  try {
    // 仅处理仍处于 triggered（未有人认领）的事件
    const events = await AlertEvent.findAll({
      where: { status: 'triggered', suppressed: false }
    });
    if (events.length === 0) return;

    const now = Date.now();

    for (const event of events) {
      if (!event.ruleId) continue;
      const rule = await AlertRule.findByPk(event.ruleId);
      if (!rule || !rule.escalationPolicy) continue;

      const policy = rule.escalationPolicy;
      if (!policy.enabled) continue;

      const timeoutMs = (parseInt(policy.timeoutMinutes) || 30) * 60 * 1000;
      const baseTime = new Date(event.escalatedAt || event.firstTriggeredAt).getTime();
      if (now - baseTime < timeoutMs) continue;

      const upgraded = nextLevel(event.level, policy.maxLevel);
      // 已达最高级别则不再重复升级（避免无意义的反复通知）
      if (upgraded === event.level) continue;

      // 只更新级别与升级元信息，绝不新建告警事件
      event.level = upgraded;
      event.escalatedAt = new Date();
      event.escalationCount = (event.escalationCount || 0) + 1;
      await event.save();

      // 追加一轮通知，标题标注升级
      await notifyAlert(event, rule.notificationChannels, '【告警升级】');
      console.log(`告警事件 #${event.id} 升级至 ${upgraded}（第 ${event.escalationCount} 次）`);
    }
  } catch (error) {
    console.error('告警升级扫描失败:', error.message);
  }
};

let timer = null;

const start = (intervalMs = 60000) => {
  if (timer) return;
  console.log('告警升级服务启动，周期扫描未认领告警...');
  timer = setInterval(runEscalationOnce, intervalMs);
};

const stop = () => {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
};

module.exports = { start, stop, runEscalationOnce };
