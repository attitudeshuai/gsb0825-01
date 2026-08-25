const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AlertEvent = sequelize.define('AlertEvent', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  ruleId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  ruleName: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  targetId: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  targetName: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  metricName: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  metricValue: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  threshold: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  condition: {
    type: DataTypes.STRING(20),
    allowNull: false
  },
  level: {
    type: DataTypes.ENUM('info', 'warning', 'critical', 'emergency'),
    defaultValue: 'warning'
  },
  status: {
    type: DataTypes.ENUM('triggered', 'acknowledged', 'resolved', 'ignored'),
    defaultValue: 'triggered'
  },
  acknowledgedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  acknowledgedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  resolvedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  resolvedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  resolvedNote: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  ticketId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  suppressed: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  suppressReason: {
    type: DataTypes.STRING(255),
    allowNull: true
  },
  firstTriggeredAt: {
    type: DataTypes.DATE,
    allowNull: false
  },
  lastTriggeredAt: {
    type: DataTypes.DATE,
    allowNull: false
  },
  triggerCount: {
    type: DataTypes.INTEGER,
    defaultValue: 1
  },
  escalationCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '已自动升级轮次'
  },
  escalatedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '最近一次升级时间'
  },
  lastNotifiedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    comment: '最近一次通知发送时间'
  },
  dedupKey: {
    type: DataTypes.STRING(100),
    allowNull: true,
    unique: true,
    comment: '开放中事件去重键 ruleId:targetId，关闭后置 NULL（MySQL 唯一索引允许多个 NULL）'
  }
}, {
  tableName: 'alert_events',
  timestamps: true,
  indexes: [
    {
      name: 'idx_status_level',
      fields: ['status', 'level']
    },
    {
      name: 'idx_target_time',
      fields: ['targetId', 'createdAt']
    },
    {
      name: 'uniq_open_event_per_rule_target',
      unique: true,
      fields: ['dedupKey']
    }
  ],
  hooks: {
    beforeCreate: (event) => {
      event.dedupKey = buildDedupKey(event);
    },
    beforeUpdate: (event) => {
      if (
        event.changed('status') ||
        event.changed('ruleId') ||
        event.changed('targetId')
      ) {
        event.dedupKey = buildDedupKey(event);
      }
    }
  }
});

const OPEN_STATUSES = ['triggered', 'acknowledged'];

const buildDedupKey = (event) => {
  if (event.ruleId && OPEN_STATUSES.includes(event.status)) {
    return `${event.ruleId}:${event.targetId}`;
  }
  return null;
};

module.exports = AlertEvent;
