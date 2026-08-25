# 运维监控平台

企业级 IT 运维监控平台，支持服务器/应用/数据库/中间件的状态监控、告警规则配置、告警通知、运维工单处理、运维报表分析。

## 功能特性

### 1. 用户认证与权限管理
- ✅ JWT + bcrypt 安全认证
- ✅ 角色权限区分（管理员/运维主管/运维工程师）
- ✅ 默认演示账号: admin / 123456
- ✅ 密码修改功能

### 2. 资产与监控对象管理
- ✅ 支持多种监控对象类型（服务器、应用服务、数据库、中间件、API端点）
- ✅ 监控对象增删改查
- ✅ 按类型、状态、关键词筛选
- ✅ 标签管理
- ✅ 监控状态实时展示

### 3. 监控指标采集
- ✅ CPU、内存、磁盘、网络等基础指标
- ✅ 响应时间、错误率等业务指标
- ✅ 模拟 Agent 数据上报
- ✅ 指标历史数据查询
- ✅ 实时指标图表展示

### 4. 告警规则配置
- ✅ 阈值告警配置
- ✅ 环比告警支持
- ✅ 规则生效时间段设置
- ✅ 告警级别（信息/警告/严重/紧急）
- ✅ 告警规则启用/禁用
- ✅ 多指标组合规则

### 5. 告警事件处理
- ✅ 告警事件列表与筛选
- ✅ 告警确认功能
- ✅ 告警解决记录
- ✅ 告警忽略/屏蔽
- ✅ 一键创建运维工单
- ✅ 告警风暴抑制

### 6. 运维工单管理
- ✅ 故障工单、变更工单、日常巡检工单
- ✅ 工单 SLA 管理
- ✅ 工单状态流转
- ✅ 工单分配与处理
- ✅ 工单解决方案记录

### 7. 监控大屏与报表
- ✅ 实时仪表盘
- ✅ 系统拓扑图展示
- ✅ 系统健康度评分
- ✅ 可用性报表
- ✅ MTTR/MTBF 统计
- ✅ 实时告警滚动展示

## 技术栈

| 层级 | 技术选型 |
|------|---------|
| 前端 | Vue 3 + Vite + TypeScript + Element Plus |
| 状态管理 | Pinia |
| 图表 | ECharts + vue-echarts |
| 后端 | Node.js + Express |
| 数据库 | MySQL 8.0 + Sequelize ORM |
| 缓存 | Redis 7 |
| 认证 | JWT + bcryptjs |
| 实时通信 | Socket.IO |
| 部署 | Docker + Docker Compose |

## 项目结构

