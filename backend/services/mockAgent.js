const axios = require('axios');
const { MonitorTarget } = require('../models');

class MockAgent {
  constructor(apiBaseUrl = 'http://localhost:3000') {
    this.apiBaseUrl = apiBaseUrl;
    this.interval = 60000;
    this.timer = null;
  }

  async reportMetrics(targetId) {
    const metrics = [
      { name: 'cpu_usage', value: 20 + Math.random() * 70, unit: '%' },
      { name: 'memory_usage', value: 30 + Math.random() * 60, unit: '%' },
      { name: 'disk_usage', value: 40 + Math.random() * 45, unit: '%' },
      { name: 'network_in', value: Math.random() * 100, unit: 'MB/s' },
      { name: 'network_out', value: Math.random() * 80, unit: 'MB/s' }
    ];

    try {
      await axios.post(`${this.apiBaseUrl}/api/metrics/report`, {
        targetId,
        metrics,
        source: 'mock-agent'
      });
    } catch (error) {
      console.error(`上报指标失败 (targetId: ${targetId}):`, error.message);
    }
  }

  async start() {
    console.log('Mock Agent 启动，开始模拟指标上报...');
    
    try {
      const targets = await MonitorTarget.findAll();
      console.log(`发现 ${targets.length} 个监控目标`);

      this.timer = setInterval(async () => {
        const activeTargets = await MonitorTarget.findAll({ where: { status: 'online' } });
        activeTargets.forEach(target => {
          this.reportMetrics(target.id);
        });
      }, this.interval);

    } catch (error) {
      console.error('Mock Agent 启动失败:', error);
    }
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      console.log('Mock Agent 已停止');
    }
  }
}

module.exports = MockAgent;
