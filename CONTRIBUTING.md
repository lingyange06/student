# 参与开发

## 本地运行

```bash
npm ci
cp .env.example .env   # 填入 DEEPSEEK_API_KEY，不填为离线模式
npm run dev            # 开发模式（热更新）
npm run app            # 构建并以生产方式启动
```

## 提交前检查

```bash
npm test
npm run build
```

## 约定

- 前端代码在 `src/`，服务端在 `server/`，服务端保持零运行时依赖
- 密钥只放 `.env`，禁止提交到仓库
- 提交信息使用 `feat:` / `fix:` / `docs:` / `test:` / `chore:` 前缀
