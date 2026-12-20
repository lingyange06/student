// 冒烟检查：node scripts/smoke.mjs [baseUrl]
const base = (process.argv[2] || 'http://127.0.0.1:5181').replace(/\/$/, '')
for (const path of ['/', '/api/health', '/api/daily', '/api/insights']) {
  const res = await fetch(base + path)
  console.log(path, res.status)
  if (!res.ok) process.exitCode = 1
}
const health = await (await fetch(base + '/api/health')).json()
console.log('AI 模式:', health.ok ? `已配置 (${health.model})` : '离线 Mock')
