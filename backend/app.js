const express = require('express');
const cors = require('cors');
const http = require('http');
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
const userRoutes = require('./routes/user');
const { setIO } = require('./services/socket');
const escalationService = require('./services/escalationService');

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
app.use('/api/users', userRoutes);

app.get('/api/health', (req, res) => {
  res.json({ success: true, message: '运维监控平台 API 运行正常' });
});

io.on('connection', (socket) => {
  console.log('客户端连接:', socket.id);

  // 客户端登录后上报自身 userId，加入以其命名的房间，用于站内通知定向推送
  socket.on('register', (userId) => {
    if (userId) socket.join(`user:${userId}`);
  });

  socket.on('disconnect', () => {
    console.log('客户端断开连接:', socket.id);
  });
});

app.set('io', io);
setIO(io);

const startServer = async (retries = 10, delay = 5000) => {
  try {
    const forceSync = process.env.NODE_ENV === 'development';
    await initDatabase(forceSync);
    
    const PORT = process.env.PORT || 3000;
    server.listen(PORT, () => {
      console.log(`服务器运行在端口 ${PORT}`);
    });

    // 启动告警升级定时轮询（每分钟扫描一次超时未认领的告警）
    escalationService.start(60000);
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
