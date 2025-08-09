<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

# WhatsApp Bot Project Instructions

This is an Express.js backend project that integrates:
- Twilio WhatsApp API for messaging
- PostgreSQL with Sequelize ORM for data persistence
- Google Gemini AI for intelligent responses

## Code Style Guidelines

- Use async/await for asynchronous operations
- Implement proper error handling with try-catch blocks
- Use Winston logger for all logging operations
- Follow RESTful API design principles
- Use descriptive variable and function names
- Add JSDoc comments for all service methods
- Use environment variables for all configuration

## Architecture Patterns

- **Services Pattern**: Business logic in separate service classes
- **MVC Pattern**: Routes handle requests, services contain business logic, models define data
- **Error Handling**: Centralized error handling with proper logging
- **Database**: Use Sequelize ORM with proper model definitions and associations

## Key Components

- **TwilioService**: Handles all WhatsApp messaging operations
- **GeminiService**: Manages AI response generation
- **UserService**: Handles user management and database operations
- **MessageHandler**: Orchestrates message processing workflow
- **Logger**: Winston-based logging with file and console output

## Best Practices

- Always log important operations and errors
- Validate input parameters before processing
- Use transactions for database operations when needed
- Handle edge cases (user not found, API failures, etc.)
- Return consistent API response formats
- Use proper HTTP status codes
- Sanitize user input to prevent injection attacks
