const express = require('express');
const { Op } = require('sequelize');
const { Notification } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const { page = 1, pageSize = 20, type, readStatus, channel } = req.query;
    const offset = (page - 1) * pageSize;

    const where = { recipientId: req.user.id };
    if (type) where.type = type;
    if (channel) where.channel = channel;
    if (readStatus === 'read') where.readAt = { [Op.ne]: null };
    if (readStatus === 'unread') where.readAt = null;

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
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.get('/unread-count', async (req, res) => {
  try {
    const count = await Notification.count({
      where: {
        recipientId: req.user.id,
        channel: 'in_app',
        readAt: null
      }
    });

    res.json({
      success: true,
      data: { count }
    });
  } catch (error) {
    console.error('获取未读通知数错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/:id/read', async (req, res) => {
  try {
    const notification = await Notification.findByPk(req.params.id);
    if (!notification || notification.recipientId !== req.user.id) {
      return res.status(404).json({
        success: false,
        message: '通知不存在'
      });
    }

    if (!notification.readAt) {
      notification.readAt = new Date();
      notification.status = 'read';
      await notification.save();
    }

    res.json({
      success: true,
      message: '已标记为已读',
      data: notification
    });
  } catch (error) {
    console.error('标记通知已读错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/read-all', async (req, res) => {
  try {
    const [affectedCount] = await Notification.update(
      { readAt: new Date(), status: 'read' },
      {
        where: {
          recipientId: req.user.id,
          channel: 'in_app',
          readAt: null
        }
      }
    );

    res.json({
      success: true,
      message: '全部已标记为已读',
      data: { affectedCount }
    });
  } catch (error) {
    console.error('全部标记已读错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

module.exports = router;
