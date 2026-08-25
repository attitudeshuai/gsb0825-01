const express = require('express');
const { Op } = require('sequelize');
const { OpsTicket, User, AlertEvent } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

const generateTicketNo = () => {
  const date = new Date();
  const prefix = `TK${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}`;
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `${prefix}${random}`;
};

router.get('/', async (req, res) => {
  try {
    const { page = 1, pageSize = 10, status, priority, type, assignedTo, keyword } = req.query;
    const offset = (page - 1) * pageSize;

    const where = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (type) where.type = type;
    if (assignedTo) where.assignedTo = assignedTo;
    if (keyword) where.title = { [Op.like]: `%${keyword}%` };

    const { count, rows } = await OpsTicket.findAndCountAll({
      where,
      offset,
      limit: parseInt(pageSize),
      order: [['createdAt', 'DESC']],
      include: [
        { model: User, as: 'creator', attributes: ['id', 'username', 'realName'] },
        { model: User, as: 'assignee', attributes: ['id', 'username', 'realName'] }
      ]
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
    console.error('获取工单列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const ticket = await OpsTicket.findByPk(req.params.id, {
      include: [
        { model: User, as: 'creator', attributes: ['id', 'username', 'realName'] },
        { model: User, as: 'assignee', attributes: ['id', 'username', 'realName'] },
        { model: AlertEvent, as: 'alertEvent' }
      ]
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: '工单不存在'
      });
    }

    res.json({
      success: true,
      data: ticket
    });
  } catch (error) {
    console.error('获取工单详情错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/', async (req, res) => {
  try {
    const { title, description, type, priority, targetId, alertEventId, assignedTo } = req.body;

    if (!title) {
      return res.status(400).json({
        success: false,
        message: '工单标题不能为空'
      });
    }

    const ticketNo = generateTicketNo();
    const ticket = await OpsTicket.create({
      ticketNo,
      title,
      description,
      type: type || 'fault',
      priority: priority || 'medium',
      targetId,
      alertEventId,
      createdBy: req.user.id,
      assignedTo
    });

    ticket.calculateSLA();
    await ticket.save();

    if (alertEventId) {
      await AlertEvent.update(
        { ticketId: ticket.id },
        { where: { id: alertEventId } }
      );
    }

    res.json({
      success: true,
      message: '工单创建成功',
      data: ticket
    });
  } catch (error) {
    console.error('创建工单错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const ticket = await OpsTicket.findByPk(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: '工单不存在'
      });
    }

    await ticket.update(req.body);

    res.json({
      success: true,
      message: '更新成功',
      data: ticket
    });
  } catch (error) {
    console.error('更新工单错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/:id/start', async (req, res) => {
  try {
    const ticket = await OpsTicket.findByPk(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: '工单不存在'
      });
    }

    ticket.status = 'processing';
    ticket.assignedTo = ticket.assignedTo || req.user.id;
    await ticket.save();

    res.json({
      success: true,
      message: '工单已开始处理',
      data: ticket
    });
  } catch (error) {
    console.error('开始处理工单错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/:id/resolve', async (req, res) => {
  try {
    const { resolution } = req.body;
    const ticket = await OpsTicket.findByPk(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: '工单不存在'
      });
    }

    ticket.status = 'resolved';
    ticket.resolvedAt = new Date();
    ticket.resolution = resolution;
    await ticket.save();

    res.json({
      success: true,
      message: '工单已解决',
      data: ticket
    });
  } catch (error) {
    console.error('解决工单错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/:id/close', async (req, res) => {
  try {
    const ticket = await OpsTicket.findByPk(req.params.id);
    if (!ticket) {
      return res.status(404).json({
        success: false,
        message: '工单不存在'
      });
    }

    ticket.status = 'closed';
    ticket.closedAt = new Date();
    ticket.closedBy = req.user.id;
    await ticket.save();

    res.json({
      success: true,
      message: '工单已关闭',
      data: ticket
    });
  } catch (error) {
    console.error('关闭工单错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

module.exports = router;
