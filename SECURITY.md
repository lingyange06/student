# 安全说明

- DeepSeek API Key 只存在服务端 `.env` 中，浏览器永远拿不到 Key
- `.env` 已被 `.gitignore` 排除；如 Key 曾出现在聊天、截图或提交中，请立即在 DeepSeek 控制台吊销并重建
- 课堂战报默认匿名收录；未授权时不落库金句与复述原文
- 接口响应带 `X-Content-Type-Options: nosniff` 等安全头，请求体有大小上限
- 发现安全问题请私下联系仓库所有者，不要公开贴出密钥或数据
