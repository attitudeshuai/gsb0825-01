const express = require('express');
const { User } = require('../models');
const authMiddleware = require('../middleware/auth');

const router = express.Router();
router.use(authMiddleware);

// 用户列表：供告警规则配置“接收人”选择使用（仅返回启用中的用户，不含敏感字段）
router.get('/', async (req, res) => {
  try {
    const users = await User.findAll({
      where: { status: 'active' },
      attributes: ['id', 'username', 'realName', 'email', 'role'],
      order: [['id', 'ASC']]
    });
    res.json({ success: true, data: users });
  } catch (error) {
    console.error('获取用户列表错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

module.exports = router;
