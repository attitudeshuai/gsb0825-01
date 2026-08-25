/**
 * 告警持续时间（duration）时序验证
 *
 * 用法：node test-alert-duration.js
 *
 * 用内存桩件模拟 Sequelize 模型，按虚拟时钟逐秒回放指标上报，
 * 验证规则要求的语义：
 *   1. duration=300、每秒上报、第 1 秒越界 -> 第 1~299 秒不触发，第 300 秒触发；
 *   2. duration=60、每 60 秒上报 -> 首条越界读数（第 60 秒）不触发，第 120 秒才触发；
 *   3. 持续窗口内出现一次恢复 -> 重新计时，恢复点滑出窗口后才触发；
 *   4. 稀疏上报（60s 周期）配 300s 规则 -> 第 240 秒不触发，第 300 秒触发；
 *   5. duration=0 -> 首条越界立即触发。
 */
const { Op } = require('sequelize');

// ---------- in-memory fake models ----------
const users = [
  { id: 1, username: 'admin', email: 'admin@example.com', role: 'admin', status: 'active' },
  { id: 2, username: 'manager', email: 'manager@example.com', role: 'manager', status: 'active' }
];
const notifications = [];
const events = [];
const metrics = [];
const rules = [];
let notifSeq = 1;
let eventSeq = 1;

const matchWhere = (row, where) => Reflect.ownKeys(where || {}).every(k => {
  const v = where[k];
  if (Array.isArray(v)) return v.includes(row[k]);
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    return Reflect.ownKeys(v).every(opKey => {
      const val = v[opKey];
      if (opKey === Op.in) return val.includes(row[k]);
      if (opKey === Op.gte) return new Date(row[k]) >= new Date(val);
      if (opKey === Op.lte) return new Date(row[k]) <= new Date(val);
      return true;
    });
  }
  return row[k] === v;
});

const fakeModels = {
  User: {
    findAll: async ({ where = {} } = {}) => users.filter(r => matchWhere(r, where))
  },
  Notification: {
    create: async (data) => {
      const row = { ...data, id: notifSeq++ };
      notifications.push(row);
      return row;
    }
  },
  AlertRule: {
    findAll: async ({ where = {} } = {}) => rules.filter(r => matchWhere(r, where))
  },
  AlertEvent: {
    findOne: async ({ where = {} } = {}) =>
      events.find(r => matchWhere(r, where)) || null,
    create: async (data) => {
      await Promise.resolve();
      const row = {
        ...data,
        id: eventSeq++,
        save: async function () {}
      };
      events.push(row);
      return row;
    }
  },
  Metric: {
    findAll: async ({ where = {} } = {}) =>
      metrics
        .filter(r => matchWhere(r, where))
        .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
  }
};

const modelsPath = require.resolve('./models');
require.cache[modelsPath] = { id: modelsPath, filename: modelsPath, loaded: true, exports: fakeModels };

const alertService = require('./services/alertService');

let pass = 0;
let fail = 0;
const assert = (cond, msg) => {
  if (cond) { pass++; console.log('  PASS:', msg); }
  else { fail++; console.log('  FAIL:', msg); }
};
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

const makeRule = (id, name, metricName, duration, threshold = 80) => ({
  id, name, enabled: true, metricName,
  condition: 'gt', threshold, duration, level: 'warning',
  targetIds: null, targetType: null,
  effectiveTimeStart: '00:00', effectiveTimeEnd: '23:59',
  notificationChannels: {
    in_app: { enabled: true, userIds: [1] },
    email: { enabled: false, userIds: [], extraEmails: [] },
    webhook: { enabled: false, url: '' }
  },
  escalationPolicy: { enabled: false }
});

rules.push(
  makeRule(1, 'CPU-300s持续', 'cpu_300', 300),
  makeRule(2, 'MEM-60s持续', 'mem_60', 60),
  makeRule(3, 'NET-300s恢复', 'net_recover', 300),
  makeRule(4, 'DISK-300s稀疏', 'disk_sparse', 300),
  makeRule(5, 'API-立即', 'api_now', 0)
);

const target = { id: 1, name: 'Web 服务器 01', type: 'server' };

// 按虚拟时刻 t（秒）重建某指标的完整时间线：reportSecs 为上报周期（秒），
// valueAt(s) 返回第 s 秒样本的值；每个 tick 用当前真实时刻重新锚定全部样本，
// 这样服务内 Date.now() 看到的窗口与虚拟时间线严格一致（仅差本 tick 数毫秒）
const syncSamples = (metricName, t, reportSecs, valueAt) => {
  const nowReal = Date.now();
  for (let i = metrics.length - 1; i >= 0; i--) {
    if (metrics[i].metricName === metricName) metrics.splice(i, 1);
  }
  for (let s = reportSecs; s <= t; s += reportSecs) {
    metrics.push({
      targetId: 1,
      metricName,
      metricValue: valueAt(s),
      timestamp: new Date(nowReal - (t - s) * 1000)
    });
  }
};

const eventsOf = (ruleId) => events.filter(e => e.ruleId === ruleId);
const notifsOf = (ruleId) => notifications.filter(n =>
  events.find(e => e.id === n.relatedId && e.ruleId === ruleId));

