// Socket.IO 单例：在 app.js 初始化后由各 service 复用，避免循环依赖
let io = null;

const setIO = (instance) => {
  io = instance;
};

const getIO = () => io;

// 向指定用户推送站内通知（用户加入以自身 id 命名的房间）
const emitToUser = (userId, event, payload) => {
  if (!io || !userId) return;
  io.to(`user:${userId}`).emit(event, payload);
};

module.exports = { setIO, getIO, emitToUser };
