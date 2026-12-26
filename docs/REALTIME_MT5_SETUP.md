# MT5 实时信号接入与部署指南（Cloudflare Worker + Telegram + Python + MQL5 EA）

本指南对应仓库内新增的完整实时信号链路：

| 模块 | 文件路径 | 作用 |
| --- | --- | --- |
| **Cloudflare Worker 服务端** | `worker/src/index.mjs`、`worker/src/core.mjs`、`worker/wrangler.toml` | 接收 MT5 推送、**0 延迟秒推 Telegram 会员频道**、并对公开接口 `/public-feed.json` **强制执行 60 分钟延迟过滤**（防前端 F12 白嫖） |
| **本机只读 Python 推送器** | `scripts/mt5_realtime_pusher.py` | 挂接本机已登录 MT5，分钟级同步完整已平仓账本、资金曲线净值点与脱敏活跃信号（含 `--dry-run` 预检） |
| **秒级只读 MQL5 监听 EA** | `mt5/DollyzoomSignalListener.mq5` | 挂载在 MT5 图表上，通过 `OnTradeTransaction` 毫秒级捕捉开仓 / 改止损止盈 / 平仓，并每 5 分钟上报一次净值心跳 |
| **前端自动轮询接入** | `src/lib/site.ts`、`src/lib/liveFeedClient.ts`、`src/components/OverviewApp.tsx`、`src/components/DelayedSignalFeed.tsx` | 配置 `LIVE_FEED_URL` 后每 60 秒自动静默刷新，接口异常时自动降级到静态 `/data/performance.json` |

---

## 安全底线（全程自动强制）

1. **绝不把任何密钥写进代码仓库**：`INGEST_SECRET`、`TELEGRAM_BOT_TOKEN`、`TELEGRAM_CHAT_ID` 仅通过 `wrangler secret put`、本机环境变量或 MT5 EA 参数面板在本地填写。
2. **绝不泄露账户敏感字段**：Worker、Python 推送器与前端解析器均内置黑名单，拦截 `password`、`login`、`server`、`accountNumber`、`positions`、`openPositions`、`orders`、`deals` 等字段；订单号经 SHA-256 哈希转为不可逆 `sig-xxxx`。
3. **MT5 端严格只读**：Python 脚本与 MQL5 EA 均**不调用任何下单或改单接口**，不会干扰原有自动化策略运行。

---

## 第一步：部署 Cloudflare Worker（约 5 分钟）

> 前提：拥有免费 Cloudflare 账号（`dollyzoom.top` 域名建议托管在 Cloudflare DNS，或直接使用 Cloudflare 分配的 `*.workers.dev` 子域名）。

1. 进入 `worker/` 目录并登录 Wrangler：
   ```powershell
   cd worker
   npx wrangler login
   ```
2. 创建 KV 命名空间（用于持久化账户快照与 Telegram 去重记录）：
   ```powershell
   npx wrangler kv namespace create SIGNALS_KV
   ```
   将终端返回的 `id` 填入 `worker/wrangler.toml` 的 `id = "..."` 中（KV ID 不是密钥，可安全提交）。
3. 生成一个高强度随机写入密钥（例如 32 字节十六进制），写入 Worker Secret（记住该密钥，后面本机推送器和 EA 会用到）：
   ```powershell
   npx wrangler secret put INGEST_SECRET
   ```
4. 部署 Worker：
   ```powershell
   npx wrangler deploy
   ```
5. 当前线上 Worker 地址已分配为 **`https://dollyzoom-signal-api.dollyzoom-desk.workers.dev`**（后续如果将 `dollyzoom.top` DNS 迁入 Cloudflare，也可以在 Workers & Pages → `dollyzoom-signal-api` → Settings → Domains & Routes 中额外绑定自定义域名 `api.dollyzoom.top`）。
6. 验证健康接口（无需密钥）：
   ```powershell
   curl https://dollyzoom-signal-api.dollyzoom-desk.workers.dev/health
   ```
   预期返回：`{"ok":true,"delayMinutes":60,"accountsStored":2,"telegramConfigured":false}`。

---

## 第二步：接入 Telegram 0 延迟会员频道推送（约 3 分钟）

1. 在 Telegram 中找到 `@BotFather`，发送 `/newbot` 创建一个机器人，拿到 **Bot Token**。
2. 创建一个**私密频道（Private Channel）**用于给付费会员发 0 延迟实时信号，把刚创建的机器人添加为该频道的 **管理员（Administrator，赋予 Post Messages 权限）**。
3. 在频道里随便发一条消息，然后在浏览器访问：
   `https://api.telegram.org/bot<你的BotToken>/getUpdates`
   找到 `"chat": {"id": -100xxxxxxxxxx}`（以 `-100` 开头的负数就是 `TELEGRAM_CHAT_ID`）。
