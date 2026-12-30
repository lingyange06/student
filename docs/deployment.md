# 部署说明

## 服务器要求

- Linux + Docker / Docker Compose
- 内存 512MB 以上即可（Node 服务本身约占几十 MB）
- 开放 80 或 5181 端口

## 步骤

```bash
git clone https://github.com/lingyange06/student.git
cd student
cp .env.example .env        # 填入 DEEPSEEK_API_KEY，不填为离线模式
docker compose up -d --build
curl http://127.0.0.1:5181/api/health
```

返回 `"ok":true` 表示 AI 已配置；`false` 表示离线 Mock 模式，功能仍可完整演示。

## 更新

```bash
git pull
docker compose up -d --build
```

## 数据

课堂战报保存在 MySQL 8 数据库（docker-compose 的 mysql 服务，数据卷 mysql-data），容器重建不丢失；旧版 records.jsonl 首次启动自动迁移。
备份时复制该文件即可。
