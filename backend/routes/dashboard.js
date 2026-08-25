const express = require('express');
const { Op, fn, col, literal } = require('sequelize');
const { MonitorTarget, AlertEvent, OpsTicket, Metric } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

router.get('/stats', async (req, res) => {
  try {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const [targetStats, alertStats, activeAlerts, ticketStats] = await Promise.all([
      MonitorTarget.findAll({
        attributes: ['status', [fn('COUNT', col('id')), 'count']],
        group: ['status']
      }),
      AlertEvent.count({
        where: { createdAt: { [Op.gte]: todayStart } }
      }),
      AlertEvent.count({
        where: { status: { [Op.in]: ['triggered', 'acknowledged'] } }
      }),
      OpsTicket.findAll({
        attributes: ['status', [fn('COUNT', col('id')), 'count']],
        group: ['status']
      })
    ]);

    const targetCount = { total: 0, online: 0, offline: 0, warning: 0, unknown: 0 };
    targetStats.forEach(s => {
      targetCount.total += s.dataValues.count;
      targetCount[s.status] = s.dataValues.count;
    });

    const ticketCount = { total: 0, pending: 0, processing: 0, resolved: 0, closed: 0 };
    ticketStats.forEach(s => {
      ticketCount.total += s.dataValues.count;
      ticketCount[s.status] = s.dataValues.count;
    });

    const healthScore = targetCount.total > 0
      ? Math.round((targetCount.online / targetCount.total) * 100)
      : 0;

    res.json({
      success: true,
      data: {
        targets: targetCount,
        alerts: {
          today: alertStats,
          active: activeAlerts
        },
        tickets: ticketCount,
        healthScore
      }
    });
  } catch (error) {
    console.error('获取统计数据错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.get('/recent-alerts', async (req, res) => {
  try {
    const { limit = 10 } = req.query;

    const alerts = await AlertEvent.findAll({
      order: [['createdAt', 'DESC']],
      limit: parseInt(limit),
      include: [{
        model: MonitorTarget,
        as: 'target',
        attributes: ['id', 'name', 'type']
      }]
    });

    res.json({
      success: true,
      data: alerts
    });
  } catch (error) {
    console.error('获取最近告警错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

router.get('/target-metrics/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const metricNames = ['cpu_usage', 'memory_usage', 'disk_usage', 'network_in', 'network_out'];
    
    const result = {};
    
    for (const metricName of metricNames) {
      const metrics = await Metric.findAll({
        where: {
          targetId: id,
          metricName,
          timestamp: { [Op.gte]: literal('DATE_SUB(NOW(), INTERVAL 24 HOUR)') }
        },
        order: [['timestamp', 'ASC']]
      });
      result[metricName] = metrics;
    }

    res.json({
      success: true,
      data: result
    });
  } catch (error) {
    console.error('获取目标指标错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

module.exports = router;
