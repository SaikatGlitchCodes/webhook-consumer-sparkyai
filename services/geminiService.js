const { GoogleGenerativeAI } = require('@google/generative-ai');
const logger = require('./logger');

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error('Missing GEMINI_API_KEY environment variable');
}

const genAI = new GoogleGenerativeAI(apiKey);

class GeminiService {
  constructor() {
    // Initialize the model
    this.model = genAI.getGenerativeModel({ 
      model: "gemini-1.5-flash",
      generationConfig: {
        temperature: 0.7,
        topK: 40,
        topP: 0.95,
        maxOutputTokens: 1024,
      }
    });
  }

  /**
   * Generate a response from Gemini AI based on user message
   * @param {string} userMessage - The user's message
   * @param {string} userName - Optional user name for personalization
   * @param {Array} conversationHistory - Optional conversation history for context
   * @returns {Promise<string>} AI-generated response
   */
  async generateResponse(userMessage, userName = null, conversationHistory = []) {
    try {
      logger.info(`Generating AI response for message: "${userMessage.substring(0, 100)}..."`);

      // Build context from conversation history
      let contextPrompt = this.buildContextPrompt(userName, conversationHistory);
      
      // Add system instructions
      const systemPrompt = `You are a helpful WhatsApp AI assistant. You respond in a friendly, conversational manner. 
      Keep responses concise and engaging, suitable for WhatsApp messaging. 
      If the user asks about stopping the conversation, let them know they can send "STOP" to end the chat.
      
      ${contextPrompt}
      
      User message: ${userMessage}`;

      const result = await this.model.generateContent(systemPrompt);
      const response = result.response;
      const text = response.text();

      logger.info(`AI response generated successfully: "${text.substring(0, 100)}..."`);
      return text;

    } catch (error) {
      logger.error('Error generating AI response:', error);
      
      // Return a fallback response
      return "I'm sorry, I'm having trouble processing your message right now. Please try again later.";
    }
  }

  /**
   * Build context prompt from conversation history
   * @param {string} userName - User's name
   * @param {Array} conversationHistory - Recent conversation messages
   * @returns {string} Context prompt
   */
  buildContextPrompt(userName, conversationHistory) {
    let context = '';
    
    if (userName) {
      context += `User's name: ${userName}\n`;
    }

    if (conversationHistory && conversationHistory.length > 0) {
      context += 'Recent conversation:\n';
      conversationHistory.slice(-5).forEach((msg) => {
        const sender = msg.sender === 'USER' ? 'User' : 'Assistant';
        context += `${sender}: ${msg.message_text}\n`;
      });
    }

    return context;
  }

  /**
   * Generate a response specifically for greeting new users
   * @param {string} userName - User's name from WhatsApp profile
   * @returns {Promise<string>} Welcome message
   */
  async generateWelcomeMessage(userName = null) {
    try {
      const prompt = `Generate a friendly welcome message for a new WhatsApp user${userName ? ` named ${userName}` : ''}. 
      Keep it brief and welcoming. Mention that they can chat with you and send "STOP" if they want to end the conversation.`;

      const result = await this.model.generateContent(prompt);
      const response = result.response;
      return response.text();

    } catch (error) {
      logger.error('Error generating welcome message:', error);
      return `Hello${userName ? ` ${userName}` : ''}! 👋 Welcome to our WhatsApp bot! I'm here to help you with any questions you might have. Feel free to chat with me, and if you want to stop the conversation at any time, just send "STOP".`;
    }
  }

  /**
   * Check if user message indicates they want to stop the conversation
   * @param {string} message - User's message
   * @returns {boolean} True if user wants to stop
   */
  static isStopMessage(message) {
    const stopWords = ['stop', 'quit', 'exit', 'end', 'bye', 'goodbye'];
    const cleanMessage = message.toLowerCase().trim();
    return stopWords.includes(cleanMessage);
  }

  /**
   * Generate a goodbye message when user stops conversation
   * @param {string} userName - User's name
   * @returns {string} Goodbye message
   */
  static generateGoodbyeMessage(userName = null) {
    return `Goodbye${userName ? ` ${userName}` : ''}! 👋 Thanks for chatting with me. Feel free to message me again anytime you need help. Have a great day!`;
  }
}

module.exports = GeminiService;
