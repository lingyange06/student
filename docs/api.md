# 接口文档

所有接口返回 JSON（导出语料除外），错误时返回 `{ "error": "说明" }`。

| 接口 | 方法 | 说明 | 备注 |
| --- | --- | --- | --- |
| `/api/health` | GET | AI 配置状态、模型、运行时长、内存占用 | `ok:true` 表示已配 Key |
| `/api/daily` | GET | 每日代课题 | 按北京时间划分日期 |
| `/api/chat` | POST | 课堂对话代理 | 单 IP 60 次/分钟限流 |
| `/api/teachback` | POST | 出师反考抽问 | 需课题与三个要点 |
| `/api/collect` | POST | 上报课堂战报 | 请求体上限 64KB |
| `/api/insights` | GET | 教研室聚合 | 金句、盲区、胜率 |
| `/api/export-corpus` | GET | 导出 SFT 语料 | JSONL 文件下载 |

状态码：400 参数错误、404 接口或资源不存在、413 请求体过大、
429 请求太频繁、502 AI 上游异常、503 未配置 Key（前端自动离线）。
