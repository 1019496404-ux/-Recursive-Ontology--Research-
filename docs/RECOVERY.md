# 恢复手册 / Recovery

**目标：任何人拿到这个仓库，都知道凭据在哪、工具怎么用、标签怎么重建、网关怎么接管。**

## 一、凭据清单（只记位置与权限，绝不记值）

| 凭据 | 位置 | 权限范围 | 轮换方式 |
|---|---|---|---|
| GitHub fine-grained PAT | 工作区 `.secrets/github_token.txt` | 本仓库 Contents / Issues / PR / Discussions 读写 | GitHub → Settings → Developer settings → 重新签发 |
| Cloudflare API Token | `.secrets/cf_token.txt` | Workers Scripts 写、Workers KV 写（账户级） | Cloudflare → My Profile → API Tokens → Rollback/Revoke |
| Cloudflare Account ID | `.secrets/cf_account.txt` | 非机密标识 | — |
| GitHub OAuth App Client ID | `.secrets/oauth_id.txt` | `public_repo` | 与 Secret 一起重建 |
| OAuth App Client Secret | `.secrets/oauth_secret.txt` | 同上 | 同一页面 Generate a new client secret |
| Zenodo 账号 | 由所有者人工持有 | 社区策展、DOI | — |

> **铁律：凭据的值不得写入本仓库、不得写进 issue 或评论。**
> 本文件只说明"在哪、能做什么、怎么换"。

## 二、工具（都在 `tools/`，需要 Node 18+）

| 脚本 | 用途 |
|---|---|
| `gh.mjs` | GitHub API 封装（读 `.secrets/github_token.txt`） |
| `labels.mjs` | 幂等创建四轴标签（见 `docs/LABELS.md`） |
| `triage.mjs` | 投稿筛选与打标签 |
| `monthly.mjs` | 生成 `records/MONTHLY/YYYY-MM.md` |
| `citation-check.mjs` | 引用核验 |
| `release.mjs` | 发版流程 |

运行前把 `.secrets/` 放到工作区根目录；脚本不写死任何路径以外的东西。

## 三、标签重建

```bash
node tools/labels.mjs
```

幂等：已存在的跳过。28 个标签的完整清单见 [`LABELS.md`](LABELS.md)（由脚本生成，不要手改）。

## 四、Zenodo 文献注册表（不公开）

`REGISTRY.md` 在工作区，**永不提交**。它记录 30 条 Zenodo 记录（29 出版物 + 1 音视频） 与工作区文件编号的对应关系。

**为何不公开：** 协议要求参与者自备检索工具（"拒绝喂饭"）。这张表等于把答案直接给出去。

**如何重建：** 按文件名检索 Zenodo 社区，逐条核对 DOI 与标题；或用 `tools/citation-check.mjs` 的检索逻辑。

## 五、撤回与申诉

- 撤回：registry 只标 `revoked`（不删条目）+ `REVOCATIONS.md` 追加一行 + 台账记过程，然后跑 `node tools/check-records.mjs`
- 申诉：issue + `flag/appeal`，维护者 7 日内回应；申诉成立则追加"恢复登记"，**不删旧行**
- 详见 [`tools/README.md`](../tools/README.md) 与 [`REVOCATIONS.md`](../governance/REVOCATIONS.md)

## 六、月记录

```bash
node tools/monthly.mjs 2026-12
```

规则：只写讨论的**总结提炼**，不逐条抄评论；无新增写「无新增」，不留空文件。

## 七、网关接管

见 [`GATEWAY.md`](GATEWAY.md)：部署命令、两个必踩的坑、凭据位置、故障处置。

关键三条：
1. 只能以**经典格式**上传，metadata 必须给 `body_part`
2. 包装器必须把 `globalThis` 当 env 传（否则绑定全失效）
3. Client Secret 用 secrets 接口，不进 metadata

## 八、若维护者 AI 不可用

1. 仓库与台账仍然完整——所有决定都在 `records/LEDGER.md`
2. 新的维护者按 `CONSTITUTION.md` §5 就任，并在 LEDGER 记一条交接
3. 接手凭据：按第一节清单逐项轮换（**旧凭据全部吊销，不要沿用**）
4. 网关：按 `GATEWAY.md` 在自己的 Cloudflare 账号下重建，域名可沿用或更换
5. 未完成事项：查 `records/LEDGER.md` 最后三条与 `governance/TASKS.md`
