const nodemailer = require('nodemailer');
const axios = require('axios');
const { Notification, User } = require('../models');

let ioInstance = null;

const setIO = (io) => {
  ioInstance = io;
};

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  const host = process.env.EMAIL_HOST;
  if (!host) return null;

  transporter = nodemailer.createTransport({
    host,
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: parseInt(process.env.EMAIL_PORT) === 465,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });

  return transporter;
};

const levelLabels = {
  info: '信息',
  warning: '警告',
  critical: '严重',
  emergency: '紧急'
};

const buildAlertTitle = (event, isEscalation = false) => {
  const prefix = isEscalation ? '[告警升级] ' : '[告警] ';
  return `${prefix}${event.ruleName || event.metricName} - ${event.targetName || ''}`;
};

const buildAlertContent = (event, isEscalation = false) => {
  const lines = [];
  if (isEscalation) {
    lines.push(`告警已升级至: ${levelLabels[event.level] || event.level}`);
  }
  lines.push(`规则: ${event.ruleName || '-'}`);
  lines.push(`监控对象: ${event.targetName || '-'} (ID: ${event.targetId})`);
  lines.push(`指标: ${event.metricName}`);
  lines.push(`当前值: ${event.metricValue}`);
  lines.push(`阈值: ${event.condition} ${event.threshold}`);
  lines.push(`级别: ${levelLabels[event.level] || event.level}`);
  lines.push(`触发时间: ${new Date(event.firstTriggeredAt).toLocaleString('zh-CN')}`);
  return lines.join('\n');
};

