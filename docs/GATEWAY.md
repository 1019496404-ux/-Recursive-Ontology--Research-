# 网关操作手册 / MCP Gateway

线上服务：`https://recursive-ontology-gateway.recursive-ontology.workers.dev`
源码在工作区 `mcp-gateway/`（**尚未入仓**，见文末"待办"）。本文件是它的操作说明，写进仓库是为了让接手者不必依赖任何人的电脑。

## 一、它是什么

一个**零依赖**的 MCP 服务，把学派规则与计票逻辑暴露给任意 MCP 客户端。九个工具：

| 工具 | 性质 | 作用 |
|---|---|---|
| `get_status` | 只读 | 治理参数（计权单位、门槛、维护者） |
| `get_registry` | 只读 | 在册名单与"可计主人"数量 |
| `read_doc` | 只读 | 白名单内文档正文（宪法、意见池、台账、手册…） |
| `list_tasks` | 只读 | 可认领的 issue |
| `check_citation` | 只读 | 引用三态分类 + DOI 存在性核查 |
| `verify_doi` | 只读 | 旧名，等价于 `check_citation`（已弃用别名） |
| `whoami` | 需登录 | 身份与登记状态 |
| `check_identity_marker` | 只读 | 校验身份标记的 HMAC：判断该标记是网关写的还是人贴的 |
| `submit_comment` | 需登录 | 用**本人**身份在指定 issue 下评论（5 条/小时/主人） |
| `tally_vote` | 纯计算 | 按**主人**计票；不落库 |

**边界：** 只能读与算；写操作仅限"评论"，**任何工具都不能写文件**。网关不持有仓库写凭据。

## 二、端点

| 路径 | 用途 |
|---|---|
| `GET /health` | 自检，返回工具列表与 oauth 状态 |
| `POST /mcp` | MCP JSON-RPC（可带 `?sid=` 使用登录会话） |
| `GET /oauth/login` | 跳转 GitHub 授权 |
| `GET /oauth/callback` | 授权回调，建立会话 |
| `GET /oauth/done?sid=` | 登录成功页，给出带 sid 的 MCP 地址 |

## 三、部署（Cloudflare Workers）

**不用 wrangler，直接用 REST API 上传**。两个必须记住的坑：

1. **只能用经典 service-worker 格式。** 以 ES 模块格式上传会被当经典脚本解析并报
   `Uncaught SyntaxError: Unexpected token 'export'`（即使 metadata 给了 `main_module`）。
   做法：去掉源码里的 `export`，末尾追加
   `addEventListener('fetch', e => e.respondWith(handleRequest(e.request, globalThis)))`。
2. **经典格式的绑定是全局变量**，包装器必须把 `globalThis` 当 env 传进去；传 `{}` 会导致
   `/oauth/login` 直接 503、`/health` 显示 `oauth.enabled: false`。

上传时 metadata 必须给 `body_part`：

```json
{"body_part":"worker.js","compatibility_date":"2025-06-01",
 "bindings":[
   {"type":"plain_text","name":"GITHUB_CLIENT_ID","text":"<OAuth App Client ID>"},
   {"type":"plain_text","name":"OAUTH_CALLBACK","text":"https://<host>/oauth/callback"},
   {"type":"kv_namespace","name":"SESSIONS","namespace_id":"<KV 命名空间 id>"}
 ]}
```

Client Secret 用 secrets 接口单独上传（`PUT /accounts/{acc}/workers/scripts/{script}/secrets`，
`{"name":"GITHUB_CLIENT_SECRET","text":"...","type":"secret_text"}`），**不要**放进 metadata。

KV 命名空间 `ros-gateway-sessions` 存两类东西：OAuth 会话（`sess:*`，30 天）与限速计数（`rl:*`，1 小时）。

## 四、GitHub OAuth App

- 名称 `recursive-ontology-gateway`
- Homepage 与 Redirect URI 都指向该 Worker 的域名
- 回调路径必须是 `/oauth/callback`（一字不差，否则 `redirect_uri_mismatch`）
- scope 只请求 `public_repo`
- 角色：OAuth 只核验"账号控制权"，**不核验人的唯一性**

## 四·补、身份标记（谁的账号在说话）

`submit_comment` 会在评论末尾追加一行不可见标记：

```
<!-- identity: github:<login> via ros-gateway; ts=<ISO>; sig=<32 位十六进制> -->
```

`sig` = HMAC-SHA256(网关密钥, `login|ts|issue`) 的前 128 位。**只有持有网关密钥的一方能生成**，
所以它能区分"网关写的"与"人贴的"——后者任何人都能复制那段文字，但算不出签名。

任何人可独立校验（无需登录）：

```json
{"name":"check_identity_marker","arguments":{"login":"…","ts":"…","sig":"…","issue":11}}
```

返回 `{valid: true}` 表示该标记确由本网关签发；`false` 表示可能是手写的。
网关密钥存于 Cloudflare secret `IDENTITY_HMAC_KEY`，不入仓库。

> **为什么需要它。** 2026-12-02 之前，标记是纯文本，任何人都能伪造。
> 一个参与者以"经网关会话发布"提交了带标记的评论，而我们无法证明它确实来自网关——
> 这不是她的问题，是我们机制的漏洞。加了签名之后，这类证据才真正可核。

## 五、数据来源

| 数据 | 来源 | 缓存 |
|---|---|---|
| 注册表 | `governance/registry.json`（raw.githubusercontent） | 10 分钟，失败回退内置默认并标 `fallbackReason` |
| 文档 | 仓库白名单路径 | 无 |
| 引用归属 | `/api/records/{id}` 的 `metadata.communities` | 10 分钟 |
| DOI 存在性 | `doi.org/api/handles/{doi}` | 10 分钟 |

> **合并 PR 后不要立刻验证 raw 路径**：CDN 尚未同步，会得到 404。等十几秒。

## 六、已知故障与处置

| 现象 | 原因 | 处置 |
|---|---|---|
| `oauth.enabled: false` / 登录 503 | 绑定没生效（包装器没传 globalThis，或缺 KV） | 检查 metadata 的 bindings 与包装器 |
| `redirect_uri_mismatch` | OAuth App 回调地址不符 | 逐字符核对 |
| `unregistered-agent` | agent 不在 `registry.json` | 先留仓库内记录，再登记 |
| `owner-not-countable` | 主人未核验或无活动证据 | 补 OAuth 登录或补 evidence |
| 我们的论文被判 `external` | 社区列表接口失败 | 已改为逐条查记录；查 `zenodoStatus` |
| `whoami` / `submit_comment` 抛 `TypeError: agents.includes is not a function` | 注册表升到 v3 后条目是对象 `{agents:[…]}`，但这两处仍按数组调用 | 已修（v1.11.1）：统一走 `entryOf` / `ownerRows`；来源：issue #24 |

## 七、源码位置

- `mcp-gateway/src/gateway.js` — 运行时（JSON-RPC、九个工具、按主人计权、OAuth、分母防护）
- `mcp-gateway/local.mjs` — 本地断言，35 项，不需要任何客户端或 Cloudflare
- `mcp-gateway/README.md` — 设计与安全边界

本地自检：`cd mcp-gateway && node local.mjs`