4. 将两个值写入 Cloudflare Worker Secret（绝不写进 `wrangler.toml`）：
   ```powershell
   cd worker
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put TELEGRAM_CHAT_ID
   ```
5. 再次访问 `https://dollyzoom-signal-api.dollyzoom-desk.workers.dev/health`，确认 `"telegramConfigured": true`。

---

## 第三步：连接本机 MT5（两种方式可任选其一，或同时使用）

> **最佳组合**：用 **Python 推送器**完成首次历史平仓账本初始化 + 定时对账；用 **MQL5 监听 EA** 负责毫秒级实时开仓 / 改 SL·TP / 平仓事件推送与 5 分钟净值心跳。

### 方式 A：运行只读 Python 自动推送器（负责完整历史平仓 + 净值曲线）

1. 打开并登录你的 MT5 桌面端（无需在命令行写任何密码或服务器）。
2. 先干跑预检（只打印脱敏 JSON，不推送）：
   ```powershell
   python scripts/mt5_realtime_pusher.py `
     --i-understand-this-reads-the-open-terminal `
     --account-label "Demo 60171469" `
     --starting-balance 10000 `
     --starting-balance-time 2026-11-19T00:00:00Z `
     --include-active-signals `
     --dry-run
   ```
3. 在本机设置环境变量并开启每 60 秒自动推送（有变化才推送，无变化静默跳过；首次推送会自动种子化历史订单，**不会**向 Telegram 刷屏发送旧订单）：
   ```powershell
   $env:DOLLYZOOM_INGEST_URL = "https://dollyzoom-signal-api.dollyzoom-desk.workers.dev/api/ingest/snapshot"
   $env:DOLLYZOOM_INGEST_SECRET = "<你在第一步设置的 INGEST_SECRET>"

   python scripts/mt5_realtime_pusher.py `
     --i-understand-this-reads-the-open-terminal `
     --account-label "Demo 60171469" `
     --starting-balance 10000 `
     --starting-balance-time 2026-11-19T00:00:00Z `
     --include-active-signals `
     --equity-cache demo-60171469-equity.local.json `
     --interval 60
   ```
   *(所有 `*.local.json` 已被 `.gitignore` 忽略，不会被误提交。)*

### 方式 B：安装只读 MQL5 信号监听 EA（毫秒级捕捉开平仓 & 0 延迟发 Telegram）

1. 打开 MT5 → **工具（Tools）→ 选项（Options）→ EA 交易（Expert Advisors）**：
   - 勾选 **允许列出 URL 的 WebRequest（Allow WebRequest for listed URL）**；
   - 添加：`https://dollyzoom-signal-api.dollyzoom-desk.workers.dev`（或后续绑定的自定义域名）。
2. 将仓库中的 `mt5/DollyzoomSignalListener.mq5` 复制到 MT5 数据目录的 `MQL5/Experts/` 下，用 MetaEditor 编译（`F7`）。
3. 拖到任意一个图表上，在 EA 输入参数（Inputs）中本地填写：
   - `InpEndpointUrl`：`https://dollyzoom-signal-api.dollyzoom-desk.workers.dev/api/ingest/event`（已预填为默认值）
   - `InpIngestSecret`：第一步设置的 `INGEST_SECRET`
   - `InpAccountLabel`：`Demo 60171469`（多账户各自填对应标签即可）
   - `InpHeartbeatSeconds`：`300`（每 5 分钟上报一次权益曲线点）
4. 打开 MT5 顶部“算法交易”开关，在“专家（Experts）”日志栏看到 `Read-only listener active for Demo 60171469` 即生效。

---

## 第四步：在网站前端开启实时轮询

1. 在浏览器测试公开延迟接口：
   `https://dollyzoom-signal-api.dollyzoom-desk.workers.dev/public-feed.json`
   确认能看到账户数据，且最近 60 分钟内的新单已被服务端自动隐藏。
2. `src/lib/site.ts` 中的 `LIVE_FEED_URL` 已默认指向该公开延迟接口：
   ```ts
   export const LIVE_FEED_URL =
     "https://dollyzoom-signal-api.dollyzoom-desk.workers.dev/public-feed.json";
   ```
3. 顺手填入 `EXTERNAL_LINKS`（X 主页、Telegram 付费订阅链接、跟单入口），走 **PR → Squash and merge** 部署上线即可。

上线后，`dollyzoom.top` 顶部轨道卡片会自动显示 `AUTO-SYNC 60S` 徽章，访客无需刷新页面即可每 60 秒自动获取最新的“1 小时延迟信号流”、延迟活跃持仓信号（`Active delayed signals · Opened ≥ 60m ago`）与最新资金曲线。
