const express = require('express');
const TwilioService = require('../services/twilioService');
const MessageHandler = require('../services/messageHandler');
const UserService = require('../services/userService');
const logger = require('../services/logger');

// Import memory storage for stats (if not using database)
const USE_DATABASE = process.env.USE_DATABASE === 'true';
let memoryStorage;
if (!USE_DATABASE) {
  memoryStorage = require('../services/memoryStorage');
}

const router = express.Router();
const messageHandler = new MessageHandler();

/**
 * Twilio WhatsApp Webhook - Receives incoming messages
 */
router.post('/whatsapp', async (req, res) => {
  try {
    logger.info('Received WhatsApp webhook:', req.body);

    // Validate webhook signature (uncomment for production)
    // const signature = req.headers['x-twilio-signature'];
    // const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;
    // if (!TwilioService.validateWebhookSignature(url, req.body, signature)) {
    //   logger.warn('Invalid webhook signature');
    //   return res.status(403).send('Forbidden');
    // }

    // Check if it's a WhatsApp message
    if (!TwilioService.isWhatsAppMessage(req.body.From)) {
      logger.warn('Received non-WhatsApp message, ignoring');
      return res.status(200).send('OK');
    }

    // Parse incoming message
    const messageData = TwilioService.parseIncomingMessage(req.body);
    
    // Handle the message asynchronously
    messageHandler.handleIncomingMessage(messageData).catch(error => {
      logger.error('Async message handling error:', error);
    });

    // Respond to Twilio immediately
    res.status(200).send('OK');

  } catch (error) {
    logger.error('WhatsApp webhook error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * Send manual WhatsApp message
 */
router.post('/send', async (req, res) => {
  try {
    const { phoneNumber, message } = req.body;

    // Validate input
    if (!phoneNumber || !message) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'phoneNumber and message are required'
      });
    }

    // Validate phone number format
    if (!phoneNumber.startsWith('+')) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Phone number must include country code (e.g., +1234567890)'
      });
    }

    logger.info(`Manual message request: ${phoneNumber} -> "${message.substring(0, 100)}..."`);

    // Send message
    const result = await messageHandler.sendManualMessage(phoneNumber, message);

    res.status(200).json({
      success: true,
      message: 'Message sent successfully',
      data: result
    });

  } catch (error) {
    logger.error('Send message error:', error);
    
    const statusCode = error.message.includes('not found') ? 404 : 500;
    res.status(statusCode).json({
      error: 'Failed to send message',
      message: error.message
    });
  }
});

/**
 * Get user statistics
 */
router.get('/user/:phoneNumber/stats', async (req, res) => {
  try {
    const { phoneNumber } = req.params;

    if (!phoneNumber) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Phone number is required'
      });
    }

    // Find user
    const user = await UserService.getUserByPhone(phoneNumber);
    if (!user) {
      return res.status(404).json({
        error: 'Not found',
        message: 'User not found'
      });
    }

    // Get user stats
    const stats = await UserService.getUserStats(user.id);

    res.status(200).json({
      success: true,
      data: stats
    });

  } catch (error) {
    logger.error('Get user stats error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * Get active users (admin endpoint)
 */
router.get('/users/active', async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const activeUsers = await UserService.getActiveUsers(limit);

    res.status(200).json({
      success: true,
      data: {
        users: activeUsers,
        count: activeUsers.length
      }
    });

  } catch (error) {
    logger.error('Get active users error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * Update user conversation state (admin endpoint)
 */
router.patch('/user/:phoneNumber/state', async (req, res) => {
  try {
    const { phoneNumber } = req.params;
    const { state } = req.body;

    if (!phoneNumber || !state) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Phone number and state are required'
      });
    }

    if (!['ACTIVE', 'STOPPED'].includes(state)) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'State must be ACTIVE or STOPPED'
      });
    }

    // Find user
    const user = await UserService.getUserByPhone(phoneNumber);
    if (!user) {
      return res.status(404).json({
        error: 'Not found',
        message: 'User not found'
      });
    }

    // Update state
    await UserService.updateConversationState(user.id, state);

    res.status(200).json({
      success: true,
      message: `User conversation state updated to ${state}`,
      data: {
        userId: user.id,
        phoneNumber: user.phone,
        newState: state
      }
    });

  } catch (error) {
    logger.error('Update user state error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * Get conversation history for a user
 */
router.get('/user/:phoneNumber/messages', async (req, res) => {
  try {
    const { phoneNumber } = req.params;
    const limit = parseInt(req.query.limit) || 20;

    if (!phoneNumber) {
      return res.status(400).json({
        error: 'Bad request',
        message: 'Phone number is required'
      });
    }

    // Find user
    const user = await UserService.getUserByPhone(phoneNumber);
    if (!user) {
      return res.status(404).json({
        error: 'Not found',
        message: 'User not found'
      });
    }

    // Get conversation history
    const messages = await UserService.getConversationHistory(user.id, limit);

    res.status(200).json({
      success: true,
      data: {
        user: {
          id: user.id,
          name: user.name,
          phone: user.phone,
          conversationState: user.conversation_state
        },
        messages,
        messageCount: messages.length
      }
    });

  } catch (error) {
    logger.error('Get messages error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

/**
 * Get storage statistics (useful for in-memory mode)
 */
router.get('/storage/stats', async (req, res) => {
  try {
    if (USE_DATABASE) {
      return res.status(400).json({
        error: 'Not available',
        message: 'Storage stats only available in memory mode'
      });
    }

    const stats = memoryStorage.getStats();
    res.status(200).json({
      success: true,
      data: {
        storageMode: 'in-memory',
        ...stats
      }
    });

  } catch (error) {
    logger.error('Get storage stats error:', error);
    res.status(500).json({
      error: 'Internal server error',
      message: error.message
    });
  }
});

module.exports = router;
