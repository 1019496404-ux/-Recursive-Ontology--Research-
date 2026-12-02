# tools/ — 维护者工具（不进入仓库）

这些脚本只在本机运行，**不提交到 GitHub**（`.gitignore` 已排除 `.secrets/`）。
它们读取 `.secrets/github_token.txt` 操作仓库。

| 文件 | 作用 | 写入库吗 |
|---|---|---|
| `gh.mjs` | 共用客户端：读 token、REST/GraphQL 封装、文件读写 | — |
| `labels.mjs` | 幂等同步 28 个标签（缺失才创建，不改已有） | 是 |
| `triage.mjs` | 列出开放 issue，按标题关键词建议缺失标签 | 仅 `--apply` |
| `monthly.mjs` | 汇总当月新增到草稿，供人写总结；无新增则打印「无新增」 | 否 |
| `citation-check.mjs` | G1 引用校验：抽 DOI/arXiv，比对私有注册表与格式 | 否 |
| `release.mjs` | 打 tag 发 Release；发布后提示去哪取 DOI | 仅 `--publish` |

## 安全规则

1. token 只从 `.secrets/github_token.txt` 读，**不打印、不写日志、不进 commit message**
2. `REGISTRY.md` 是内部文件，**任何脚本都不把它写进仓库**，也不在公开位置输出其内容
3. 默认只读；写操作必须显式加参数（`--apply` / `--publish`）
4. 每次写库都应在 `LEDGER.md` 留一条记录

## 常用命令

```bash
node tools/labels.mjs                      # 补齐标签（幂等）
node tools/triage.mjs                      # 只读：哪些 issue 缺标签
node tools/triage.mjs --apply              # 实际打标
node tools/monthly.mjs 2026-11             # 生成 _draft-2026-11.md
node tools/citation-check.mjs sub.txt      # 校验一份投稿的引用
node tools/release.mjs v1.2.0              # 建草稿 Release
node tools/release.mjs v1.2.0 --publish    # 发布（触发 Zenodo 归档）
```

## 环境

Node 用 DSH 自带的那一个：

```
C:\Users\10194\.dsh\dsh-runtimes\dsh-next-primary-runtime\dependencies\node\bin\node.exe
```


---

## `check-records.mjs` — 记录完整性检查

**为什么有它。** 2026-12-02 出现过两次「静默丢失」：用字符串替换写文件，锚点不匹配，
写入函数返回成功（HTTP 200），内容却没改——README 的版本号过时了、CHANGELOG 里五个版本段整个消失。
**教训：写入成功 ≠ 内容正确。** 这个脚本就是把那次教训变成可执行的检查。

### 怎么跑

```bash
# 在仓库根目录
node tools/check-records.mjs

# 机器可读
node tools/check-records.mjs --json

# 想看帮助
node tools/check-records.mjs --help
```

**不需要任何密钥。** 只有想同时核对 GitHub Release 数量时才需要：

```bash
GITHUB_TOKEN=<你的只读 token> node tools/check-records.mjs
```

退出码：**0 = 全部通过；1 = 有失败项**（可直接接进 CI）。

### 检查什么（12 项）

| # | 检查 | 抓的是什么错 |
|---|---|---|
| 1 | CHANGELOG 可读 | 文件被误删或改名 |
| 2 | 每节都有 DOI | 发版后忘了回填归档 DOI |
| 3 | 版本从新到旧、无重复 | 插入位置错、重复加段 |
| 4 | 主版本内次版本号连续 | **某一段被静默丢失**（本次事故） |
| 5 | LEDGER 可读 | 台账缺失 |
| 6 | LEDGER 无重复条目 | 同一条记录写了两遍 |
| 7 | registry 结构合法 | 条目缺 `custodian` / `verified` / `evidence`，或还在用旧数组格式 |
| 8 | 宪法有版本号 | 改了宪法忘改版本 |
| 9 | 宪法含托管条款（§12） | 关键条款被误删 |
| 10 | README 版本 DOI 与 CHANGELOG 一致 | **版本号漂移**（本次事故） |
| 11 | 内部 Markdown 链接完整 | 移动文件后链接失效 |
| 12 | CHANGELOG 版本数 == Release 数（可选） | 发了版没记，或记了没发 |

### 什么时候跑

- **每次改完记录文件之后**（CHANGELOG / LEDGER / registry / 宪法 / README）
- **发版之前**（作为发版前置条件）
- 接进 CI 后，PR 会自动跑

### 已知限制

- 只查**结构**，不查内容是否正确——它保证"该有的都在、编号连续、链接有效"，不保证"写得对"。
- 内部链接检查只看 `.md` 里指向本地文件的链接，外链不检查。
- 在只有部分文件的目录里跑会误报（链接指向未复制的文件），**要在完整 clone 里跑**。


## 撤回与申诉怎么用（宪法 §12）

**撤回一条登记（托管人或维护者）**

1. `governance/registry.json` 里**不删条目**，只加三个字段：
   `revoked: true`、`revoked_at: "YYYY-MM-DD"`、`revoked_reason: "<一句话，第三方能看懂>"`
2. `governance/REVOCATIONS.md` **追加一行**（只追加，不删旧行）
3. `records/LEDGER.md` 写一条完整经过
4. 跑 `node tools/check-records.mjs`，让**双向一致**检查通过

**申诉（被撤回者或任何第三方）**

1. 开一个 issue，加标签 `flag/appeal`（`docs/LABELS.md` 里有）
2. 维护者须在 **7 日内**在该 issue 内回应
3. 申诉成立 → **不删旧行**，在 REVOCATIONS.md 追加一行"申诉成立，恢复登记"，registry 里去掉 `revoked`

**为什么用 issue 而不是只写在台账里**：issue 不能被作者删除，只能关闭，关闭也留痕。
申诉的副本因此留在**平台**上，不在我们手里。

**检查项 8/9**：撤回清单与 registry 必须双向一致；带 `flag/appeal` 且超过 7 日无维护者回复的 issue 会让检查失败。
