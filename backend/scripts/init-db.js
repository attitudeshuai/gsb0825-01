const { initDatabase, User, MonitorTarget, AlertRule, Metric, AlertEvent, OpsTicket, Notification } = require('../models');
const bcrypt = require('bcryptjs');

const defaultNotificationChannels = {
  in_app: { enabled: true, userIds: [1, 2, 3] },
  email: { enabled: false, userIds: [1], extraEmails: [] },
  webhook: { enabled: false, url: '' }
};

const defaultEscalationPolicy = (escalateLevel) => ({
  enabled: true,
  timeout: 1800,
  escalateLevel,
  repeatInterval: 1800,
  maxRounds: 5
});

const initData = async () => {
  try {
    console.log('开始初始化数据库...');
    await initDatabase(true);

    console.log('创建默认用户...');
    const adminPassword = await bcrypt.hash('123456', 10);
    const admin = await User.create({
      username: 'admin',
      password: '123456',
      email: 'admin@example.com',
      realName: '系统管理员',
      role: 'admin',
      phone: '13800000001',
      status: 'active'
    });

    await User.create({
      username: 'manager',
      password: '123456',
      email: 'manager@example.com',
      realName: '运维主管',
      role: 'manager',
      phone: '13800000002',
      status: 'active'
    });

    await User.create({
      username: 'engineer',
      password: '123456',
      email: 'engineer@example.com',
      realName: '运维工程师',
      role: 'engineer',
      phone: '13800000003',
      status: 'active'
    });

    console.log('创建示例监控目标...');
    const targets = await MonitorTarget.bulkCreate([
      {
        name: 'Web 服务器 01',
        type: 'server',
        ip: '192.168.1.101',
        hostname: 'web-server-01',
        description: '主站 Web 服务器',
        status: 'online',
        tags: ['production', 'web'],
        createdBy: admin.id
      },
      {
        name: 'Web 服务器 02',
        type: 'server',
        ip: '192.168.1.102',
        hostname: 'web-server-02',
        description: '备用 Web 服务器',
        status: 'online',
        tags: ['production', 'web'],
        createdBy: admin.id
      },
      {
        name: '数据库主节点',
        type: 'database',
        ip: '192.168.1.201',
        hostname: 'db-master',
        port: 3306,
        description: 'MySQL 主数据库',
        status: 'online',
        tags: ['production', 'mysql'],
        createdBy: admin.id
      },
      {
        name: 'Redis 缓存',
        type: 'middleware',
        ip: '192.168.1.211',
        hostname: 'redis-01',
        port: 6379,
        description: 'Redis 缓存服务',
        status: 'online',
        tags: ['production', 'redis'],
        createdBy: admin.id
      },
      {
        name: '用户 API 服务',
        type: 'application',
        ip: '192.168.1.151',
        hostname: 'api-user',
        port: 8080,
        description: '用户中心 API 服务',
        status: 'online',
        tags: ['production', 'api'],
        createdBy: admin.id
      },
      {
        name: '支付 API 端点',
        type: 'api',
        ip: '192.168.1.161',
        hostname: 'api-payment',
        port: 8080,
        description: '支付网关 API',
        status: 'warning',
        tags: ['production', 'payment'],
        createdBy: admin.id
      }
    ]);

    console.log('创建示例告警规则...');
    await AlertRule.bulkCreate([
      {
        name: 'CPU 使用率过高',
        description: 'CPU 使用率超过 80% 时触发告警',
        metricName: 'cpu_usage',
        condition: 'gt',
        threshold: 80,
        duration: 300,
        level: 'warning',
        enabled: true,
        notificationChannels: defaultNotificationChannels,
        escalationPolicy: defaultEscalationPolicy('critical'),
        createdBy: admin.id
      },
      {
        name: '内存使用率过高',
        description: '内存使用率超过 90% 时触发告警',
        metricName: 'memory_usage',
        condition: 'gt',
        threshold: 90,
        duration: 300,
        level: 'critical',
        enabled: true,
        notificationChannels: defaultNotificationChannels,
        escalationPolicy: defaultEscalationPolicy('emergency'),
        createdBy: admin.id
      },
      {
        name: '磁盘使用率过高',
        description: '磁盘使用率超过 85% 时触发告警',
        metricName: 'disk_usage',
        condition: 'gt',
        threshold: 85,
        duration: 600,
        level: 'warning',
        enabled: true,
        notificationChannels: defaultNotificationChannels,
        escalationPolicy: defaultEscalationPolicy('critical'),
        createdBy: admin.id
      },
      {
        name: 'API 响应时间过长',
        description: 'API 响应时间超过 2 秒时触发告警',
        metricName: 'response_time',
        condition: 'gt',
        threshold: 2000,
        duration: 60,
        level: 'warning',
        enabled: true,
        notificationChannels: defaultNotificationChannels,
        escalationPolicy: defaultEscalationPolicy('critical'),
        createdBy: admin.id
      }
    ]);

    console.log('创建示例指标数据...');
    const now = new Date();
    const metricsData = [];
    
    targets.forEach(target => {
      const metricTypes = [
        { name: 'cpu_usage', unit: '%', base: 30, variance: 50 },
        { name: 'memory_usage', unit: '%', base: 50, variance: 40 },
        { name: 'disk_usage', unit: '%', base: 60, variance: 25 }
      ];

      metricTypes.forEach(metric => {
        for (let i = 0; i < 24; i++) {
          metricsData.push({
            targetId: target.id,
            metricName: metric.name,
            metricValue: Math.min(100, Math.max(0, metric.base + (Math.random() - 0.5) * metric.variance)),
            unit: metric.unit,
            timestamp: new Date(now.getTime() - (24 - i) * 60 * 60 * 1000),
            source: 'mock'
          });
        }
      });
    });

    await Metric.bulkCreate(metricsData);

    console.log('创建示例告警事件...');
    await AlertEvent.bulkCreate([
      {
        ruleId: 1,
        ruleName: 'CPU 使用率过高',
        targetId: targets[0].id,
        targetName: targets[0].name,
        metricName: 'cpu_usage',
        metricValue: 85.5,
        threshold: 80,
        condition: 'gt',
        level: 'warning',
        status: 'acknowledged',
        dedupKey: `1:${targets[0].id}`,
        firstTriggeredAt: new Date(Date.now() - 3600000),
        lastTriggeredAt: new Date(Date.now() - 1800000),
        triggerCount: 5
      },
      {
        ruleId: 2,
        ruleName: '内存使用率过高',
        targetId: targets[2].id,
        targetName: targets[2].name,
        metricName: 'memory_usage',
        metricValue: 92.3,
        threshold: 90,
        condition: 'gt',
        level: 'critical',
        status: 'triggered',
        dedupKey: `2:${targets[2].id}`,
        firstTriggeredAt: new Date(Date.now() - 1800000),
        lastTriggeredAt: new Date(),
        triggerCount: 3
      }
    ]);

    console.log('创建示例通知...');
    await Notification.bulkCreate([
      {
        type: 'alert',
        title: '【告警触发】[严重] 内存使用率过高',
        content: `告警规则：内存使用率过高\n监控对象：${targets[2].name}\n监控指标：memory_usage\n当前值/阈值：92.3 / 90\n告警级别：严重\n事件状态：triggered\n触发次数：3`,
        recipientId: 1,
        relatedId: 2,
        relatedType: 'AlertEvent',
        channel: 'in_app',
        status: 'sent',
        sentAt: new Date()
      },
      {
        type: 'alert',
        title: '【告警触发】[严重] 内存使用率过高',
        content: `告警规则：内存使用率过高\n监控对象：${targets[2].name}\n监控指标：memory_usage\n当前值/阈值：92.3 / 90\n告警级别：严重\n事件状态：triggered\n触发次数：3`,
        recipientId: 2,
        relatedId: 2,
        relatedType: 'AlertEvent',
        channel: 'in_app',
        status: 'sent',
        sentAt: new Date()
      }
    ]);

    console.log('创建示例工单...');
    await OpsTicket.bulkCreate([
      {
        ticketNo: 'TK2026060100001',
        title: 'Web 服务器 01 CPU 使用率过高',
        description: 'Web 服务器 01 CPU 使用率持续超过 80%，需要调查原因',
        type: 'fault',
        priority: 'high',
        status: 'processing',
        targetId: targets[0].id,
        createdBy: admin.id,
        assignedTo: 3,
        slaDeadline: new Date(Date.now() + 4 * 60 * 60 * 1000)
      },
      {
        ticketNo: 'TK2026060100002',
        title: '日常巡检 - 数据库服务器',
        description: '本周数据库服务器日常巡检',
        type: 'inspection',
        priority: 'low',
        status: 'pending',
        targetId: targets[2].id,
        createdBy: admin.id,
        slaDeadline: new Date(Date.now() + 72 * 60 * 60 * 1000)
      }
    ]);

    console.log('数据初始化完成！');
    console.log('默认账号: admin / 123456');
    process.exit(0);
  } catch (error) {
    console.error('数据初始化失败:', error);
    process.exit(1);
  }
};

initData();
