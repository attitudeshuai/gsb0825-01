const assert = require('assert');

console.log('=== 验证 Bug 1: 升级通知渠道错位 ===\n');

const LEVEL_ORDER = ['info', 'warning', 'critical', 'emergency'];

const getHigherLevel = (currentLevel, targetLevel) => {
  const currentIdx = LEVEL_ORDER.indexOf(currentLevel);
  const targetIdx = LEVEL_ORDER.indexOf(targetLevel);
  return targetIdx > currentIdx ? targetLevel : null;
};

const rule = {
  name: 'CPU 使用率过高',
  level: 'warning',
  notificationChannels: {
    in_app: { enabled: true, userIds: [1, 2] },
    email: { enabled: true, userIds: [1, 2] },
    webhook: { enabled: true, url: 'https://hooks.example.com/alert' }
  },
  escalationPolicy: {
    enabled: true,
    steps: [
      { afterMinutes: 15, level: 'critical', channels: ['in_app', 'email'] },
      { afterMinutes: 30, level: 'emergency', channels: ['webhook'] }
    ]
  }
};

const sentChannels = [];

const mockNotifyEscalated = (event, rule, stepChannels) => {
  const channels = rule.notificationChannels;
  if (stepChannels && stepChannels.length > 0) {
    if (stepChannels.includes('in_app')) sentChannels.push('in_app');
    if (stepChannels.includes('email')) sentChannels.push('email');
    if (stepChannels.includes('webhook')) sentChannels.push('webhook');
  }
};

const simulateEscalation = (event, rule) => {
  const steps = rule.escalationPolicy.steps;
  const escalationCount = event.escalationCount || 0;
  const currentStep = steps[escalationCount];

  const newLevel = getHigherLevel(event.level, currentStep.level);
  const stepChannels = currentStep.channels || null;

  if (newLevel) {
    event.level = newLevel;
  }
  event.escalationCount = escalationCount + 1;

  mockNotifyEscalated(event, rule, stepChannels);
};

let event = {
  id: 1,
  level: 'warning',
  escalationCount: 0,
  firstTriggeredAt: new Date(Date.now() - 16 * 60000),
  lastEscalatedAt: null,
  status: 'triggered'
};

console.log('--- 第一次升级 (15分钟后, escalationCount=0 -> steps[0]) ---');
sentChannels.length = 0;
simulateEscalation(event, rule);
console.log('发送的渠道:', sentChannels);
console.log('期望: [in_app, email]');
assert.deepStrictEqual(sentChannels, ['in_app', 'email']);
assert.ok(sentChannels.includes('in_app'), '第一次升级应包含站内渠道');
assert.ok(sentChannels.includes('email'), '第一次升级应包含邮件渠道');
assert.ok(!sentChannels.includes('webhook'), '第一次升级不应包含webhook渠道');
console.log('PASS 第一次升级正确: 站内 + 邮件\n');

console.log('--- 第二次升级 (30分钟后, escalationCount=1 -> steps[1]) ---');
event.firstTriggeredAt = new Date(Date.now() - 31 * 60000);
event.lastEscalatedAt = new Date(Date.now() - 16 * 60000);
sentChannels.length = 0;
simulateEscalation(event, rule);
console.log('发送的渠道:', sentChannels);
console.log('期望: [webhook]');
assert.deepStrictEqual(sentChannels, ['webhook']);
assert.ok(!sentChannels.includes('in_app'), '第二次升级不应包含站内渠道');
assert.ok(!sentChannels.includes('email'), '第二次升级不应包含邮件渠道');
console.log('PASS 第二次升级正确: 仅 Webhook\n');

console.log('事件最终状态:', { level: event.level, escalationCount: event.escalationCount });
assert.strictEqual(event.level, 'emergency');
assert.strictEqual(event.escalationCount, 2);
console.log('PASS 级别 warning -> critical -> emergency, 升级次数=2\n');

console.log('=== Bug 1 验证通过 PASS ===\n');

console.log('=== 验证 Bug 2: 持续时间判定 ===\n');

const checkCondition = (value, condition, threshold) => {
  const v = Number(value);
  const t = Number(threshold);
  switch (condition) {
    case 'gt': return v > t;
    default: return false;
  }
};

