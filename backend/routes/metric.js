const express = require('express');
const { Op } = require('sequelize');
const { Metric, MonitorTarget } = require('../models');
const authMiddleware = require('../middleware/auth');
const { evaluateMetrics } = require('../services/alertEvaluationService');

const router = express.Router();

router.post('/report', async (req, res) => {
  try {
    const { targetId, metrics, source } = req.body;

    if (!targetId || !metrics || !Array.isArray(metrics)) {
      return res.status(400).json({
        success: false,
        message: '参数错误'
      });
    }

    const target = await MonitorTarget.findByPk(targetId);
    if (!target) {
      return res.status(404).json({
        success: false,
        message: '监控目标不存在'
      });
    }

    const metricRecords = metrics.map(m => ({
      targetId,
      metricName: m.name,
      metricValue: m.value,
      unit: m.unit,
      source: source || 'agent',
      timestamp: m.timestamp ? new Date(m.timestamp) : new Date()
    }));

    await Metric.bulkCreate(metricRecords);

    setImmediate(() => {
      evaluateMetrics(targetId, metrics).catch(err =>
        console.error('异步告警评估错误:', err)
      );
    });

    res.json({
      success: true,
      message: '指标上报成功'
    });
  } catch (error) {
    console.error('指标上报错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.use(authMiddleware);

router.get('/latest', async (req, res) => {
  try {
    const { targetId, metricNames } = req.query;

    if (!targetId) {
      return res.status(400).json({
        success: false,
        message: 'targetId 不能为空'
      });
    }

    const where = { targetId };
    if (metricNames) {
      where.metricName = { [Op.in]: metricNames.split(',') };
    }

    const latestMetrics = await Metric.findAll({
      where,
      order: [['metricName'], ['timestamp', 'DESC']],
      group: ['metricName']
    });

    res.json({
      success: true,
      data: latestMetrics
    });
  } catch (error) {
    console.error('获取最新指标错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.get('/history', async (req, res) => {
  try {
    const { targetId, metricName, startTime, endTime, interval = '1h' } = req.query;

    if (!targetId || !metricName) {
      return res.status(400).json({
        success: false,
        message: 'targetId 和 metricName 不能为空'
      });
    }

    const where = {
      targetId,
      metricName
    };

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
    console.error('获取历史指标错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

module.exports = router;
