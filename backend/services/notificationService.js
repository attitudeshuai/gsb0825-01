const nodemailer = require('nodemailer');
const axios = require('axios');
const { Op } = require('sequelize');
const { User, Notification } = require('../models');
const { emitToUser } = require('./socket');

// 邮件发送器：复用项目已有的 nodemailer 依赖，读取 .env 中的 EMAIL_* 配置
let transporter = null;
const getTransporter = () => {
  if (transporter) return transporter;
  if (!process.env.EMAIL_HOST) return null;
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: process.env.EMAIL_USER
      ? { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
      : undefined
  });
  return transporter;
};

const levelLabelMap = {
  info: '信息',
  warning: '警告',
  critical: '严重',
  emergency: '紧急'
};

const conditionMap = {
  gt: '>', gte: '>=', lt: '<', lte: '<=', eq: '=', neq: '!='
};

// 根据规则配置的接收人（具体用户 + 角色）解析出去重后的用户列表
const resolveRecipients = async (config) => {
  if (!config) return [];
  const userIds = Array.isArray(config.recipientUserIds) ? config.recipientUserIds : [];
  const roles = Array.isArray(config.recipientRoles) ? config.recipientRoles : [];

  if (userIds.length === 0 && roles.length === 0) return [];

  const orConditions = [];
  if (userIds.length > 0) orConditions.push({ id: { [Op.in]: userIds } });
  if (roles.length > 0) orConditions.push({ role: { [Op.in]: roles } });

  const users = await User.findAll({
    where: {
      status: 'active',
      [Op.or]: orConditions
    }
  });
  return users;
};

// 组装告警通知文案
const buildAlertMessage = (event, extraTitle = '') => {
  const level = levelLabelMap[event.level] || event.level;
  const cond = conditionMap[event.condition] || event.condition;
  const title = `${extraTitle}【${level}】${event.targetName || '监控对象'} - ${event.ruleName || event.metricName}`;
  const content =
    `监控对象：${event.targetName || event.targetId}\n` +
    `触发规则：${event.ruleName || '-'}\n` +
    `指标：${event.metricName} 当前值 ${event.metricValue}，阈值 ${cond} ${event.threshold}\n` +
    `告警级别：${level}\n` +
    `触发时间：${new Date(event.lastTriggeredAt || event.createdAt).toLocaleString('zh-CN')}`;
  return { title, content };
};

// 站内信：写 Notification 表并通过 socket 实时推送
const sendInApp = async (user, event, message) => {
  const notification = await Notification.create({
    type: 'alert',
    title: message.title,
    content: message.content,
    recipientId: user.id,
    relatedId: event.id,
    relatedType: 'alert_event',
    channel: 'in_app',
    status: 'sent',
    sentAt: new Date()
  });
  emitToUser(user.id, 'notification:new', {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    content: notification.content,
    relatedId: notification.relatedId,
    relatedType: notification.relatedType,
    createdAt: notification.createdAt
  });
  return notification;
};

// 邮件通知：使用 nodemailer；未配置 SMTP 时记录失败但不阻塞其它渠道
const sendEmail = async (user, event, message) => {
  const notification = await Notification.create({
    type: 'alert',
    title: message.title,
    content: message.content,
    recipientId: user.id,
    relatedId: event.id,
    relatedType: 'alert_event',
    channel: 'email',
    status: 'pending'
  });

  const mailer = getTransporter();
  if (!mailer || !user.email) {
    notification.status = 'failed';
    notification.errorMessage = !mailer ? '未配置邮件服务(EMAIL_HOST)' : '接收人未设置邮箱';
    await notification.save();
    return notification;
  }

  try {
    await mailer.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to: user.email,
      subject: message.title,
      text: message.content
    });
    notification.status = 'sent';
    notification.sentAt = new Date();
  } catch (error) {
    notification.status = 'failed';
    notification.errorMessage = error.message;
    console.error(`发送告警邮件失败 (user: ${user.id}):`, error.message);
  }
  await notification.save();
  return notification;
};

// Webhook 通知：使用 axios POST 事件详情；接收人维度记录一条通知
const sendWebhook = async (webhookUrl, event, message, user = null) => {
  const notification = await Notification.create({
    type: 'alert',
    title: message.title,
    content: message.content,
    recipientId: user ? user.id : null,
    relatedId: event.id,
    relatedType: 'alert_event',
    channel: 'webhook',
    status: 'pending'
  });

  if (!webhookUrl) {
    notification.status = 'failed';
    notification.errorMessage = '未配置 Webhook 地址';
    await notification.save();
    return notification;
  }

  try {
    await axios.post(webhookUrl, {
      title: message.title,
      content: message.content,
      event: {
        id: event.id,
        ruleName: event.ruleName,
        targetName: event.targetName,
        metricName: event.metricName,
        metricValue: event.metricValue,
        threshold: event.threshold,
        condition: event.condition,
        level: event.level,
        status: event.status
      }
    }, { timeout: 10000 });
    notification.status = 'sent';
    notification.sentAt = new Date();
  } catch (error) {
    notification.status = 'failed';
    notification.errorMessage = error.message;
    console.error(`发送告警 Webhook 失败:`, error.message);
  }
  await notification.save();
  return notification;
};

// 告警通知统一入口：根据规则的 notificationChannels 配置向各渠道推送
const notifyAlert = async (event, config, extraTitle = '') => {
  if (!config) return;
  const channels = Array.isArray(config.channels) ? config.channels : [];
  if (channels.length === 0) return;

  const message = buildAlertMessage(event, extraTitle);

  try {
    const recipients = (channels.includes('in_app') || channels.includes('email'))
      ? await resolveRecipients(config)
      : [];

    const tasks = [];
    for (const user of recipients) {
      if (channels.includes('in_app')) tasks.push(sendInApp(user, event, message));
      if (channels.includes('email')) tasks.push(sendEmail(user, event, message));
    }
    if (channels.includes('webhook')) {
      tasks.push(sendWebhook(config.webhookUrl, event, message));
    }
    await Promise.all(tasks);
  } catch (error) {
    console.error('告警通知推送失败:', error.message);
  }
};

module.exports = { notifyAlert, resolveRecipients, buildAlertMessage };
