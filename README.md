# WhatsApp Bot with Twilio, PostgreSQL, and Gemini AI

A complete Express.js backend that integrates with Twilio WhatsApp API, PostgreSQL database, and Google's Gemini AI to create an intelligent WhatsApp bot.

## Features

- ✅ **WhatsApp Integration**: Send and receive WhatsApp messages via Twilio
- ✅ **PostgreSQL Database**: Store user data and conversation history using Sequelize ORM
- ✅ **Gemini AI**: Generate intelligent responses using Google's Gemini AI
- ✅ **User Management**: Automatic user creation and conversation state management
- ✅ **Conversation History**: Track and store complete message history
- ✅ **Stop Command**: Users can send "STOP" to end conversations
- ✅ **Manual Messaging**: API endpoint to send manual messages
- ✅ **Admin Features**: User statistics, active users, conversation management
- ✅ **Logging**: Comprehensive logging with Winston
- ✅ **Error Handling**: Robust error handling and recovery

## Project Structure

```
webhook-consumer/
├── config/
│   └── database.js           # PostgreSQL connection configuration
├── models/
│   ├── User.js              # User model (Sequelize)
│   ├── Message.js           # Message model (Sequelize)
│   └── index.js             # Models export
├── routes/
│   └── whatsapp.js          # WhatsApp webhook and API routes
├── services/
│   ├── twilioService.js     # Twilio WhatsApp integration
│   ├── geminiService.js     # Google Gemini AI integration
│   ├── userService.js       # User management operations
│   ├── messageHandler.js    # Message processing logic
│   └── logger.js            # Winston logging configuration
├── logs/                    # Log files (auto-generated)
├── .env.example            # Environment variables template
├── index.js                # Main Express application
├── package.json            # Dependencies and scripts
└── README.md               # This file
```

## Prerequisites

Before setting up the project, ensure you have:

1. **Node.js** (v16 or higher)
2. **PostgreSQL** database
3. **Twilio Account** with WhatsApp API access
4. **Google AI Studio Account** for Gemini API key

## Installation

1. **Clone and navigate to the project:**
   ```bash
   cd webhook-consumer
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Set up environment variables:**
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` file with your actual values:
   ```env
   NODE_ENV=development
   PORT=3000
   
   # Twilio Configuration
   TWILIO_ACCOUNT_SID=your_twilio_account_sid_here
   TWILIO_AUTH_TOKEN=your_twilio_auth_token_here
   TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
   
   # Database Configuration
   DATABASE_URL=postgresql://username:password@localhost:5432/whatsapp_bot
   
   # Gemini AI Configuration
   GEMINI_API_KEY=your_gemini_api_key_here
   ```

## Database Setup

1. **Create PostgreSQL database:**
   ```sql
   CREATE DATABASE whatsapp_bot;
   ```

2. **The application will automatically create tables on first run** thanks to Sequelize's `sync()` method.

## Twilio WhatsApp Setup

