const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Notification = sequelize.define('Notification', {
  id: {
    type: DataTypes.BIGINT,
    primaryKey: true,
    autoIncrement: true
  },
  type: {
    type: DataTypes.ENUM('system', 'alert', 'ticket', 'message'),
    defaultValue: 'system'
  },
  title: {
    type: DataTypes.STRING(200),
    allowNull: false
  },
  content: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  recipientId: {
    type: DataTypes.INTEGER,
    allowNull: true
  },
  relatedId: {
    type: DataTypes.BIGINT,
    allowNull: true
  },
  relatedType: {
    type: DataTypes.STRING(50),
    allowNull: true
  },
  channel: {
    type: DataTypes.ENUM('in_app', 'email', 'sms', 'webhook'),
    defaultValue: 'in_app'
  },
  status: {
    type: DataTypes.ENUM('pending', 'sent', 'failed', 'read'),
    defaultValue: 'pending'
  },
  sentAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  readAt: {
    type: DataTypes.DATE,
    allowNull: true
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true
  }
}, {
  tableName: 'notifications',
  timestamps: true,
  indexes: [
    {
      name: 'idx_recipient_status',
      fields: ['recipientId', 'status']
    }
  ]
});

module.exports = Notification;
