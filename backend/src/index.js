const app = require('./app');
const config = require('./config');
const logger = require('./utils/logger');
const queueService = require('./services/queueService');
const openPhishLoader = require('./services/openPhishLoader');
const threatIntelService = require('./services/threatIntelService');
const path = require('path');
const { JWT_ISSUER, JWT_AUDIENCE } = require('./middlewares/auth');

const http = require('http');
const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

async function startServer() {
  try {
    // Connect to MongoDB and seed dashboard alerts natively
    const db = require('./services/db');
    await db.connectDB();

    const postgres = require('./db');
    if (process.env.INIT_DB !== 'false') {
      try {
        await postgres.initSchema();
      } catch (error) {
        logger.warn('Postgres schema initialization skipped; API will use graceful fallbacks where possible.', error.message);
      }
    }

    // Optionally load openphish feed if it exists
    await openPhishLoader.loadFromCsv(path.join(__dirname, '../data/openphish.csv'));
    
    // Initialize queue (connect to Redis if enabled)
    await queueService.init();
    logger.info(`Queue service initialized. Using Redis: ${config.useRedis}`);

    // Create standard HTTP server wrapping Express
    const server = http.createServer(app);

    // Attach Socket.IO to server
    const io = new Server(server, {
      cors: {
        origin: config.corsOrigin,
        methods: ["GET", "POST"]
      }
    });

    // Socket.IO authentication middleware
    io.use((socket, next) => {
      const token = socket.handshake.auth?.token;
      if (!token) {
        logger.warn(`Socket connection rejected: No token provided (socket: ${socket.id})`);
        return next(new Error('Authentication required'));
      }

      try {
        const decoded = jwt.verify(token, config.jwtSecret, {
          issuer: JWT_ISSUER,
          audience: JWT_AUDIENCE,
          clockTolerance: 30,
        });

        if (!decoded.userId || !decoded.email || !decoded.role) {
          logger.warn(`Socket connection rejected: Token missing required claims (socket: ${socket.id})`);
          return next(new Error('Invalid token claims'));
        }

        socket.user = decoded;
        next();
      } catch (error) {
        logger.warn(`Socket connection rejected: Invalid token (socket: ${socket.id}) - ${error.message}`);
        return next(new Error('Invalid token'));
      }
    });

    // Provide io instance to correlator rules engine
    const rulesEngine = require('./services/rulesEngine');
    rulesEngine.setSocketIo(io);

    // Provide io instance to threat intel service
    threatIntelService.setSocketIo(io);

    io.on('connection', (socket) => {
      logger.info(`Dashboard client connected: ${socket.id} (user: ${socket.user?.email || socket.user?.userId})`);
      
      socket.on('disconnect', (reason) => {
        logger.debug(`Dashboard client disconnected: ${socket.id} - ${reason}`);
      });

      socket.on('error', (error) => {
        logger.error(`Socket error for ${socket.id}: ${error.message}`);
      });
    });

    // Start background simulation engine if DEMO_MODE=true
    if (config.demoMode) {
      const demoGenerator = require('./utils/demoGenerator');
      demoGenerator.start();

      // Start OpenPhish feed ingestion if enabled
      threatIntelService.ingestOpenPhish().catch(err => logger.error('OpenPhish ingestion failed:', err.message));
    }

    server.listen(config.port, () => {
      logger.info(`Server running on port ${config.port} with WebSocket support`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

startServer();
