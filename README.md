# 笨蛋学生开窍了 · 备课桌

一个「换你来当老师」的 AI 教学互动应用：选一个课题、挑一位同桌，
走进课堂把知识点讲给学生听，学生会追问、复述，讲明白了才算开窍。

## 功能

- **备课桌**：课题目录 / 自拟课题、点名册选同桌、每日代课、教学手记
- **课堂**：学生按人设提问与复述，讲解进度与考点解锁实时反馈
- **教研室**：汇总历次课堂的金句、盲区与胜率，可导出语料（JSONL）
- **AI / 离线双模式**：服务端配置 DeepSeek Key 时走真实模型；
  未配置时自动回退离线 Mock，断网也能完整演示

## 技术栈

- 前端：React 18 + TypeScript + Vite + Tailwind CSS
- 后端：Node.js 原生 HTTP 服务（`server/index.mjs`，零运行时依赖）
  - 托管前端构建产物 `dist/`
  - `/api/chat`、`/api/teachback`：DeepSeek 接口代理，Key 只存在服务端
  - `/api/collect`、`/api/insights`、`/api/export-corpus`：课堂战报收录与聚合
  - `/api/daily`：每日代课题；`/api/health`：AI 配置状态

## 本地运行

```bash
npm ci
cp .env.example .env   # 填入 DEEPSEEK_API_KEY；不填则离线模式
npm run app            # 构建前端并启动服务，默认 http://localhost:5181
```

开发模式（前端热更新 + 接口代理）：

```bash
npm run dev
```

## Docker 部署

```bash
cp .env.example .env   # 填入 DEEPSEEK_API_KEY
docker compose up -d --build
# 访问 http://<服务器IP>:5181
```

课堂战报保存在 `server/data/records.jsonl`，已通过 volume 挂载持久化；
`.env` 与该数据文件均被 `.gitignore` 排除，不会进入仓库。

## 环境变量

| 变量 | 说明 | 默认值 |
| --- | --- | --- |
| `DEEPSEEK_API_KEY` | DeepSeek API Key，不填为离线 Mock | 空 |
| `DEEPSEEK_BASE_URL` | 接口地址 | `https://api.deepseek.com` |
| `DEEPSEEK_MODEL` | 模型名 | `deepseek-flash` |
| `PORT` | 服务端口 | `5181` |

## 架构

```mermaid
flowchart LR
  Browser[浏览器 React 应用] -->|/api/chat /api/teachback| Server[Node 服务端]
  Browser -->|/api/collect /api/insights| Server
  Server -->|HTTPS| DeepSeek[DeepSeek API]
  Server --> Records[(server/data/records.jsonl)]
  Server -.->|未配置 Key| Mock[离线 Mock 剧本]
```

## 接口一览

| 接口 | 方法 | 说明 |
| --- | --- | --- |
| `/api/health` | GET | AI 配置状态、模型与运行时长 |
| `/api/daily` | GET | 每日代课题 |
| `/api/chat` | POST | 课堂对话代理（Key 只在服务端） |
| `/api/teachback` | POST | 出师反考抽问 |
| `/api/collect` | POST | 上报课堂战报 |
| `/api/insights` | GET | 教研室聚合：金句、盲区、胜率 |
| `/api/export-corpus` | GET | 导出 SFT 语料 JSONL |

## 常见问题

**页面显示「离线练习」？**
服务端没配 `DEEPSEEK_API_KEY`，或 Key 无效。检查 `.env` 后 `docker compose up -d` 重启，
访问 `/api/health` 确认 `ok` 为 `true`。

**部署后打不开？**
先在服务器本机 `curl http://127.0.0.1:5181/api/health`，通了再查云服务器安全组是否放行端口；
`docker logs student --tail 50` 看容器日志。

**课堂数据在哪？**
`server/data/records.jsonl`，备份复制该文件即可；删除它等于清空教研室数据。

## 演示流程（答辩 / 课堂展示）

1. 打开首页，在备课桌选一个课题、挑一位同桌
2. 进入课堂，用大白话和比喻把三个考点讲给学生听，观察追问与复述
3. 考点逐个解锁后进入出师反考，学生答对即「开窍」
4. 到教研室看金句、盲区与胜率，可导出语料 JSONL
5. 断网或未配 Key 时自动进入离线练习，流程不变

**提示「请求太频繁」？**
课堂接口有单 IP 60 次/分钟限流，正常上课不会触发；等一分钟即可恢复。
