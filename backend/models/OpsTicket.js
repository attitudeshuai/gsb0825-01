const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const OpsTicket = sequelize.define('OpsTicket', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  ticketNo: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  type: {
    type: DataTypes.ENUM('fault', 'change', 'inspection', 'other'),
    defaultValue: 'fault'
  },
  priority: {
    type: DataTypes.ENUM('low', 'medium', 'high', 'urgent'),
    defaultValue: 'medium'
  },
  status: {
    type: DataTypes.ENUM('pending', 'processing', 'resolved', 'closed', 'cancelled'),
    defaultValue: 'pending'
  },
  targetId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  alertEventId: {
    type: DataTypes.BIGINT,
    allowNull: true
  },
  createdBy: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  assignedTo: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  slaDeadline: {
    type: DataTypes.DATE,
    allowNull: true
  },
  resolvedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  resolution: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  closedAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  closedBy: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  tags: {
    type: DataTypes.JSON,
    allowNull: true
  }
}, {
  tableName: 'ops_tickets',
  timestamps: true,
  indexes: [
    {
      name: 'idx_status_priority',
      fields: ['status', 'priority']
    },
    {
      name: 'idx_assigned_to',
      fields: ['assignedTo']
    }
  ]
});

OpsTicket.prototype.calculateSLA = function() {
  const slaMap = {
    urgent: 1,
    high: 4,
    medium: 24,
    low: 72
  };
  const hours = slaMap[this.priority] || 24;
  this.slaDeadline = new Date(this.createdAt.getTime() + hours * 60 * 60 * 1000);
  return this.slaDeadline;
};

module.exports = OpsTicket;
