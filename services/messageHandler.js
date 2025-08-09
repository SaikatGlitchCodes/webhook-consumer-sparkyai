const TwilioService = require('./twilioService');
const GeminiService = require('./geminiService');
const UserService = require('./userService');
const logger = require('./logger');

class MessageHandler {
  constructor() {
    this.geminiService = new GeminiService();
  }

  /**
   * Process incoming WhatsApp message
   * @param {Object} messageData - Parsed message data from Twilio
   * @returns {Promise<void>}
   */
  async handleIncomingMessage(messageData) {
    try {
      const { from, body, profileName, messageSid } = messageData;
      
      // Extract phone number
      const phoneNumber = TwilioService.extractPhoneNumber(from);
      
      logger.info(`Processing message from ${phoneNumber}: "${body}"`);

      // Find or create user
      const { user, isNewUser } = await UserService.findOrCreateUser(phoneNumber, profileName);

      // Check if user has stopped conversation
      if (user.conversation_state === 'STOPPED' && !GeminiService.isStopMessage(body)) {
        // User previously stopped but is messaging again - reactivate
        await UserService.updateConversationState(user.id, 'ACTIVE');
        logger.info(`Reactivated conversation for user ${user.id}`);
      }

      // Save user message
      await UserService.saveMessage(user.id, body, 'USER', messageSid);

      // Check if user wants to stop
      if (GeminiService.isStopMessage(body)) {
        await this.handleStopMessage(user, from);
        return;
      }

      // Skip AI response if user has stopped conversation
      if (user.conversation_state === 'STOPPED') {
        logger.info(`User ${user.id} has stopped conversation, skipping AI response`);
        return;
      }

      // Handle new user welcome
      if (isNewUser) {
        await this.handleNewUser(user, from);
        return;
      }

      // Generate and send AI response
      await this.handleRegularMessage(user, body, from);

    } catch (error) {
      logger.error('Error handling incoming message:', error);
      
      // Try to send error message to user
      try {
        await TwilioService.sendWhatsAppMessage(
          messageData.from,
          "I'm sorry, I encountered an error processing your message. Please try again later."
        );
      } catch (sendError) {
        logger.error('Failed to send error message to user:', sendError);
      }
    }
  }

  /**
   * Handle new user welcome
   * @param {Object} user - User object
   * @param {string} fromWhatsApp - WhatsApp number (whatsapp:+1234567890)
   * @returns {Promise<void>}
   */
  async handleNewUser(user, fromWhatsApp) {
    try {
      logger.info(`Welcoming new user ${user.id}`);
      
      const welcomeMessage = await this.geminiService.generateWelcomeMessage(user.name);
      
      // Send welcome message
      const twilioMessage = await TwilioService.sendWhatsAppMessage(fromWhatsApp, welcomeMessage);
      
      // Save bot response
      await UserService.saveMessage(user.id, welcomeMessage, 'BOT', twilioMessage.sid);
      
      logger.info(`Welcome message sent to user ${user.id}`);
    } catch (error) {
      logger.error('Error handling new user:', error);
      throw error;
    }
  }

  /**
   * Handle regular message with AI response
   * @param {Object} user - User object
   * @param {string} userMessage - User's message text
   * @param {string} fromWhatsApp - WhatsApp number (whatsapp:+1234567890)
   * @returns {Promise<void>}
   */
  async handleRegularMessage(user, userMessage, fromWhatsApp) {
    try {
      logger.info(`Generating AI response for user ${user.id}`);
      
      // Get conversation history for context
      const conversationHistory = await UserService.getConversationHistory(user.id, 5);
      
      // Generate AI response
      const aiResponse = await this.geminiService.generateResponse(
        userMessage,
        user.name,
        conversationHistory
      );
      
      // Send AI response
      const twilioMessage = await TwilioService.sendWhatsAppMessage(fromWhatsApp, aiResponse);
      
      // Save bot response
      await UserService.saveMessage(user.id, aiResponse, 'BOT', twilioMessage.sid);
      
      // Update user's last interaction
      await UserService.updateLastInteraction(user.id);
      
      logger.info(`AI response sent to user ${user.id}`);
    } catch (error) {
      logger.error('Error handling regular message:', error);
      throw error;
    }
  }

  /**
   * Handle user stop request
   * @param {Object} user - User object
   * @param {string} fromWhatsApp - WhatsApp number (whatsapp:+1234567890)
   * @returns {Promise<void>}
   */
  async handleStopMessage(user, fromWhatsApp) {
    try {
      logger.info(`User ${user.id} requested to stop conversation`);
      
      // Update user state to STOPPED
      await UserService.updateConversationState(user.id, 'STOPPED');
      
      // Send goodbye message
      const goodbyeMessage = GeminiService.generateGoodbyeMessage(user.name);
      const twilioMessage = await TwilioService.sendWhatsAppMessage(fromWhatsApp, goodbyeMessage);
      
      // Save goodbye message
      await UserService.saveMessage(user.id, goodbyeMessage, 'BOT', twilioMessage.sid);
      
      logger.info(`Conversation stopped for user ${user.id}`);
    } catch (error) {
      logger.error('Error handling stop message:', error);
      throw error;
    }
  }

  /**
   * Send manual message to user
   * @param {string} phoneNumber - Phone number (without whatsapp: prefix)
   * @param {string} message - Message to send
   * @returns {Promise<Object>} Result object with success status
   */
  async sendManualMessage(phoneNumber, message) {
    try {
      logger.info(`Sending manual message to ${phoneNumber}: "${message.substring(0, 100)}..."`);
      
      // Find user
      const user = await UserService.getUserByPhone(phoneNumber);
      
      if (!user) {
        throw new Error(`User with phone number ${phoneNumber} not found`);
      }
      
      // Send message via Twilio
      const twilioMessage = await TwilioService.sendMessageByPhoneNumber(phoneNumber, message);
      
      // Save message to database
      await UserService.saveMessage(user.id, message, 'BOT', twilioMessage.sid);
      
      // Update user's last interaction
      await UserService.updateLastInteraction(user.id);
      
      logger.info(`Manual message sent successfully to ${phoneNumber}`);
      
      return {
        success: true,
        messageSid: twilioMessage.sid,
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone
        }
      };
    } catch (error) {
      logger.error('Error sending manual message:', error);
      throw error;
    }
  }
}

module.exports = MessageHandler;
