const sequelize = require('../config/database');

const User = require('./User');
const MonitorTarget = require('./MonitorTarget');
const Metric = require('./Metric');
const AlertRule = require('./AlertRule');
const AlertEvent = require('./AlertEvent');
const OpsTicket = require('./OpsTicket');
const Notification = require('./Notification');

MonitorTarget.hasMany(Metric, { foreignKey: 'targetId', as: 'metrics' });
Metric.belongsTo(MonitorTarget, { foreignKey: 'targetId', as: 'target' });

MonitorTarget.hasMany(AlertEvent, { foreignKey: 'targetId', as: 'alertEvents' });
AlertEvent.belongsTo(MonitorTarget, { foreignKey: 'targetId', as: 'target' });

AlertRule.hasMany(AlertEvent, { foreignKey: 'ruleId', as: 'alertEvents' });
AlertEvent.belongsTo(AlertRule, { foreignKey: 'ruleId', as: 'alertRule' });

AlertEvent.hasOne(OpsTicket, { foreignKey: 'alertEventId', as: 'ticket' });
OpsTicket.belongsTo(AlertEvent, { foreignKey: 'alertEventId', as: 'alertEvent' });

User.hasMany(OpsTicket, { foreignKey: 'createdBy', as: 'createdTickets' });
User.hasMany(OpsTicket, { foreignKey: 'assignedTo', as: 'assignedTickets' });
OpsTicket.belongsTo(User, { foreignKey: 'createdBy', as: 'creator' });
OpsTicket.belongsTo(User, { foreignKey: 'assignedTo', as: 'assignee' });

User.hasMany(Notification, { foreignKey: 'recipientId', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'recipientId', as: 'recipient' });

// 告警事件创建后自动推送通知。
// 注意：仅对单条 create 生效；init-db 通过 bulkCreate 播种示例数据不会误发通知。
// 服务在此处懒加载 require，避免与 models 形成循环依赖。
AlertEvent.addHook('afterCreate', async (event) => {
  try {
    const rule = event.ruleId ? await AlertRule.findByPk(event.ruleId) : null;
    const config = rule ? rule.notificationChannels : null;
    if (!config) return;
    const { notifyAlert } = require('../services/notificationService');
    await notifyAlert(event, config);
  } catch (error) {
    console.error('告警通知 hook 执行失败:', error.message);
  }
});

const initDatabase = async (force = false) => {
  try {
    await sequelize.authenticate();
    console.log('数据库连接成功');
    
    await sequelize.sync({ force });
    console.log('数据库表同步完成');
    
    return true;
  } catch (error) {
    console.error('数据库初始化失败:', error);
    throw error;
  }
};

module.exports = {
  sequelize,
  initDatabase,
  User,
  MonitorTarget,
  Metric,
  AlertRule,
  AlertEvent,
  OpsTicket,
  Notification
};
