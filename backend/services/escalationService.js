const { Op } = require('sequelize');
const { AlertEvent, AlertRule } = require('../models');
const notificationService = require('./notificationService');

const levelOrder = ['info', 'warning', 'critical', 'emergency'];

class EscalationService {
  constructor(interval = 60000) {
    this.interval = interval;
    this.timer = null;
  }

  // 扫描超时未认领的告警：只升级原事件级别并追加通知，不新建事件
  async checkEscalations() {
    const events = await AlertEvent.findAll({
      where: {
        status: 'triggered',
        level: { [Op.ne]: 'emergency' }
      }
    });
    if (!events.length) return;

    const ruleIds = [...new Set(events.map(e => e.ruleId).filter(Boolean))];
    const rules = await AlertRule.findAll({ where: { id: ruleIds } });
    const ruleMap = {};
    rules.forEach(r => { ruleMap[r.id] = r; });

    const now = new Date();
    for (const event of events) {
      try {
        const rule = ruleMap[event.ruleId];
        const policy = rule?.escalationPolicy;
        if (!policy?.enabled || !policy.timeoutMinutes) continue;

        const baseTime = event.lastEscalatedAt || event.firstTriggeredAt;
        const elapsed = (now - new Date(baseTime)) / 60000;
        if (elapsed < policy.timeoutMinutes) continue;

        const currentIndex = levelOrder.indexOf(event.level);
        if (currentIndex === -1 || currentIndex >= levelOrder.length - 1) continue;

        event.level = levelOrder[currentIndex + 1];
        event.escalationCount += 1;
        event.lastEscalatedAt = now;
        await event.save();

        console.log(`告警事件 ${event.id} 超时未认领，已升级为 ${event.level}`);
        await notificationService.dispatchAlertNotifications(event, rule, { escalated: true });
      } catch (error) {
        console.error(`告警升级处理失败 (eventId: ${event.id}):`, error);
      }
    }
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.checkEscalations().catch(error => {
        console.error('告警升级扫描错误:', error);
      });
    }, this.interval);
    console.log(`告警升级服务已启动，扫描间隔 ${this.interval / 1000} 秒`);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}

module.exports = new EscalationService(parseInt(process.env.ESCALATION_CHECK_INTERVAL || '60000'));
