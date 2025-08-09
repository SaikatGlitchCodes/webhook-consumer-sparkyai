const twilio = require('twilio');
const logger = require('./logger');

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER;

if (!accountSid || !authToken || !whatsappNumber) {
  throw new Error('Missing required Twilio configuration. Please check your environment variables.');
}

const client = twilio(accountSid, authToken);

class TwilioService {
  /**
   * Send a WhatsApp message to a user
   * @param {string} to - Phone number in WhatsApp format (e.g., whatsapp:+1234567890)
   * @param {string} message - Message text to send
   * @returns {Promise<Object>} Twilio message object
   */
  static async sendWhatsAppMessage(to, message) {
    try {
      // Ensure phone number is in WhatsApp format
      const formattedTo = to.startsWith('whatsapp:') ? to : `whatsapp:${to}`;
      
      logger.info(`Sending WhatsApp message to ${formattedTo}: ${message.substring(0, 100)}...`);
      
      const twilioMessage = await client.messages.create({
        body: message,
        from: whatsappNumber,
        to: formattedTo
      });
      
      logger.info(`WhatsApp message sent successfully. SID: ${twilioMessage.sid}`);
      return twilioMessage;
      
    } catch (error) {
      logger.error('Failed to send WhatsApp message:', error);
      throw new Error(`Failed to send message: ${error.message}`);
    }
  }

  /**
   * Send a WhatsApp message by phone number (without whatsapp: prefix)
   * @param {string} phoneNumber - Phone number (e.g., +1234567890)
   * @param {string} message - Message text to send
   * @returns {Promise<Object>} Twilio message object
   */
  static async sendMessageByPhoneNumber(phoneNumber, message) {
    const whatsappTo = `whatsapp:${phoneNumber}`;
    return await this.sendWhatsAppMessage(whatsappTo, message);
  }

  /**
   * Verify webhook signature from Twilio (for security)
   * @param {string} url - The full URL that Twilio is POSTing to
   * @param {Object} params - POST parameters from Twilio
   * @param {string} signature - X-Twilio-Signature header value
   * @returns {boolean} True if signature is valid
   */
  static validateWebhookSignature(url, params, signature) {
    try {
      return twilio.validateRequest(authToken, signature, url, params);
    } catch (error) {
      logger.error('Webhook signature validation error:', error);
      return false;
    }
  }

  /**
   * Parse incoming WhatsApp message from Twilio webhook
   * @param {Object} body - Request body from Twilio webhook
   * @returns {Object} Parsed message data
   */
  static parseIncomingMessage(body) {
    return {
      messageSid: body.MessageSid || body.SmsMessageSid,
      from: body.From,
      to: body.To,
      body: body.Body,
      numMedia: parseInt(body.NumMedia || '0'),
      profileName: body.ProfileName,
      waId: body.WaId,
      timestamp: new Date()
    };
  }

  /**
   * Extract phone number from WhatsApp format
   * @param {string} whatsappNumber - WhatsApp number (e.g., whatsapp:+1234567890)
   * @returns {string} Phone number without whatsapp: prefix
   */
  static extractPhoneNumber(whatsappNumber) {
    return whatsappNumber.replace('whatsapp:', '');
  }

  /**
   * Check if message is from WhatsApp
   * @param {string} from - From field from Twilio webhook
   * @returns {boolean} True if message is from WhatsApp
   */
  static isWhatsAppMessage(from) {
    return from && from.startsWith('whatsapp:');
  }
}

module.exports = TwilioService;
