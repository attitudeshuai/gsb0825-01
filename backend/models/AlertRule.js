const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const AlertRule = sequelize.define('AlertRule', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  targetType: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  targetIds: {
    type: DataTypes.JSON,
    allowNull: true
  },
  metricName: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  condition: {
    type: DataTypes.ENUM('gt', 'gte', 'lt', 'lte', 'eq', 'neq'),
    allowNull: false
  },
  threshold: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  duration: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    comment: '持续时间（秒）'
  },
  level: {
    type: DataTypes.ENUM('info', 'warning', 'critical', 'emergency'),
    defaultValue: 'warning'
  },
  alertType: {
    type: DataTypes.ENUM('threshold', 'ratio'),
    defaultValue: 'threshold'
  },
  effectiveTimeStart: {
    type: DataTypes.STRING(10),
    defaultValue: '00:00'
  },
  effectiveTimeEnd: {
    type: DataTypes.STRING(10),
    defaultValue: '23:59'
  },
  notificationChannels: {
    type: DataTypes.JSON,
    allowNull: true
  },
  escalationPolicy: {
    type: DataTypes.JSON,
    allowNull: true
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  tableName: 'alert_rules',
  timestamps: true
});

module.exports = AlertRule;
