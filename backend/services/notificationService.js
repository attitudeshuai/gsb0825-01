const nodemailer = require('nodemailer');
const axios = require('axios');
const { Notification, User } = require('../models');

const levelLabelMap = {
  info: '信息',
  warning: '警告',
  critical: '严重',
  emergency: '紧急'
};

let transporter = null;
const getTransporter = () => {
  if (transporter) return transporter;
  if (!process.env.EMAIL_HOST || !process.env.EMAIL_USER) {
    return null;
  }
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: parseInt(process.env.EMAIL_PORT || '587') === 465,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
  return transporter;
};

const buildMessage = (event, escalated) => {
  const levelLabel = levelLabelMap[event.level] || event.level;
  const prefix = escalated ? '【升级】' : '';
  const title = `${prefix}[${levelLabel}] ${event.ruleName || '告警'} - ${event.targetName || ''}`;
  const content = [
    `告警规则: ${event.ruleName || '-'}`,
    `监控对象: ${event.targetName || '-'}`,
    `指标: ${event.metricName} = ${event.metricValue} (阈值: ${event.threshold})`,
    `级别: ${levelLabel}`,
    `触发次数: ${event.triggerCount}`,
    `首次触发: ${event.firstTriggeredAt ? new Date(event.firstTriggeredAt).toLocaleString('zh-CN') : '-'}`,
    escalated ? '该告警长时间无人认领，已自动升级级别，请尽快处理。' : ''
  ].filter(Boolean).join('\n');
  return { title, content };
};

// 站内通知：为每个接收人写入一条通知记录
const sendInApp = async (event, rule, channels, escalated) => {
  const recipientIds = channels.inApp?.recipients || [];
  if (!recipientIds.length) return;

  const { title, content } = buildMessage(event, escalated);
  const buildRecord = (userId) => ({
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

  try {
    await Notification.bulkCreate(recipientIds.map(buildRecord));
  } catch (error) {
    // 批量写入失败不能中断分发，逐条落 failed 记录，避免静默丢失
    console.error(`站内通知批量写入失败 (eventId: ${event.id}):`, error.message);
    for (const userId of recipientIds) {
      try {
        await Notification.create({
          ...buildRecord(userId),
          status: 'failed',
          sentAt: null,
          errorMessage: error.message
        });
      } catch (innerError) {
        console.error(`站内通知失败记录写入失败 (userId: ${userId}):`, innerError.message);
      }
    }
  }
};

// 邮件通知：按接收人查邮箱，通过 nodemailer 发送，并记录发送结果
const sendEmail = async (event, rule, channels, escalated) => {
  const recipientIds = channels.email?.recipients || [];
  if (!recipientIds.length) return;

  const { title, content } = buildMessage(event, escalated);
  const users = await User.findAll({
    where: { id: recipientIds, status: 'active' },
    attributes: ['id', 'email']
  });
  const mailer = getTransporter();

  for (const user of users) {
    const record = {
      type: 'alert',
      title,
      content,
      recipientId: user.id,
      relatedId: event.id,
      relatedType: 'alert_event',
      channel: 'email'
    };
    try {
      if (!user.email) throw new Error('用户未配置邮箱');
      if (!mailer) throw new Error('邮件服务未配置');
      await mailer.sendMail({
        from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
        to: user.email,
        subject: title,
        text: content
      });
      record.status = 'sent';
      record.sentAt = new Date();
    } catch (error) {
      console.error(`邮件通知发送失败 (userId: ${user.id}):`, error.message);
      record.status = 'failed';
      record.errorMessage = error.message;
    }
    await Notification.create(record);
  }
};

// Webhook 通知：向配置的地址 POST 告警内容
const sendWebhook = async (event, rule, channels, escalated) => {
  const url = channels.webhook?.url;
  if (!url) return;

  const { title, content } = buildMessage(event, escalated);
  const record = {
    type: 'alert',
    title,
    content,
    recipientId: null,
    relatedId: event.id,
    relatedType: 'alert_event',
    channel: 'webhook'
  };
  try {
    await axios.post(url, {
      title,
      content,
      escalated: !!escalated,
      event: {
        id: event.id,
        ruleId: event.ruleId,
        ruleName: event.ruleName,
        targetId: event.targetId,
        targetName: event.targetName,
        metricName: event.metricName,
        metricValue: event.metricValue,
        threshold: event.threshold,
        level: event.level,
        triggerCount: event.triggerCount,
        firstTriggeredAt: event.firstTriggeredAt,
        lastTriggeredAt: event.lastTriggeredAt
      }
    }, { timeout: 5000 });
    record.status = 'sent';
    record.sentAt = new Date();
  } catch (error) {
    console.error(`Webhook 通知发送失败 (url: ${url}):`, error.message);
    record.status = 'failed';
    record.errorMessage = error.message;
  }
  await Notification.create(record);
};

// 按规则的通知配置，将告警推送到各渠道
const dispatchAlertNotifications = async (event, rule, { escalated = false } = {}) => {
  const channels = rule?.notificationChannels;
  if (!channels) return;

  const tasks = [];
  if (channels.inApp?.enabled) tasks.push(sendInApp(event, rule, channels, escalated));
  if (channels.email?.enabled) tasks.push(sendEmail(event, rule, channels, escalated));
  if (channels.webhook?.enabled) tasks.push(sendWebhook(event, rule, channels, escalated));

  await Promise.all(tasks);
};

module.exports = {
  dispatchAlertNotifications
};
