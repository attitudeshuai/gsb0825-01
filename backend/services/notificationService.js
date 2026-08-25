const nodemailer = require('nodemailer');
const axios = require('axios');
const { Op } = require('sequelize');
const { Notification, User } = require('../models');

const LEVEL_LABELS = {
  info: '信息',
  warning: '警告',
  critical: '严重',
  emergency: '紧急'
};

let io = null;

const setIO = (socketIO) => {
  io = socketIO;
};

const isEmailConfigured = () => {
  const host = process.env.EMAIL_HOST;
  return !!host && host !== 'smtp.example.com';
};

const createTransport = () => {
  const port = Number(process.env.EMAIL_PORT) || 587;
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port,
    secure: port === 465,
    auth: process.env.EMAIL_USER
      ? { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
      : undefined
  });
};

const buildAlertMessage = (event, rule, reason) => {
  const levelText = LEVEL_LABELS[event.level] || event.level;
  const reasonText = reason === 'escalation' ? '告警升级' : '告警触发';
  const title = `【${reasonText}】[${levelText}] ${event.ruleName || rule.name}`;
  const lines = [
    `告警规则：${event.ruleName || rule.name}`,
    `监控对象：${event.targetName}`,
    `监控指标：${event.metricName}`,
    `当前值/阈值：${event.metricValue} / ${event.threshold}`,
    `告警级别：${levelText}`,
    `事件状态：${event.status}`,
    `触发次数：${event.triggerCount}`,
    `首次触发：${new Date(event.firstTriggeredAt).toLocaleString('zh-CN')}`,
    `最近触发：${new Date(event.lastTriggeredAt).toLocaleString('zh-CN')}`
  ];
  if (reason === 'escalation') {
    lines.push(`升级轮次：第 ${event.escalationCount} 轮`);
    lines.push(`升级时间：${new Date(event.escalatedAt || Date.now()).toLocaleString('zh-CN')}`);
  }
  const content = lines.join('\n');
  const html = `
    <div style="font-family: 'Microsoft YaHei', Arial, sans-serif; line-height: 1.8;">
      <h3 style="color: ${event.level === 'emergency' || event.level === 'critical' ? '#f56c6c' : '#e6a23c'};">${title}</h3>
      <table style="border-collapse: collapse;">
        ${lines.map(line => {
          const [k, ...v] = line.split('：');
          return `<tr><td style="padding:2px 12px 2px 0;color:#909399;">${k}</td><td style="padding:2px 0;font-weight:bold;">${v.join('：')}</td></tr>`;
        }).join('')}
      </table>
      <p style="color:#909399;font-size:12px;margin-top:16px;">此邮件由运维监控平台自动发送，请勿直接回复。</p>
    </div>`;
  const payload = {
    eventId: event.id,
    ruleId: rule.id,
    ruleName: rule.name,
    targetId: event.targetId,
    targetName: event.targetName,
    metricName: event.metricName,
    metricValue: Number(event.metricValue),
    threshold: Number(event.threshold),
    condition: event.condition,
    level: event.level,
    status: event.status,
    reason,
    escalationCount: event.escalationCount || 0,
    triggerCount: event.triggerCount,
    firstTriggeredAt: event.firstTriggeredAt,
    lastTriggeredAt: event.lastTriggeredAt,
    escalatedAt: event.escalatedAt || null,
    timestamp: new Date().toISOString()
  };
  return { title, content, html, payload };
};

const getChannelConfig = (rule, channel) => {
  const channels = rule.notificationChannels;
  if (!channels || typeof channels !== 'object') return null;
  return channels[channel] || null;
};

const resolveRecipients = async (config) => {
  const userIds = Array.isArray(config.userIds) ? config.userIds : [];
  if (userIds.length > 0) {
    return User.findAll({
      where: { id: userIds, status: 'active' }
    });
  }
  return User.findAll({
    where: { role: { [Op.in]: ['admin', 'manager'] }, status: 'active' }
  });
};

const notifyInApp = async (event, message, config) => {
  let users = [];
  try {
    users = await resolveRecipients(config || {});
  } catch (error) {
    console.error('查询站内通知接收人失败:', error.message);
  }

  if (users.length === 0) {
    console.warn(`告警事件 #${event.id} 站内通知没有可用接收人`);
    return;
  }

  for (const user of users) {
    try {
      const notification = await Notification.create({
        type: 'alert',
        title: message.title,
        content: message.content,
        recipientId: user.id,
        relatedId: event.id,
        relatedType: 'AlertEvent',
        channel: 'in_app',
        status: 'sent',
        sentAt: new Date()
      });
      if (io) {
        io.to(`user:${user.id}`).emit('notification:new', {
          id: notification.id,
          title: notification.title,
          content: notification.content,
          type: notification.type,
          relatedId: event.id,
          relatedType: 'AlertEvent',
          createdAt: notification.createdAt
        });
      }
    } catch (error) {
      console.error(`创建站内通知失败 (userId: ${user.id}):`, error.message);
    }
  }
};

