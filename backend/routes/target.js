const express = require('express');
const { Op } = require('sequelize');
const { MonitorTarget, Metric } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/', async (req, res) => {
  try {
    const { page = 1, pageSize = 10, type, status, keyword } = req.query;
    const offset = (page - 1) * pageSize;

    const where = {};
    if (type) where.type = type;
    if (status) where.status = status;
    if (keyword) {
      where[Op.or] = [
        { name: { [Op.like]: `%${keyword}%` } },
        { ip: { [Op.like]: `%${keyword}%` } },
        { hostname: { [Op.like]: `%${keyword}%` } }
      ];
    }

    const { count, rows } = await MonitorTarget.findAndCountAll({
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
    console.error('获取监控对象列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const target = await MonitorTarget.findByPk(req.params.id);
    if (!target) {
      return res.status(404).json({
        success: false,
        message: '监控对象不存在'
      });
    }

    res.json({
      success: true,
      data: target
    });
  } catch (error) {
    console.error('获取监控对象详情错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.post('/', async (req, res) => {
  try {
    const { name, type, ip, hostname, port, description, tags, config } = req.body;

    if (!name || !type) {
      return res.status(400).json({
        success: false,
        message: '名称和类型不能为空'
      });
    }

    const target = await MonitorTarget.create({
      name,
      type,
      ip,
      hostname,
      port,
      description,
      tags,
      config,
      createdBy: req.user.id
    });

    res.json({
      success: true,
      message: '创建成功',
      data: target
    });
  } catch (error) {
    console.error('创建监控对象错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const target = await MonitorTarget.findByPk(req.params.id);
    if (!target) {
      return res.status(404).json({
        success: false,
        message: '监控对象不存在'
      });
    }

    await target.update(req.body);

    res.json({
      success: true,
      message: '更新成功',
      data: target
    });
  } catch (error) {
    console.error('更新监控对象错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const target = await MonitorTarget.findByPk(req.params.id);
    if (!target) {
      return res.status(404).json({
        success: false,
        message: '监控对象不存在'
      });
    }

    await target.destroy();

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除监控对象错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.get('/:id/metrics', async (req, res) => {
  try {
    const { metricName, startTime, endTime } = req.query;
    const where = { targetId: req.params.id };
    if (metricName) where.metricName = metricName;
    if (startTime) where.timestamp = { [Op.gte]: new Date(startTime) };
    if (endTime) {
      where.timestamp = where.timestamp || {};
      where.timestamp[Op.lte] = new Date(endTime);
    }

    const metrics = await Metric.findAll({
      where,
      order: [['timestamp', 'ASC']],
      limit: 1000
    });

    res.json({
      success: true,
      data: metrics
    });
  } catch (error) {
    console.error('获取指标数据错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

module.exports = router;
