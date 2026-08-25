const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const MonitorTarget = sequelize.define('MonitorTarget', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(100),
    allowNull: false
  },
  type: {
    type: DataTypes.ENUM('server', 'application', 'database', 'middleware', 'api'),
    allowNull: false
  },
  ip: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  hostname: {
    type: DataTypes.STRING(100),
    allowNull: true
  },
  port: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  status: {
    type: DataTypes.ENUM('online', 'offline', 'warning', 'unknown'),
    defaultValue: 'unknown'
  },
  tags: {
    type: DataTypes.JSON,
    allowNull: true
  },
  config: {
    type: DataTypes.JSON,
    allowNull: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  }
}, {
  tableName: 'monitor_targets',
  timestamps: true
});

module.exports = MonitorTarget;