const notifyEmail = async (event, message, config) => {
  const recipientSet = new Map();

  try {
    const users = await resolveRecipients(config || {});
    users.forEach(u => {
      if (u.email) recipientSet.set(u.email, u.id);
    });
  } catch (error) {
    console.error('查询邮件接收人失败:', error.message);
  }

  (Array.isArray(config.extraEmails) ? config.extraEmails : []).forEach(email => {
    if (email && !recipientSet.has(email)) recipientSet.set(email, null);
  });

  if (recipientSet.size === 0) {
    console.warn(`告警事件 #${event.id} 邮件通知没有可用接收人`);
    return;
  }

  const record = async (email, recipientId, status, errorMessage) => {
    try {
      await Notification.create({
        type: 'alert',
        title: message.title,
        content: message.content,
        recipientId,
        relatedId: event.id,
        relatedType: 'AlertEvent',
        channel: 'email',
        status,
        sentAt: status === 'sent' ? new Date() : null,
        errorMessage
      });
    } catch (e) {
      console.error('记录邮件通知失败:', e.message);
    }
  };

  if (!isEmailConfigured()) {
    for (const [email, recipientId] of recipientSet) {
      await record(email, recipientId, 'failed', '邮件服务未配置（请检查 EMAIL_HOST 等环境变量）');
    }
    console.warn('邮件服务未配置，跳过实际发送，已记录失败状态');
    return;
  }

  try {
    const transport = createTransport();
    await transport.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: Array.from(recipientSet.keys()).join(','),
      subject: message.title,
      text: message.content,
      html: message.html
    });
    for (const [email, recipientId] of recipientSet) {
      await record(email, recipientId, 'sent');
    }
    console.log(`告警事件 #${event.id} 邮件已发送至: ${Array.from(recipientSet.keys()).join(', ')}`);
  } catch (error) {
    console.error(`告警事件 #${event.id} 邮件发送失败:`, error.message);
    for (const [email, recipientId] of recipientSet) {
      await record(email, recipientId, 'failed', error.message);
    }
  }
};

const notifyWebhook = async (event, message, config) => {
  const url = config && config.url;

  const record = async (status, errorMessage) => {
    try {
      await Notification.create({
        type: 'alert',
        title: message.title,
        content: message.content,
        recipientId: null,
        relatedId: event.id,
        relatedType: 'AlertEvent',
        channel: 'webhook',
        status,
        sentAt: status === 'sent' ? new Date() : null,
        errorMessage
      });
    } catch (e) {
      console.error('记录 webhook 通知失败:', e.message);
    }
  };

  if (!url) {
    console.warn(`告警事件 #${event.id} webhook 未配置 URL，跳过`);
    return;
  }

  try {
    await axios.post(url, message.payload, {
      timeout: 10000,
      headers: { 'Content-Type': 'application/json' }
    });
    await record('sent');
    console.log(`告警事件 #${event.id} webhook 推送成功: ${url}`);
  } catch (error) {
    const errMsg = error.response
      ? `HTTP ${error.response.status}: ${JSON.stringify(error.response.data).slice(0, 500)}`
      : error.message;
    console.error(`告警事件 #${event.id} webhook 推送失败:`, errMsg);
    await record('failed', errMsg);
  }
};

const dispatchAlertNotifications = async (event, rule, reason = 'trigger') => {
  const message = buildAlertMessage(event, rule, reason);

  const inAppConfig = getChannelConfig(rule, 'in_app');
  const emailConfig = getChannelConfig(rule, 'email');
  const webhookConfig = getChannelConfig(rule, 'webhook');

  const tasks = [];
  if (inAppConfig && inAppConfig.enabled !== false) {
    tasks.push(notifyInApp(event, message, inAppConfig));
  }
  if (emailConfig && emailConfig.enabled) {
    tasks.push(notifyEmail(event, message, emailConfig));
  }
  if (webhookConfig && webhookConfig.enabled) {
    tasks.push(notifyWebhook(event, message, webhookConfig));
  }

  if (tasks.length === 0) {
    await notifyInApp(event, message, { userIds: [] });
  } else {
    await Promise.allSettled(tasks);
  }

  try {
    event.lastNotifiedAt = new Date();
    await event.save();
  } catch (e) {
    console.error('更新事件通知时间失败:', e.message);
  }

  return message;
};

module.exports = {
  setIO,
  dispatchAlertNotifications,
  buildAlertMessage
};