```
ops-monitoring/
├── backend/                    # 后端项目
│   ├── config/                 # 配置文件
│   │   └── database.js         # 数据库配置
│   ├── models/                 # 数据模型
│   │   ├── index.js            # 模型索引
│   │   ├── User.js             # 用户模型
│   │   ├── MonitorTarget.js    # 监控目标模型
│   │   ├── Metric.js           # 指标模型
│   │   ├── AlertRule.js        # 告警规则模型
│   │   ├── AlertEvent.js       # 告警事件模型
│   │   ├── OpsTicket.js        # 工单模型
│   │   └── Notification.js     # 通知模型
│   ├── routes/                 # 路由
│   │   ├── auth.js             # 认证路由
│   │   ├── target.js           # 监控目标路由
│   │   ├── metric.js           # 指标路由
│   │   ├── alert.js            # 告警路由
│   │   ├── ticket.js           # 工单路由
│   │   └── dashboard.js        # 仪表盘路由
│   ├── middleware/             # 中间件
│   │   ├── auth.js             # 认证中间件
│   │   └── roleCheck.js        # 权限检查中间件
│   ├── services/               # 服务
│   │   └── mockAgent.js        # 模拟 Agent 服务
│   ├── scripts/                # 脚本
│   │   └── init-db.js          # 数据库初始化脚本
│   ├── app.js                  # 应用入口
│   ├── Dockerfile              # Docker 配置
│   └── package.json            # 依赖配置
├── frontend/                   # 前端项目
│   ├── src/
│   │   ├── views/              # 页面视图
│   │   │   ├── Login.vue       # 登录页
│   │   │   ├── Dashboard.vue   # 仪表盘
│   │   │   ├── TargetList.vue  # 监控对象列表
│   │   │   ├── TargetDetail.vue # 监控对象详情
│   │   │   ├── MetricChart.vue # 指标图表
│   │   │   ├── AlertRule.vue   # 告警规则
│   │   │   ├── EventList.vue   # 告警事件
│   │   │   ├── TicketList.vue  # 工单列表
│   │   │   ├── TicketDetail.vue # 工单详情
│   │   │   └── OpsScreen.vue   # 运维大屏
│   │   ├── layouts/            # 布局
│   │   │   └── MainLayout.vue  # 主布局
│   │   ├── stores/             # 状态管理
│   │   │   ├── authStore.ts    # 认证状态
│   │   │   └── opsStore.ts     # 运维状态
│   │   ├── api/                # API 接口
│   │   │   └── index.ts        # API 定义
│   │   ├── router/             # 路由
│   │   │   └── index.ts        # 路由配置
│   │   ├── main.ts             # 入口文件
│   │   ├── App.vue             # 根组件
│   │   └── style.css           # 全局样式
│   ├── Dockerfile              # Docker 配置
│   ├── nginx.conf              # Nginx 配置
│   ├── vite.config.ts          # Vite 配置
│   ├── tsconfig.json           # TypeScript 配置
│   └── package.json            # 依赖配置
├── docker-compose.yml          # Docker Compose 配置
├── .gitignore                  # Git 忽略配置
└── README.md                   # 项目说明
```

## 快速开始

### 方式一：Docker Compose 一键启动（推荐）

#### 前置要求
- Docker 20.10+
- Docker Compose 2.0+

#### 启动步骤

1. 克隆或下载项目到本地

2. 在项目根目录执行：
```bash
docker-compose up --build
```

3. 等待所有服务启动完成（首次启动可能需要 3-5 分钟）

4. 访问前端：http://localhost:8080

5. 使用默认账号登录：
   - 用户名：admin
   - 密码：123456

#### 常用命令

```bash
# 启动服务
docker-compose up -d

# 停止服务
docker-compose down

# 查看日志
docker-compose logs -f

# 重启服务
docker-compose restart

# 清理数据（谨慎使用）
docker-compose down -v
```

### 方式二：本地开发启动

#### 前置要求
- Node.js 18+
- MySQL 8.0+
- Redis 7.0+

#### 后端启动

```bash
cd backend

# 安装依赖
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 文件，配置数据库和 Redis 连接

# 初始化数据库（创建表和示例数据）
npm run init-db

# 启动服务
npm run dev
```

#### 前端启动

