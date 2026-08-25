const express = require('express');
const { Op } = require('sequelize');
const { Notification } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// 通知列表（默认返回当前用户的站内通知，支持只看未读）
router.get('/', async (req, res) => {
  try {
    const { page = 1, pageSize = 20, unreadOnly } = req.query;
    const offset = (page - 1) * pageSize;

    const where = {
      recipientId: req.user.id,
      channel: 'in_app'
    };
    if (unreadOnly === 'true') {
      where.status = { [Op.ne]: 'read' };
    }

    const { count, rows } = await Notification.findAndCountAll({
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
    console.error('获取通知列表错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 未读数量（用于顶栏角标）
router.get('/unread-count', async (req, res) => {
  try {
    const count = await Notification.count({
      where: {
        recipientId: req.user.id,
        channel: 'in_app',
        status: { [Op.ne]: 'read' }
      }
    });
    res.json({ success: true, data: { count } });
  } catch (error) {
    console.error('获取未读数量错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 标记单条已读
router.post('/:id/read', async (req, res) => {
  try {
    const notification = await Notification.findOne({
      where: { id: req.params.id, recipientId: req.user.id }
    });
    if (!notification) {
      return res.status(404).json({ success: false, message: '通知不存在' });
    }
    notification.status = 'read';
    notification.readAt = new Date();
    await notification.save();
    res.json({ success: true, message: '已标记为已读', data: notification });
  } catch (error) {
    console.error('标记已读错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 全部标记已读
router.post('/read-all', async (req, res) => {
  try {
    await Notification.update(
      { status: 'read', readAt: new Date() },
      {
        where: {
          recipientId: req.user.id,
          channel: 'in_app',
          status: { [Op.ne]: 'read' }
        }
      }
    );
    res.json({ success: true, message: '全部已读' });
  } catch (error) {
    console.error('全部已读错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

module.exports = router;
