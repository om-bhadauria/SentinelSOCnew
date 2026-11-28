const request = require('supertest');
const http = require('http');
const { Server } = require('socket.io');
const { io: ClientIO } = require('socket.io-client');
const jwt = require('jsonwebtoken');
const config = require('../src/config');
const app = require('../src/app');

describe('Socket.IO Integration', () => {
  let httpServer;
  let ioServer;
  let serverPort;
  const testJwtSecret = config.jwtSecret;

  function generateTestToken(payload = { userId: 'test-user', email: 'test@sentinel.soc', role: 'admin' }) {
    return jwt.sign(payload, testJwtSecret, { expiresIn: '1h' });
  }

  beforeAll((done) => {
    httpServer = http.createServer(app);
    ioServer = new Server(httpServer, {
      cors: {
        origin: config.corsOrigin,
        methods: ["GET", "POST"]
      }
    });

    ioServer.use((socket, next) => {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      try {
        const decoded = jwt.verify(token, testJwtSecret);
        socket.user = decoded;
        next();
      } catch (error) {
        return next(new Error('Invalid token'));
      }
    });

    ioServer.on('connection', (socket) => {
      socket.on('test_event', (data) => {
        socket.emit('test_response', { received: data, user: socket.user });
      });
    });

    httpServer.listen(0, () => {
      serverPort = httpServer.address().port;
      done();
    });
  });

  afterAll((done) => {
    ioServer.close();
    httpServer.close(done);
  });

  describe('Socket Authentication', () => {
    it('should reject connection without token', (done) => {
      const client = ClientIO(`http://localhost:${serverPort}`, {
        transports: ['websocket'],
        auth: {},
      });

      client.on('connect_error', (error) => {
        expect(error.message).toBe('Authentication required');
        client.disconnect();
        done();
      });
    });

    it('should reject connection with invalid token', (done) => {
      const client = ClientIO(`http://localhost:${serverPort}`, {
        transports: ['websocket'],
        auth: { token: 'invalid.token.here' },
      });

      client.on('connect_error', (error) => {
        expect(error.message).toBe('Invalid token');
        client.disconnect();
        done();
      });
    });

    it('should accept connection with valid token', (done) => {
      const token = generateTestToken();
      const client = ClientIO(`http://localhost:${serverPort}`, {
        transports: ['websocket'],
        auth: { token },
      });

      client.on('connect', () => {
        expect(client.connected).toBe(true);
        client.disconnect();
        done();
      });
    });
  });

  describe('Event Communication', () => {
    it('should emit and receive events', (done) => {
      const token = generateTestToken();
      const client = ClientIO(`http://localhost:${serverPort}`, {
        transports: ['websocket'],
        auth: { token },
      });

      client.on('connect', () => {
        client.emit('test_event', { message: 'hello' });
      });

      client.on('test_response', (data) => {
        expect(data.received).toEqual({ message: 'hello' });
        expect(data.user).toBeDefined();
        expect(data.user.userId).toBe('test-user');
        client.disconnect();
        done();
      });
    });
  });

  describe('Authorization', () => {
    it('should include user info in socket object', (done) => {
      const token = generateTestToken({ userId: 'admin-123', email: 'admin@sentinel.soc', role: 'admin' });
      const client = ClientIO(`http://localhost:${serverPort}`, {
        transports: ['websocket'],
        auth: { token },
      });

      client.on('connect', () => {
        client.emit('test_event', { checkAuth: true });
      });

      client.on('test_response', (data) => {
        expect(data.user.userId).toBe('admin-123');
        expect(data.user.email).toBe('admin@sentinel.soc');
        expect(data.user.role).toBe('admin');
        client.disconnect();
        done();
      });
    });
  });
});