1. **Create a Twilio Account:**
   - Go to [Twilio Console](https://console.twilio.com/)
   - Sign up for a free account

2. **Set up WhatsApp Sandbox:**
   - Navigate to Console → Messaging → Try it out → Send a WhatsApp message
   - Follow instructions to join your sandbox
   - Note your sandbox WhatsApp number (usually +1 415 523 8886)

3. **Configure Webhook:**
   - In Twilio Console, go to Phone Numbers → Manage → WhatsApp sandbox settings
   - Set webhook URL to: `https://your-domain.com/webhook/whatsapp`
   - For local development, use ngrok: `https://your-ngrok-url.ngrok.io/webhook/whatsapp`

## Google Gemini AI Setup

1. **Get API Key:**
   - Go to [Google AI Studio](https://makersuite.google.com/app/apikey)
   - Create a new API key
   - Copy the API key to your `.env` file

## Running the Application

1. **Development mode (with auto-restart):**
   ```bash
   npm run dev
   ```

2. **Production mode:**
   ```bash
   npm start
   ```

3. **The server will start on the configured port (default: 3000)**

## API Endpoints

### Webhook Endpoints

- `POST /webhook/whatsapp` - Twilio WhatsApp webhook (receives incoming messages)

### Manual Messaging

- `POST /webhook/send` - Send manual WhatsApp message
  ```json
  {
    "phoneNumber": "+1234567890",
    "message": "Hello from the bot!"
  }
  ```

### User Management

- `GET /webhook/user/:phoneNumber/stats` - Get user statistics
- `GET /webhook/user/:phoneNumber/messages` - Get conversation history
- `PATCH /webhook/user/:phoneNumber/state` - Update user conversation state
  ```json
  {
    "state": "ACTIVE" // or "STOPPED"
  }
  ```

### Admin Endpoints

- `GET /webhook/users/active` - Get list of active users
- `GET /health` - Health check endpoint

## Usage Examples

### Test the Bot

1. **Join Twilio WhatsApp Sandbox:**
   - Send specified code to your Twilio sandbox number
   - Example: Send "join <sandbox-code>" to +1 415 523 8886

2. **Chat with the bot:**
   - Send any message to start conversation
   - Bot will respond using Gemini AI
   - Send "STOP" to end conversation

### Send Manual Message

```bash
curl -X POST http://localhost:3000/webhook/send \
  -H "Content-Type: application/json" \
  -d '{
    "phoneNumber": "+1234567890",
    "message": "This is a manual message from the bot!"
  }'
```

### Get User Statistics

```bash
curl http://localhost:3000/webhook/user/+1234567890/stats
```

## Features Breakdown

### 🤖 AI-Powered Responses
- Uses Google's Gemini AI for natural conversations
- Maintains conversation context
- Generates personalized welcome messages

### 👥 User Management
- Automatic user creation from WhatsApp profile
- Conversation state tracking (ACTIVE/STOPPED)
- User interaction timestamps

### 💾 Data Storage
- PostgreSQL database with Sequelize ORM
- User profiles and message history
- Conversation analytics

### 🔧 Admin Features
- Manual message sending
- User statistics and analytics
- Active user monitoring
- Conversation state management

### 🛡️ Security & Reliability
- Webhook signature validation (configurable)
- Comprehensive error handling
- Request logging with Winston
- Graceful shutdown handling

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `NODE_ENV` | Environment (development/production) | No |
| `PORT` | Server port | No (default: 3000) |
| `TWILIO_ACCOUNT_SID` | Twilio Account SID | Yes |
| `TWILIO_AUTH_TOKEN` | Twilio Auth Token | Yes |
| `TWILIO_WHATSAPP_NUMBER` | Twilio WhatsApp number | Yes |
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `GEMINI_API_KEY` | Google Gemini API key | Yes |

## Logging

The application uses Winston for comprehensive logging:
- Console logging with colors (development)
- File logging (`logs/combined.log`, `logs/error.log`)
- Different log levels based on environment

## Error Handling

- Graceful error recovery
- User-friendly error messages
- Detailed error logging
- Fallback responses for AI failures

## Production Deployment

1. **Set environment to production:**
   ```env
   NODE_ENV=production
   ```

2. **Use process manager:**
   ```bash
   npm install -g pm2
   pm2 start index.js --name whatsapp-bot
   ```

3. **Set up reverse proxy (nginx example):**
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   ```

4. **Enable webhook signature validation** in `routes/whatsapp.js`

## Troubleshooting

### Common Issues

1. **Database Connection Error:**
   - Verify PostgreSQL is running
   - Check DATABASE_URL format
   - Ensure database exists

2. **Twilio Webhook Not Working:**
   - Verify webhook URL is accessible
   - Check ngrok tunnel for local development
   - Ensure webhook URL uses HTTPS

3. **Gemini AI Errors:**
   - Verify API key is valid
   - Check API quota limits
   - Ensure internet connectivity

4. **Messages Not Sending:**
   - Check Twilio account balance
   - Verify phone number format (+1234567890)
   - Check WhatsApp sandbox status

### Debug Mode

Enable debug logging:
```env
NODE_ENV=development
```

This will show SQL queries and detailed request information.

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes
4. Add tests if applicable
5. Submit pull request

## License

This project is licensed under the ISC License.

## Support

For issues and questions:
1. Check this README first
2. Review logs in `logs/` directory
3. Check Twilio and Google AI documentation
4. Create an issue in the repository

## Changelog

### v1.0.0
- Initial release
- WhatsApp bot functionality
- PostgreSQL integration
- Gemini AI integration
- User management
- Admin endpoints
