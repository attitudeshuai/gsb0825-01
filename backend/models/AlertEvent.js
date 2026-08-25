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
    defaultValue: 0
  },
  lastEscalatedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  // 活动状态去重键：ruleId:targetId，事件关闭（解决/忽略）时置空
  activeKey: {
    type: DataTypes.STRING(100),
    allowNull: true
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
      name: 'idx_active_key',
      unique: true,
      fields: ['activeKey']
    }
  ]
});

module.exports = AlertEvent;