(async () => {
  console.log('\n[用例 1] duration=300s、每秒上报、第 1 秒越界：1~299 秒不触发，第 300 秒触发');
  for (let t = 1; t <= 300; t++) {
    syncSamples('cpu_300', t, 1, () => 90);
    await alertService.evaluateMetrics(target, [{ name: 'cpu_300', value: 90 }]);
    if (t === 299) {
      assert(eventsOf(1).length === 0, `第 299 秒：不触发（事件数=${eventsOf(1).length}）`);
    }
    if (t === 300) {
      await sleep(100);
      const evts = eventsOf(1);
      assert(evts.length === 1, `第 300 秒：触发 1 条事件（实际 ${evts.length}）`);
      assert(notifsOf(1).length === 1, `第 300 秒：通知 1 次（实际 ${notifsOf(1).length}）`);
    }
    if (t < 299 && eventsOf(1).length !== 0) {
      assert(false, `第 ${t} 秒：提前触发了！`);
      break;
    }
  }

  console.log('\n[用例 1b] 第 360 秒继续上报：复用同一事件，不重复创建/通知');
  syncSamples('cpu_300', 360, 1, () => 91);
  await alertService.evaluateMetrics(target, [{ name: 'cpu_300', value: 91 }]);
  await sleep(100);
  const evts1 = eventsOf(1);
  assert(evts1.length === 1, `事件仍为 1 条（实际 ${evts1.length}）`);
  assert(evts1[0].triggerCount >= 2, `触发次数累加（实际 ${evts1[0].triggerCount}）`);
  assert(notifsOf(1).length === 1, '通知仍为 1 次');

  console.log('\n[用例 2] duration=60s、每 60 秒上报：首条越界（第 60 秒）不触发，第 120 秒触发');
  syncSamples('mem_60', 60, 60, () => 90);
  await alertService.evaluateMetrics(target, [{ name: 'mem_60', value: 90 }]);
  await sleep(100);
  assert(eventsOf(2).length === 0, `第 60 秒（首条越界）：不触发（事件数=${eventsOf(2).length}）`);

  syncSamples('mem_60', 120, 60, () => 90);
  await alertService.evaluateMetrics(target, [{ name: 'mem_60', value: 90 }]);
  await sleep(100);
  assert(eventsOf(2).length === 1, `第 120 秒：触发 1 条事件（实际 ${eventsOf(2).length}）`);
  assert(notifsOf(2).length === 1, `通知 1 次（实际 ${notifsOf(2).length}）`);

  console.log('\n[用例 3] 窗口内第 180 秒恢复过：第 300 秒不触发（重新计时），第 481 秒才触发');
  for (let t = 1; t <= 300; t++) {
    syncSamples('net_recover', t, 1, s => (s === 180 ? 50 : 90));
    await alertService.evaluateMetrics(target, [{ name: 'net_recover', value: t === 180 ? 50 : 90 }]);
  }
  assert(eventsOf(3).length === 0, `第 300 秒：窗口内有恢复样本，不触发（事件数=${eventsOf(3).length}）`);

  for (let t = 301; t <= 481; t++) {
    syncSamples('net_recover', t, 1, s => (s === 180 ? 50 : 90));
    await alertService.evaluateMetrics(target, [{ name: 'net_recover', value: 90 }]);
    if (t === 480) {
      assert(eventsOf(3).length === 0, `第 480 秒：恢复点仍在窗口边界，不触发（事件数=${eventsOf(3).length}）`);
    }
  }
  assert(eventsOf(3).length === 1, `第 481 秒：恢复点滑出窗口、重新计时满 300s，触发 1 条事件（实际 ${eventsOf(3).length}）`);

  console.log('\n[用例 4] 稀疏上报（60s 周期）+ 300s 规则：第 240 秒不触发，第 300 秒触发');
  syncSamples('disk_sparse', 240, 60, () => 90);
  await alertService.evaluateMetrics(target, [{ name: 'disk_sparse', value: 90 }]);
  await sleep(100);
  assert(eventsOf(4).length === 0, `第 240 秒：持续时长不足，不触发（事件数=${eventsOf(4).length}）`);

  syncSamples('disk_sparse', 300, 60, () => 90);
  await alertService.evaluateMetrics(target, [{ name: 'disk_sparse', value: 90 }]);
  await sleep(100);
  assert(eventsOf(4).length === 1, `第 300 秒：起点覆盖校验通过，触发 1 条事件（实际 ${eventsOf(4).length}）`);

  console.log('\n[用例 5] duration=0：首条越界立即触发');
  await alertService.evaluateMetrics(target, [{ name: 'api_now', value: 95 }]);
  await sleep(100);
  assert(eventsOf(5).length === 1, `立即触发 1 条事件（实际 ${eventsOf(5).length}）`);

  console.log(`\n========== 结果: ${pass} 通过, ${fail} 失败 ==========`);
  process.exit(fail > 0 ? 1 : 0);
})().catch(err => { console.error('测试异常:', err); process.exit(1); });
