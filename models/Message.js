const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const User = require('./User');

const Message = sequelize.define('Message', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: User,
      key: 'id'
    }
  },
  message_text: {
    type: DataTypes.TEXT,
    allowNull: false
  },
  sender: {
    type: DataTypes.ENUM('USER', 'BOT'),
    allowNull: false
  },
  timestamp: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW
  },
  message_id: {
    type: DataTypes.STRING,
    allowNull: true,
    comment: 'Twilio message SID'
  },
  status: {
    type: DataTypes.ENUM('SENT', 'DELIVERED', 'READ', 'FAILED'),
    defaultValue: 'SENT'
  }
}, {
  tableName: 'messages',
  indexes: [
    {
      fields: ['user_id']
    },
    {
      fields: ['sender']
    },
    {
      fields: ['timestamp']
    },
    {
      fields: ['message_id']
    }
  ]
});

// Define associations
User.hasMany(Message, { foreignKey: 'user_id', as: 'messages' });
Message.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = Message;