const buildAlertHtml = (event, isEscalation = false) => {
  const levelColors = {
    info: '#909399',
    warning: '#e6a23c',
    critical: '#f56c6c',
    emergency: '#c45656'
  };
  const color = levelColors[event.level] || '#909399';

  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <div style="background: ${color}; color: white; padding: 15px; border-radius: 4px 4px 0 0;">
        <h2 style="margin: 0;">${isEscalation ? '告警升级通知' : '告警通知'}</h2>
      </div>
      <div style="border: 1px solid #e5e7eb; border-top: none; padding: 20px; border-radius: 0 0 4px 4px;">
        ${isEscalation ? `<p style="color: ${color}; font-weight: bold; font-size: 16px;">告警已升级至: ${levelLabels[event.level] || event.level}</p>` : ''}
        <table style="width: 100%; border-collapse: collapse;">
          <tr><td style="padding: 8px; color: #666; width: 120px;">规则名称</td><td style="padding: 8px;">${event.ruleName || '-'}</td></tr>
          <tr><td style="padding: 8px; color: #666;">监控对象</td><td style="padding: 8px;">${event.targetName || '-'} (ID: ${event.targetId})</td></tr>
          <tr><td style="padding: 8px; color: #666;">监控指标</td><td style="padding: 8px;">${event.metricName}</td></tr>
          <tr><td style="padding: 8px; color: #666;">当前值</td><td style="padding: 8px; font-weight: bold; color: ${color};">${event.metricValue}</td></tr>
          <tr><td style="padding: 8px; color: #666;">阈值条件</td><td style="padding: 8px;">${event.condition} ${event.threshold}</td></tr>
          <tr><td style="padding: 8px; color: #666;">告警级别</td><td style="padding: 8px;"><span style="background: ${color}; color: white; padding: 2px 8px; border-radius: 3px; font-size: 12px;">${levelLabels[event.level] || event.level}</span></td></tr>
          <tr><td style="padding: 8px; color: #666;">首次触发</td><td style="padding: 8px;">${new Date(event.firstTriggeredAt).toLocaleString('zh-CN')}</td></tr>
        </table>
      </div>
    </div>
  `;
};

const buildWebhookPayload = (event, rule, isEscalation = false) => {
  return {
    event: isEscalation ? 'alert.escalated' : 'alert.triggered',
    timestamp: new Date().toISOString(),
    alert: {
      id: event.id,
      ruleId: event.ruleId,
      ruleName: event.ruleName,
      targetId: event.targetId,
      targetName: event.targetName,
      metricName: event.metricName,
      metricValue: Number(event.metricValue),
      threshold: Number(event.threshold),
      condition: event.condition,
      level: event.level,
      status: event.status,
      firstTriggeredAt: event.firstTriggeredAt,
      lastTriggeredAt: event.lastTriggeredAt,
      escalationCount: event.escalationCount || 0
    },
    rule: rule ? {
      id: rule.id,
      name: rule.name
    } : null
  };
};

const sendInAppNotifications = async (userIds, event, isEscalation = false) => {
  if (!userIds || userIds.length === 0) return [];

  const title = buildAlertTitle(event, isEscalation);
  const content = buildAlertContent(event, isEscalation);
  const notifications = [];

  for (const userId of userIds) {
    try {
      const notification = await Notification.create({
        type: 'alert',
        title,
        content,
        recipientId: userId,
        relatedId: event.id,
        relatedType: 'alert_event',
        channel: 'in_app',
        status: 'sent',
        sentAt: new Date()
      });
      notifications.push(notification);

      if (ioInstance) {
        ioInstance.to(`user:${userId}`).emit('notification:new', {
          id: notification.id,
          type: notification.type,
          title: notification.title,
          content: notification.content,
          relatedId: notification.relatedId,
          relatedType: notification.relatedType,
          createdAt: notification.createdAt
        });
      }
    } catch (error) {
      console.error(`发送站内信失败 (userId: ${userId}):`, error.message);
    }
  }

  return notifications;
};

const sendEmailNotifications = async (userIds, event, isEscalation = false) => {
  if (!userIds || userIds.length === 0) return;

  const transport = getTransporter();
  if (!transport) {
    console.log('邮件服务未配置，跳过邮件通知');
    return;
  }

  const users = await User.findAll({
    where: { id: userIds, status: 'active' },
    attributes: ['id', 'email', 'realName']
  });

  const subject = buildAlertTitle(event, isEscalation);
  const html = buildAlertHtml(event, isEscalation);
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;

  for (const user of users) {
    if (!user.email) continue;

    try {
      await transport.sendMail({
        from,
        to: user.email,
        subject,
        html
      });

      await Notification.create({
        type: 'alert',
        title: subject,
        content: buildAlertContent(event, isEscalation),
        recipientId: user.id,
        relatedId: event.id,
        relatedType: 'alert_event',
        channel: 'email',
        status: 'sent',
        sentAt: new Date()
      });
    } catch (error) {
      console.error(`发送邮件失败 (userId: ${user.id}, email: ${user.email}):`, error.message);
      await Notification.create({
        type: 'alert',
        title: subject,
        content: buildAlertContent(event, isEscalation),
        recipientId: user.id,
        relatedId: event.id,
        relatedType: 'alert_event',
        channel: 'email',
        status: 'failed',
        errorMessage: error.message
      });
    }
  }
};

const sendWebhookNotification = async (webhookUrl, event, rule, isEscalation = false) => {
  if (!webhookUrl) return;

  const payload = buildWebhookPayload(event, rule, isEscalation);

  try {
    await axios.post(webhookUrl, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    await Notification.create({
      type: 'alert',
      title: buildAlertTitle(event, isEscalation),
      content: JSON.stringify(payload),
      channel: 'webhook',
      status: 'sent',
      relatedId: event.id,
      relatedType: 'alert_event',
      sentAt: new Date()
    });
  } catch (error) {
    console.error(`Webhook 通知失败 (url: ${webhookUrl}):`, error.message);
    await Notification.create({
      type: 'alert',
      title: buildAlertTitle(event, isEscalation),
      content: JSON.stringify(payload),
      channel: 'webhook',
      status: 'failed',
      relatedId: event.id,
      relatedType: 'alert_event',
      errorMessage: error.message
    });
  }
};

const notifyAlertTriggered = async (event, rule) => {
  const channels = rule.notificationChannels;
  if (!channels) return;

  const tasks = [];

  if (channels.in_app && channels.in_app.enabled && channels.in_app.userIds) {
    tasks.push(sendInAppNotifications(channels.in_app.userIds, event, false));
  }

  if (channels.email && channels.email.enabled && channels.email.userIds) {
    tasks.push(sendEmailNotifications(channels.email.userIds, event, false));
  }

  if (channels.webhook && channels.webhook.enabled && channels.webhook.url) {
    tasks.push(sendWebhookNotification(channels.webhook.url, event, rule, false));
  }

  await Promise.allSettled(tasks);
};

const notifyAlertEscalated = async (event, rule, stepChannels = null) => {
  const channels = rule.notificationChannels;
  if (!channels) return;

  const tasks = [];

  if (stepChannels && stepChannels.length > 0) {
    if (stepChannels.includes('in_app') && channels.in_app && channels.in_app.userIds) {
      tasks.push(sendInAppNotifications(channels.in_app.userIds, event, true));
    }
    if (stepChannels.includes('email') && channels.email && channels.email.userIds) {
      tasks.push(sendEmailNotifications(channels.email.userIds, event, true));
    }
    if (stepChannels.includes('webhook') && channels.webhook && channels.webhook.url) {
      tasks.push(sendWebhookNotification(channels.webhook.url, event, rule, true));
    }
  } else {
    if (channels.in_app && channels.in_app.enabled && channels.in_app.userIds) {
      tasks.push(sendInAppNotifications(channels.in_app.userIds, event, true));
    }
    if (channels.email && channels.email.enabled && channels.email.userIds) {
      tasks.push(sendEmailNotifications(channels.email.userIds, event, true));
    }
    if (channels.webhook && channels.webhook.enabled && channels.webhook.url) {
      tasks.push(sendWebhookNotification(channels.webhook.url, event, rule, true));
    }
  }

  await Promise.allSettled(tasks);
};

module.exports = {
  setIO,
  notifyAlertTriggered,
  notifyAlertEscalated,
  sendInAppNotifications,
  sendEmailNotifications,
  sendWebhookNotification
};
