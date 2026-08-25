const express = require('express');
const { Notification } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const { page = 1, pageSize = 20, status } = req.query;
    const offset = (page - 1) * pageSize;

    const where = {
      recipientId: req.user.id,
      channel: 'in_app'
    };
    if (status === 'unread') where.status = 'sent';
    if (status === 'read') where.status = 'read';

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
        status: 'sent'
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

router.put('/read-all', async (req, res) => {
  try {
    await Notification.update(
      { status: 'read', readAt: new Date() },
      {
        where: {
          recipientId: req.user.id,
          channel: 'in_app',
          status: 'sent'
        }
      }
    );

    res.json({
      success: true,
      message: '已全部标记为已读'
    });
  } catch (error) {
    console.error('全部标记已读错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.put('/:id/read', async (req, res) => {
  try {
    const notification = await Notification.findOne({
      where: {
        id: req.params.id,
        recipientId: req.user.id,
        channel: 'in_app'
      }
    });
    if (!notification) {
      return res.status(404).json({
        success: false,
        message: '通知不存在'
      });
    }

    if (notification.status !== 'read') {
      notification.status = 'read';
      notification.readAt = new Date();
      await notification.save();
    }

    res.json({
      success: true,
      message: '已标记为已读',
      data: notification
    });
  } catch (error) {
    console.error('标记已读错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

module.exports = router;
