const { initDatabase, User, MonitorTarget, AlertRule, Metric, AlertEvent, OpsTicket, Notification } = require('../models');
const bcrypt = require('bcryptjs');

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
        notificationChannels: {
          channels: ['in_app', 'email'],
          recipientUserIds: [],
          recipientRoles: ['manager', 'engineer'],
          webhookUrl: ''
        },
        escalationPolicy: {
          enabled: true,
          timeoutMinutes: 30,
          maxLevel: 'critical'
        },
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
        notificationChannels: {
          channels: ['in_app', 'email', 'webhook'],
          recipientUserIds: [],
          recipientRoles: ['admin', 'manager'],
          webhookUrl: 'https://example.com/alert-webhook'
        },
        escalationPolicy: {
          enabled: true,
          timeoutMinutes: 15,
          maxLevel: 'emergency'
        },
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
        firstTriggeredAt: new Date(Date.now() - 1800000),
        lastTriggeredAt: new Date(),
        triggerCount: 3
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

    console.log('创建示例站内通知...');
    await Notification.bulkCreate([
      {
        type: 'alert',
        title: '【严重】数据库主节点 - 内存使用率过高',
        content: '监控对象：数据库主节点\n指标：memory_usage 当前值 92.3，阈值 > 90\n告警级别：严重',
        recipientId: admin.id,
        relatedId: 2,
        relatedType: 'alert_event',
        channel: 'in_app',
        status: 'sent',
        sentAt: new Date(Date.now() - 1800000)
      },
      {
        type: 'alert',
        title: '【警告】Web 服务器 01 - CPU 使用率过高',
        content: '监控对象：Web 服务器 01\n指标：cpu_usage 当前值 85.5，阈值 > 80\n告警级别：警告',
        recipientId: admin.id,
        relatedId: 1,
        relatedType: 'alert_event',
        channel: 'in_app',
        status: 'read',
        sentAt: new Date(Date.now() - 3600000),
        readAt: new Date(Date.now() - 3000000)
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
