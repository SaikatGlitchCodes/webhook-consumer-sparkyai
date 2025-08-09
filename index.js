const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const bodyParser = require('body-parser');
require('dotenv').config();

const whatsappRoutes = require('./routes/whatsapp');
const logger = require('./services/logger');

// Conditionally import database
const USE_DATABASE = process.env.USE_DATABASE === 'true';
let sequelize;

if (USE_DATABASE) {
  sequelize = require('./config/database').sequelize;
  logger.info('Application: Database mode enabled');
} else {
  logger.info('Application: In-memory storage mode enabled');
}

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());
app.use(cors());

// Logging middleware
app.use(morgan('combined', { stream: { write: message => logger.info(message.trim()) } }));

// Body parsing middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/webhook', whatsappRoutes);

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    message: 'WhatsApp Bot Server is running',
    storageMode: USE_DATABASE ? 'PostgreSQL Database' : 'In-Memory',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not found',
    message: `Route ${req.method} ${req.path} not found`
  });
});

// Database connection and server startup
async function startServer() {
  try {
    if (USE_DATABASE) {
      // Test database connection
      await sequelize.authenticate();
      logger.info('Database connection established successfully');
      
      // Sync database models (create tables if they don't exist)
      await sequelize.sync({ alter: true });
      logger.info('Database synchronized');
    } else {
      logger.info('Skipping database initialization - using in-memory storage');
    }
    
    // Start server
    app.listen(PORT, () => {
      logger.info(`🚀 WhatsApp Bot Server running on port ${PORT}`);
      logger.info(`📱 Webhook endpoint: http://localhost:${PORT}/webhook/whatsapp`);
      logger.info(`🏥 Health check: http://localhost:${PORT}/health`);
      logger.info(`💾 Storage mode: ${USE_DATABASE ? 'PostgreSQL Database' : 'In-Memory'}`);
    });
  } catch (error) {
    logger.error('Unable to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Received SIGINT, shutting down gracefully');
  if (USE_DATABASE && sequelize) {
    await sequelize.close();
  }
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down gracefully');
  if (USE_DATABASE && sequelize) {
    await sequelize.close();
  }
  process.exit(0);
});

// Start the server
startServer();

module.exports = app;
