const logger = require('./logger');

/**
 * In-memory storage for users and messages
 * This replaces database functionality for development/testing
 */
class MemoryStorage {
  constructor() {
    this.users = new Map(); // phoneNumber -> user object
    this.messages = new Map(); // userId -> array of messages
    this.userIdCounter = 1;
    this.messageIdCounter = 1;
  }

  /**
   * Find or create a user based on phone number
   * @param {string} phone - Phone number
   * @param {string} name - Optional name from WhatsApp profile
   * @returns {Promise<Object>} User object and isNewUser flag
   */
  async findOrCreateUser(phone, name = null) {
    try {
      let user = this.users.get(phone);
      let isNewUser = false;

      if (!user) {
        // Create new user
        user = {
          id: this.userIdCounter++,
          phone,
          name,
          is_active: true,
          conversation_state: 'ACTIVE',
          last_interaction: new Date(),
          created_at: new Date(),
          updated_at: new Date()
        };
        
        this.users.set(phone, user);
        this.messages.set(user.id, []);
        isNewUser = true;
        
        logger.info(`Created new user in memory: ${phone}${name ? ` (${name})` : ''}`);
      } else {
        // Update existing user
        if (name && name !== user.name) {
          user.name = name;
        }
        user.last_interaction = new Date();
        user.updated_at = new Date();
        
        logger.info(`Found existing user in memory: ${phone}${name ? ` (${name})` : ''}`);
      }

      return { user, isNewUser };
    } catch (error) {
      logger.error('Error finding or creating user in memory:', error);
      throw error;
    }
  }

  /**
   * Get user by phone number
   * @param {string} phone - Phone number
   * @returns {Promise<Object|null>} User object or null
   */
  async getUserByPhone(phone) {
    try {
      const user = this.users.get(phone);
      return user || null;
    } catch (error) {
      logger.error('Error getting user by phone from memory:', error);
      throw error;
    }
  }

  /**
   * Update user's conversation state
   * @param {number} userId - User ID
   * @param {string} state - New conversation state ('ACTIVE' or 'STOPPED')
   * @returns {Promise<Object>} Updated user object
   */
  async updateConversationState(userId, state) {
    try {
      const user = this.findUserById(userId);
      if (!user) {
        throw new Error(`User with ID ${userId} not found`);
      }

      user.conversation_state = state;
      user.last_interaction = new Date();
      user.updated_at = new Date();

      logger.info(`Updated user ${userId} conversation state to ${state} in memory`);
      return user;
    } catch (error) {
      logger.error('Error updating conversation state in memory:', error);
      throw error;
    }
  }

  /**
   * Update user's last interaction timestamp
   * @param {number} userId - User ID
   * @returns {Promise<void>}
   */
  async updateLastInteraction(userId) {
    try {
      const user = this.findUserById(userId);
      if (user) {
        user.last_interaction = new Date();
        user.updated_at = new Date();
      }
    } catch (error) {
      logger.error('Error updating last interaction in memory:', error);
      throw error;
    }
  }

  /**
   * Get conversation history for a user
   * @param {number} userId - User ID
   * @param {number} limit - Number of recent messages to retrieve
   * @returns {Promise<Array>} Array of message objects
   */
  async getConversationHistory(userId, limit = 10) {
    try {
      const messages = this.messages.get(userId) || [];
      // Return recent messages in chronological order
      return messages.slice(-limit);
    } catch (error) {
      logger.error('Error getting conversation history from memory:', error);
      throw error;
    }
  }

  /**
   * Save a message to memory
   * @param {number} userId - User ID
   * @param {string} messageText - Message content
   * @param {string} sender - 'USER' or 'BOT'
   * @param {string} messageId - Optional Twilio message SID
   * @returns {Promise<Object>} Created message object
   */
  async saveMessage(userId, messageText, sender, messageId = null) {
    try {
      const message = {
        id: this.messageIdCounter++,
        user_id: userId,
        message_text: messageText,
        sender,
        message_id: messageId,
        status: 'SENT',
        timestamp: new Date(),
        created_at: new Date(),
        updated_at: new Date()
      };

      // Get or create messages array for user
      if (!this.messages.has(userId)) {
        this.messages.set(userId, []);
      }
      
      this.messages.get(userId).push(message);

      logger.debug(`Saved ${sender} message for user ${userId} in memory: "${messageText.substring(0, 50)}..."`);
      return message;
    } catch (error) {
      logger.error('Error saving message to memory:', error);
      throw error;
    }
  }

  /**
   * Get user statistics
   * @param {number} userId - User ID
   * @returns {Promise<Object>} User statistics
   */
  async getUserStats(userId) {
    try {
      const user = this.findUserById(userId);
      if (!user) {
        throw new Error(`User with ID ${userId} not found`);
      }

      const messages = this.messages.get(userId) || [];
      const userMessages = messages.filter(msg => msg.sender === 'USER').length;
      const botMessages = messages.filter(msg => msg.sender === 'BOT').length;
      const lastMessage = messages[messages.length - 1];

      return {
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          conversationState: user.conversation_state,
          lastInteraction: user.last_interaction
        },
        messageStats: {
          totalMessages: messages.length,
          userMessages,
          botMessages,
          lastMessageTime: lastMessage ? lastMessage.timestamp : null
        }
      };
    } catch (error) {
      logger.error('Error getting user stats from memory:', error);
      throw error;
    }
  }

  /**
   * Get all active users
   * @param {number} limit - Limit number of results
   * @returns {Promise<Array>} Array of active users
   */
  async getActiveUsers(limit = 50) {
    try {
      const activeUsers = Array.from(this.users.values())
        .filter(user => {
          const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
          return user.conversation_state === 'ACTIVE' && user.last_interaction >= dayAgo;
        })
        .sort((a, b) => b.last_interaction - a.last_interaction)
        .slice(0, limit);

      return activeUsers;
    } catch (error) {
      logger.error('Error getting active users from memory:', error);
      throw error;
    }
  }

  /**
   * Helper method to find user by ID
   * @param {number} userId - User ID
   * @returns {Object|null} User object or null
   */
  findUserById(userId) {
    for (const user of this.users.values()) {
      if (user.id === userId) {
        return user;
      }
    }
    return null;
  }

  /**
   * Get storage statistics (for debugging)
   * @returns {Object} Storage statistics
   */
  getStats() {
    return {
      totalUsers: this.users.size,
      totalMessages: Array.from(this.messages.values()).reduce((sum, messages) => sum + messages.length, 0),
      activeUsers: Array.from(this.users.values()).filter(user => user.conversation_state === 'ACTIVE').length
    };
  }
}

// Create singleton instance
const memoryStorage = new MemoryStorage();

module.exports = memoryStorage;