const simulateDurationCheck = (allMetrics, duration, now) => {
  const sinceTime = new Date(now.getTime() - duration * 1000);

  const recentMetrics = allMetrics.filter(m => new Date(m.timestamp) >= sinceTime);
  if (recentMetrics.length === 0) return { triggered: false, reason: '窗口内无指标' };

  const allBreaching = recentMetrics.every(m => checkCondition(m.value, 'gt', 80));
  if (!allBreaching) return { triggered: false, reason: '窗口内存在未超阈指标' };

  const beforeWindow = allMetrics
    .filter(m => new Date(m.timestamp) <= sinceTime)
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
  const boundaryMetric = beforeWindow[0];

  if (!boundaryMetric) return { triggered: false, reason: '窗口起点之前无历史指标（数据不足）' };

  if (!checkCondition(boundaryMetric.value, 'gt', 80)) {
    return { triggered: false, reason: '窗口起点指标未超阈' };
  }

  return { triggered: true, reason: '持续超阈已满duration' };
};

const now = new Date('2026-08-25T12:00:00Z');
const DURATION = 300;

console.log('--- 场景1: 新目标第一条超阈数据立即上报 ---');
{
  const metrics = [{ timestamp: new Date(now.getTime() - 0), value: 85 }];
  const result = simulateDurationCheck(metrics, DURATION, now);
  console.log('结果:', result);
  assert.strictEqual(result.triggered, false, '不应触发告警');
  assert.ok(result.reason.includes('数据不足'), '原因应是数据不足');
  console.log('PASS 第一条超阈数据不会立即触发告警\n');
}

console.log('--- 场景2: 新目标上报2条(间隔60秒), 均超阈 ---');
{
  const metrics = [
    { timestamp: new Date(now.getTime() - 60 * 1000), value: 85 },
    { timestamp: new Date(now.getTime() - 0), value: 90 }
  ];
  const result = simulateDurationCheck(metrics, DURATION, now);
  console.log('结果:', result);
  assert.strictEqual(result.triggered, false, '不应触发告警(仅60秒历史)');
  console.log('PASS 历史不足300秒, 不触发\n');
}

console.log('--- 场景3: 目标持续上报超阈数据已满300秒 ---');
{
  const metrics = [
    { timestamp: new Date(now.getTime() - 360 * 1000), value: 82 },
    { timestamp: new Date(now.getTime() - 300 * 1000), value: 85 },
    { timestamp: new Date(now.getTime() - 240 * 1000), value: 88 },
    { timestamp: new Date(now.getTime() - 180 * 1000), value: 86 },
    { timestamp: new Date(now.getTime() - 120 * 1000), value: 90 },
    { timestamp: new Date(now.getTime() - 60 * 1000), value: 87 },
    { timestamp: new Date(now.getTime() - 0), value: 91 }
  ];
  const result = simulateDurationCheck(metrics, DURATION, now);
  console.log('结果:', result);
  assert.strictEqual(result.triggered, true, '应触发告警');
  console.log('PASS 持续超阈300秒, 正确触发\n');
}

console.log('--- 场景4: 窗口内全部超阈但窗口起点之前指标未超阈(刚开始异常) ---');
{
  const metrics = [
    { timestamp: new Date(now.getTime() - 360 * 1000), value: 50 },
    { timestamp: new Date(now.getTime() - 240 * 1000), value: 85 },
    { timestamp: new Date(now.getTime() - 180 * 1000), value: 88 },
    { timestamp: new Date(now.getTime() - 120 * 1000), value: 86 },
    { timestamp: new Date(now.getTime() - 60 * 1000), value: 90 },
    { timestamp: new Date(now.getTime() - 0), value: 87 }
  ];
  const result = simulateDurationCheck(metrics, DURATION, now);
  console.log('结果:', result);
  assert.strictEqual(result.triggered, false, '不应触发告警');
  assert.ok(result.reason.includes('起点'), '原因应是起点指标未超阈');
  console.log('PASS 窗口起点之前未超阈, 不触发\n');
}

console.log('--- 场景5: duration=0(立即触发) ---');
{
  const triggered = checkCondition(85, 'gt', 80);
  console.log('duration=0, 单条超阈:', triggered);
  assert.strictEqual(triggered, true, 'duration=0应立即触发');
  console.log('PASS duration=0 立即触发\n');
}

console.log('=== Bug 2 验证通过 PASS ===\n');
console.log('所有验证通过!');
