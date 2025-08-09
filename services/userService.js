const logger = require('./logger');
const { Op } = require('sequelize');

// Conditionally import based on USE_DATABASE environment variable
const USE_DATABASE = process.env.USE_DATABASE === 'true';

let User, Message, memoryStorage;

if (USE_DATABASE) {
  const models = require('../models');
  User = models.User;
  Message = models.Message;
  logger.info('UserService: Using PostgreSQL database');
} else {
  memoryStorage = require('./memoryStorage');
  logger.info('UserService: Using in-memory storage');
}

class UserService {
  /**
   * Find or create a user based on phone number
   * @param {string} phone - Phone number
   * @param {string} name - Optional name from WhatsApp profile
   * @returns {Promise<Object>} User object and isNewUser flag
   */
  static async findOrCreateUser(phone, name = null) {
    if (!USE_DATABASE) {
      return await memoryStorage.findOrCreateUser(phone, name);
    }

    try {
      const [user, created] = await User.findOrCreate({
        where: { phone },
        defaults: {
          phone,
          name,
          conversation_state: 'ACTIVE',
          last_interaction: new Date()
        }
      });

      // Update name and last interaction if user exists
      if (!created && (name !== user.name || user.name === null)) {
        await user.update({ 
          name: name || user.name,
          last_interaction: new Date()
        });
      }

      logger.info(`${created ? 'Created new user' : 'Found existing user'}: ${phone}${name ? ` (${name})` : ''}`);
      
      return { user, isNewUser: created };
    } catch (error) {
      logger.error('Error finding or creating user:', error);
      throw error;
    }
  }

  /**
   * Get user by phone number
   * @param {string} phone - Phone number
   * @returns {Promise<Object|null>} User object or null
   */
  static async getUserByPhone(phone) {
    if (!USE_DATABASE) {
      return await memoryStorage.getUserByPhone(phone);
    }

    try {
      const user = await User.findOne({ where: { phone } });
      return user;
    } catch (error) {
      logger.error('Error getting user by phone:', error);
      throw error;
    }
  }

  /**
   * Update user's conversation state
   * @param {number} userId - User ID
   * @param {string} state - New conversation state ('ACTIVE' or 'STOPPED')
   * @returns {Promise<Object>} Updated user object
   */
  static async updateConversationState(userId, state) {
    if (!USE_DATABASE) {
      return await memoryStorage.updateConversationState(userId, state);
    }

    try {
      const user = await User.findByPk(userId);
      if (!user) {
        throw new Error(`User with ID ${userId} not found`);
      }

      await user.update({ 
        conversation_state: state,
        last_interaction: new Date()
      });

      logger.info(`Updated user ${userId} conversation state to ${state}`);
      return user;
    } catch (error) {
      logger.error('Error updating conversation state:', error);
      throw error;
    }
  }

  /**
   * Update user's last interaction timestamp
   * @param {number} userId - User ID
   * @returns {Promise<void>}
   */
  static async updateLastInteraction(userId) {
    if (!USE_DATABASE) {
      return await memoryStorage.updateLastInteraction(userId);
    }

    try {
      await User.update(
        { last_interaction: new Date() },
        { where: { id: userId } }
      );
    } catch (error) {
      logger.error('Error updating last interaction:', error);
      throw error;
    }
  }

  /**
   * Get conversation history for a user
   * @param {number} userId - User ID
   * @param {number} limit - Number of recent messages to retrieve
   * @returns {Promise<Array>} Array of message objects
   */
  static async getConversationHistory(userId, limit = 10) {
    if (!USE_DATABASE) {
      return await memoryStorage.getConversationHistory(userId, limit);
    }

    try {
      const messages = await Message.findAll({
        where: { user_id: userId },
        order: [['timestamp', 'DESC']],
        limit,
        raw: true
      });

      // Return in chronological order (oldest first)
      return messages.reverse();
    } catch (error) {
      logger.error('Error getting conversation history:', error);
      throw error;
    }
  }

  /**
   * Save a message to the database
   * @param {number} userId - User ID
   * @param {string} messageText - Message content
   * @param {string} sender - 'USER' or 'BOT'
   * @param {string} messageId - Optional Twilio message SID
   * @returns {Promise<Object>} Created message object
   */
  static async saveMessage(userId, messageText, sender, messageId = null) {
    if (!USE_DATABASE) {
      return await memoryStorage.saveMessage(userId, messageText, sender, messageId);
    }

    try {
      const message = await Message.create({
        user_id: userId,
        message_text: messageText,
        sender,
        message_id: messageId,
        timestamp: new Date()
      });

      logger.debug(`Saved ${sender} message for user ${userId}: "${messageText.substring(0, 50)}..."`);
      return message;
    } catch (error) {
      logger.error('Error saving message:', error);
      throw error;
    }
  }

  /**
   * Get user statistics
   * @param {number} userId - User ID
   * @returns {Promise<Object>} User statistics
   */
  static async getUserStats(userId) {
    if (!USE_DATABASE) {
      return await memoryStorage.getUserStats(userId);
    }

    try {
      const user = await User.findByPk(userId);
      if (!user) {
        throw new Error(`User with ID ${userId} not found`);
      }

      const messageCount = await Message.count({
        where: { user_id: userId }
      });

      const userMessages = await Message.count({
        where: { 
          user_id: userId,
          sender: 'USER'
        }
      });

      const botMessages = await Message.count({
        where: { 
          user_id: userId,
          sender: 'BOT'
        }
      });

      const lastMessage = await Message.findOne({
        where: { user_id: userId },
        order: [['timestamp', 'DESC']]
      });

      return {
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          conversationState: user.conversation_state,
          lastInteraction: user.last_interaction
        },
        messageStats: {
          totalMessages: messageCount,
          userMessages,
          botMessages,
          lastMessageTime: lastMessage ? lastMessage.timestamp : null
        }
      };
    } catch (error) {
      logger.error('Error getting user stats:', error);
      throw error;
    }
  }

  /**
   * Get all active users (for admin purposes)
   * @param {number} limit - Limit number of results
   * @returns {Promise<Array>} Array of active users
   */
  static async getActiveUsers(limit = 50) {
    if (!USE_DATABASE) {
      return await memoryStorage.getActiveUsers(limit);
    }

    try {
      const users = await User.findAll({
        where: {
          conversation_state: 'ACTIVE',
          last_interaction: {
            [Op.gte]: new Date(Date.now() - 24 * 60 * 60 * 1000) // Last 24 hours
          }
        },
        order: [['last_interaction', 'DESC']],
        limit,
        raw: true
      });

      return users;
    } catch (error) {
      logger.error('Error getting active users:', error);
      throw error;
    }
  }
}

module.exports = UserService;
