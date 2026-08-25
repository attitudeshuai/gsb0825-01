const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Metric = sequelize.define('Metric', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  targetId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'monitor_targets',
      key: 'id'
    }
  },
  metricName: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  metricValue: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  unit: {
    type: DataTypes.STRING(20),
    allowNull: true
  },
  timestamp: {
    type: DataTypes.DATE,
    allowNull: false,
    defaultValue: DataTypes.NOW
  },
  source: {
    type: DataTypes.STRING(50),
    allowNull: true
  }
}, {
  tableName: 'metrics',
  timestamps: false,
  indexes: [
    {
      name: 'idx_target_metric',
      fields: ['targetId', 'metricName', 'timestamp']
    }
  ]
});

module.exports = Metric;
