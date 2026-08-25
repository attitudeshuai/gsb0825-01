const express = require('express');
const { Op } = require('sequelize');
const { AlertRule, AlertEvent, MonitorTarget } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// 校验通知配置：启用的规则必须至少有一种可用渠道，且渠道配置完整，避免静默不通知
const validateNotificationChannels = (channels) => {
  if (!channels) return '请至少配置一种通知方式';
  const usable = [];
  if (channels.inApp?.enabled) {
    if (!channels.inApp.recipients?.length) return '站内通知已启用，请选择接收人';
    usable.push('inApp');
  }
  if (channels.email?.enabled) {
    if (!channels.email.recipients?.length) return '邮件通知已启用，请选择接收人';
    usable.push('email');
  }
  if (channels.webhook?.enabled) {
    if (!channels.webhook.url) return 'Webhook 已启用，请填写地址';
    usable.push('webhook');
  }
  if (!usable.length) return '请至少启用一种通知方式并配置接收人，否则告警触发后无人知晓';
  return null;
};

router.get('/rules', async (req, res) => {
  try {
    const { page = 1, pageSize = 10, level, enabled, keyword } = req.query;
    const offset = (page - 1) * pageSize;

    const where = {};
    if (level) where.level = level;
    if (enabled !== undefined) where.enabled = enabled === 'true';
    if (keyword) where.name = { [Op.like]: `%${keyword}%` };

    const { count, rows } = await AlertRule.findAndCountAll({
      where,
      offset,
      limit: parseInt(pageSize),
      order: [['createdAt', 'DESC']]
    });

    res.json({
      success: true,
      data: {
        list: rows,
        total: count,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      }
    });
  } catch (error) {
    console.error('获取告警规则列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/rules', async (req, res) => {
  try {
    if (req.body.enabled !== false) {
      const channelError = validateNotificationChannels(req.body.notificationChannels);
      if (channelError) {
        return res.status(400).json({
          success: false,
          message: channelError
        });
      }
    }

    const rule = await AlertRule.create({
      ...req.body,
      createdBy: req.user.id
    });

    res.json({
      success: true,
      message: '创建成功',
      data: rule
    });
  } catch (error) {
    console.error('创建告警规则错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.put('/rules/:id', async (req, res) => {
  try {
    const rule = await AlertRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({
        success: false,
        message: '告警规则不存在'
      });
    }

    // 按更新后的最终状态校验：规则启用时必须配置可用通知渠道
    const finalEnabled = req.body.enabled !== undefined ? req.body.enabled : rule.enabled;
    if (finalEnabled) {
      const finalChannels = req.body.notificationChannels !== undefined
        ? req.body.notificationChannels
        : rule.notificationChannels;
      const channelError = validateNotificationChannels(finalChannels);
      if (channelError) {
        return res.status(400).json({
          success: false,
          message: channelError
        });
      }
    }

    await rule.update(req.body);

    res.json({
      success: true,
      message: '更新成功',
      data: rule
    });
  } catch (error) {
    console.error('更新告警规则错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.delete('/rules/:id', async (req, res) => {
  try {
    const rule = await AlertRule.findByPk(req.params.id);
    if (!rule) {
      return res.status(404).json({
        success: false,
        message: '告警规则不存在'
      });
    }

    await rule.destroy();

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除告警规则错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.get('/events', async (req, res) => {
  try {
    const { page = 1, pageSize = 20, status, level, targetId, startTime, endTime } = req.query;
    const offset = (page - 1) * pageSize;

    const where = {};
    if (status) where.status = status;
    if (level) where.level = level;
    if (targetId) where.targetId = targetId;
    if (startTime) where.createdAt = { [Op.gte]: new Date(startTime) };
    if (endTime) {
      where.createdAt = where.createdAt || {};
      where.createdAt[Op.lte] = new Date(endTime);
    }

    const { count, rows } = await AlertEvent.findAndCountAll({
      where,
      offset,
      limit: parseInt(pageSize),
      order: [['createdAt', 'DESC']],
      include: [{
        model: MonitorTarget,
        as: 'target',
        attributes: ['id', 'name', 'type']
      }]
    });

    res.json({
      success: true,
      data: {
        list: rows,
        total: count,
        page: parseInt(page),
        pageSize: parseInt(pageSize)
      }
    });
  } catch (error) {
    console.error('获取告警事件列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/events/:id/acknowledge', async (req, res) => {
  try {
    const event = await AlertEvent.findByPk(req.params.id);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: '告警事件不存在'
      });
    }

    event.status = 'acknowledged';
    event.acknowledgedBy = req.user.id;
    event.acknowledgedAt = new Date();
    await event.save();

    res.json({
      success: true,
      message: '告警已确认',
      data: event
    });
  } catch (error) {
    console.error('确认告警错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/events/:id/resolve', async (req, res) => {
  try {
    const { resolvedNote } = req.body;
    const event = await AlertEvent.findByPk(req.params.id);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: '告警事件不存在'
      });
    }

    event.status = 'resolved';
    event.resolvedBy = req.user.id;
    event.resolvedAt = new Date();
    event.resolvedNote = resolvedNote;
    event.activeKey = null;
    await event.save();

    res.json({
      success: true,
      message: '告警已解决',
      data: event
    });
  } catch (error) {
    console.error('解决告警错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/events/:id/ignore', async (req, res) => {
  try {
    const event = await AlertEvent.findByPk(req.params.id);
    if (!event) {
      return res.status(404).json({
        success: false,
        message: '告警事件不存在'
      });
    }

    event.status = 'ignored';
    event.activeKey = null;
    await event.save();

    res.json({
      success: true,
      message: '告警已忽略',
      data: event
    });
  } catch (error) {
    console.error('忽略告警错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

module.exports = router;
