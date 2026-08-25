const express = require('express');
const cors = require('cors');
const http = require('http');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
require('dotenv').config();

const { initDatabase } = require('./models');
const authRoutes = require('./routes/auth');
const targetRoutes = require('./routes/target');
const alertRoutes = require('./routes/alert');
const ticketRoutes = require('./routes/ticket');
const metricRoutes = require('./routes/metric');
const dashboardRoutes = require('./routes/dashboard');
const notificationRoutes = require('./routes/notification');
const notificationService = require('./services/notificationService');
const alertEvaluationService = require('./services/alertEvaluationService');
const { startEscalationJob } = require('./services/escalationService');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use('/api/auth', authRoutes);
app.use('/api/targets', targetRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/metrics', metricRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: '运维监控平台 API 运行正常' });
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth.token;
    if (token) {
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET || 'ops-monitoring-secret-key-2024'
      );
      socket.userId = decoded.userId;
      socket.userRole = decoded.role;
    }
    next();
  } catch (error) {
    next();
  }
});

io.on('connection', (socket) => {
  console.log('客户端连接:', socket.id);

  if (socket.userId) {
    socket.join(`user:${socket.userId}`);
    console.log(`用户 ${socket.userId} 加入通知房间`);
  }

  socket.on('disconnect', () => {
    console.log('客户端断开连接:', socket.id);
  });
});

app.set('io', io);

notificationService.setIO(io);
alertEvaluationService.setIO(io);

const startServer = async (retries = 10, delay = 5000) => {
  try {
    const forceSync = process.env.NODE_ENV === 'development';
    await initDatabase(forceSync);

    startEscalationJob(io, 60000);

    const PORT = process.env.PORT || 3000;
    server.listen(PORT, () => {
      console.log(`服务器运行在端口 ${PORT}`);
    });
  } catch (error) {
    if (retries > 0) {
      console.log(`数据库连接失败，${delay/1000}秒后重试... (剩余重试次数: ${retries})`);
      setTimeout(() => startServer(retries - 1, delay), delay);
    } else {
      console.error('启动服务器失败:', error);
      process.exit(1);
    }
  }
};

startServer();

module.exports = { app, server, io };