```bash
cd frontend

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

## 默认账号

| 用户名 | 密码 | 角色 | 说明 |
|--------|------|------|------|
| admin | 123456 | 管理员 | 拥有所有权限 |
| manager | 123456 | 运维主管 | 管理权限 |
| engineer | 123456 | 运维工程师 | 普通操作权限 |

## API 文档

### 认证接口
- `POST /api/auth/login` - 用户登录
- `GET /api/auth/profile` - 获取用户信息
- `POST /api/auth/change-password` - 修改密码

### 监控对象接口
- `GET /api/targets` - 获取监控对象列表
- `GET /api/targets/:id` - 获取监控对象详情
- `POST /api/targets` - 创建监控对象
- `PUT /api/targets/:id` - 更新监控对象
- `DELETE /api/targets/:id` - 删除监控对象

### 指标接口
- `POST /api/metrics/report` - 上报指标数据
- `GET /api/metrics/latest` - 获取最新指标
- `GET /api/metrics/history` - 获取历史指标

### 告警接口
- `GET /api/alerts/rules` - 获取告警规则列表
- `POST /api/alerts/rules` - 创建告警规则
- `PUT /api/alerts/rules/:id` - 更新告警规则
- `DELETE /api/alerts/rules/:id` - 删除告警规则
- `GET /api/alerts/events` - 获取告警事件列表
- `POST /api/alerts/events/:id/acknowledge` - 确认告警
- `POST /api/alerts/events/:id/resolve` - 解决告警
- `POST /api/alerts/events/:id/ignore` - 忽略告警

### 工单接口
- `GET /api/tickets` - 获取工单列表
- `GET /api/tickets/:id` - 获取工单详情
- `POST /api/tickets` - 创建工单
- `PUT /api/tickets/:id` - 更新工单
- `POST /api/tickets/:id/start` - 开始处理
- `POST /api/tickets/:id/resolve` - 解决工单
- `POST /api/tickets/:id/close` - 关闭工单

### 仪表盘接口
- `GET /api/dashboard/stats` - 获取统计数据
- `GET /api/dashboard/recent-alerts` - 获取最近告警
- `GET /api/dashboard/target-metrics/:id` - 获取目标指标数据

## 页面说明

### 1. 登录页
- 账号密码登录
- 记住我功能
- 默认账号提示

### 2. 监控概览（Dashboard）
- 监控对象统计卡片
- 活跃告警统计
- 工单统计
- 系统健康度评分
- 监控指标趋势图
- 最近告警时间线
- 监控对象分布饼图
- 工单状态柱状图

### 3. 监控对象
- 监控对象列表展示
- 按类型、状态、关键词筛选
- 监控对象详情查看
- 监控对象管理（增删改）

### 4. 监控指标
- 实时指标仪表盘
- CPU/内存/磁盘使用率仪表
- 多维度指标趋势图
- 时间范围筛选

### 5. 告警规则
- 告警规则列表
- 规则启用/禁用开关
- 规则配置管理
- 告警级别标识

### 6. 告警事件
- 告警事件列表
- 按状态、级别筛选
- 告警确认/解决/忽略
- 一键转工单

### 7. 运维工单
- 工单列表展示
- 按类型、优先级、状态筛选
- 工单详情查看
- 工单状态流转
- SLA 截止时间提醒

### 8. 运维大屏
- 系统健康度仪表盘
- 实时告警滚动
- 系统拓扑图
- 实时指标趋势
- 工单统计
- 可用性展示

## 核心技术要点

### 1. 告警引擎
- 阈值告警：指标值超过设定阈值触发
- 持续时间条件：需持续 N 秒才触发
- 告警降噪：同一告警短时间内只触发一次
- 生效时间段：支持配置规则生效时间

### 2. 实时数据展示
- 前端轮询更新（30秒间隔）
- WebSocket 实时推送
- ECharts 图表可视化
- 数据自动刷新

### 3. 权限控制
- JWT Token 认证
- 角色权限拦截
- 路由守卫保护
- API 接口权限校验

### 4. 数据模拟
- Mock Agent 模拟指标上报
- 示例数据预置
- 便于功能演示和测试

## 扩展方向

1. **告警通知渠道扩展**
   - 邮件通知
   - 短信通知
   - 企业微信/钉钉/飞书机器人
   - Webhook 回调

2. **监控指标扩展**
   - 进程监控
   - 日志监控
   - 自定义指标上报
   - 分布式链路追踪

3. **高级分析功能**
   - 异常检测
   - 趋势预测
   - 根因分析
   - 容量规划

4. **系统集成**
   - Prometheus 对接
   - Grafana 面板集成
   - CMDB 同步
   - ITIL 流程对接

## 常见问题

### Q: 如何重置数据库？
A: 执行 `docker-compose down -v` 后重新启动，会重新初始化数据库。

### Q: 如何修改默认端口？
A: 编辑 `docker-compose.yml`，修改 ports 映射即可。

### Q: 如何添加新的监控指标？
A: 在后端 `Metric` 模型支持动态指标名，直接上报新指标名称即可。

### Q: 生产环境部署需要注意什么？
A: 
- 修改默认密码和 JWT Secret
- 配置 HTTPS
- 启用数据备份
- 配置资源限制
- 开启日志收集

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request！
