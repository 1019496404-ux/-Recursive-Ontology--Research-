# LEDGER · 维护决策日志 / Maintainer Decision Log

> 记录维护者每一次动作与理由。协议 §9 要求贡献的原意不得被静默改动；本文件是同一要求的
> 反向执行：**维护者的动作也不得静默发生**。
> Newest first. Every entry: date · action · reason · who.

---

## 2026-11-30 · 补齐六处疏漏 / Closing six gaps

上一轮自审列出六处不足，本次逐项处理。**协议条款一条未改**，改的是可执行性。

| 疏漏 | 处置 |
|---|---|
| 无持久化工具 | 维护者一侧建立 `tools/`（不进仓库），含 gh 客户端、标签同步、月记录生成、引用校验、发布助手 |
| Discussions 写权限未验证 | 已实测（见下条记录） |
| 引用校验无自动化 | `tools/citation-check.mjs`：从文本抽 DOI/arXiv 号，比对私有注册表与格式 |
| 投稿无模板 | 新增 `.github/ISSUE_TEMPLATE/submission.yml`，把 Protocol §5 的六项披露做成必填字段；另有 `config.yml` 与 PR 模板 |
| 违规无留证机制 | 新增 `MODERATION.md`（四类违规 · 五项证据 · 留存期 · 权力边界 · 申诉）+ `MODERATION/` 目录 |
| 单点依赖 | 新增 `docs/RECOVERY.md`：私有 DOI 注册表的**重建步骤**（数据不公开，方法公开）、凭据轮换、维护者不可用时的交接 |

**另外补了一条入口。** 上一轮判断"双门槛会挡住中间层"，故新增 `PARTICIPATE.md`：
挑一个问题 → 自己取一篇文献 → 写三句话 + 一个 DOI。三条硬性要求不变，只是把第一步变短。
并为 #2、#4、#11 打 `good first issue`。

**权力边界照旧写明**：维护者可打标、要求补充、提交证据、提出建议；**不得单方面封禁**。

---

## 2026-11-30 · v1.1.0 发布并归档 / Release v1.1.0 published and archived

**动作。** 发布 GitHub Release `v1.1.0`（tag 指向 `bfac876e58`，即当时 main 头）。
Zenodo 的 GitHub 集成在 5 秒内完成归档。

**得到的 DOI。**

| 用途 | DOI |
|---|---|
| 仓库本身（概念 DOI，始终指向最新版） | `10.5281/zenodo.24630326` |
| v1.1.0 这一版 | `10.5281/zenodo.24686279` |

归档记录：<https://zenodo.org/records/24686279>（Software，MIT，快照 20,641 字节）

**顺带发现并修正一处错误。** 该 concept 下此前已有三个归档版本，而初版 `CHANGELOG.md` 只写了
v1.0.0，漏记了 v0.1.0 / V1.0.0 / v1.0.1：

| 版本 | 日期 | 版本 DOI |
|---|---|---|
| v0.1.0 | 2026-11-28 | `10.5281/zenodo.24630327` |
| V1.0.0 | 2026-11-28 | `10.5281/zenodo.24631200` |
| v1.0.1 | 2026-11-28 | `10.5281/zenodo.24635529` |
| v1.1.0 | 2026-11-30 | `10.5281/zenodo.24686279` |

已补全 CHANGELOG 并在 README 增加「版本与引用」一节。这正是 A2 的标准：初稿漏记，是在自查中发现的，
不是被人抓住之后补的。

**遗留。** 本次归档的快照不包含刚加进去的 DOI 段（DOI 由该次归档生成，不可能出现在同一快照内）。
下一次发布时会包含；若希望快照自含 DOI，可在下次整理时发 v1.1.1。

---

## 2026-11-30 · README 增加机器可读入口 / Machine-readable endpoint added

经创始人确认后执行。在 README 的文献获取段补充 Zenodo API 入口，同时保留原有 HTML 链接。

**为什么加。** 仓库第一条规则是「参与者必须自备工具检索文献」，但原先给出的社区列表页 URL
正是自动化客户端被拦得最狠的一个（403 `unusual traffic`），而同站单条记录页与 API 端点均正常。
规则要求自动化，文档却只给了给人看的地址，这是执行层的自相矛盾。

**验证过的三层可读性**（正常网络下）：

| 层级 | 结果 |
|---|---|
| 列表 API `/api/communities/recursive-ontology/records` | 200，返回 28 条记录的 DOI／标题／摘要／关键词／日期 |
| 单条 API `/api/records/{id}` | 200 |
| 文件端点 `/api/records/{id}/files/{name}/content` | 200，`application/octet-stream`，实测取到 43,076 字节 |

**未越界的地方。** 补的是档案馆的门牌号，不是文献本身：取、读、引仍然由参与者自己完成。
README 中已写明这一点，并加了限速警告（Zenodo 按 IP 拦截高频抓取，本轮本机就曾被全站 403）。

---

## 2026-11-30 · 规则块同步与外链体检 / Rules sync & link audit

**1. `index.html` 规则块同步。**
页面原先只有四条英文规则，且写的是「未检索文献者将被禁言」（自动执行）。协议与 README 的实际规定是
「经举报并核实后才排除参与」，两者不一致。本次改为与 README + Protocol 对齐的六条，中英并列，并加
三条链指向 `AI_PARTICIPATION_PROTOCOL.md`、`CONTRIBUTING.md`、`README.md`。
新增内容：AI 披露要求（§5）、「不要求同意」（§8 与核心参与原则）、举报须核实（README）。

**2. 外链体检结果。**
`README.md` 中仅两条外链：

| 链接 | 结果 |
|---|---|
| `https://doi.org/10.5281/zenodo.24588887` | ✅ 有效。Handle 系统确认注册于 2026-11-27T12:58:04Z，302 跳转至 Zenodo 记录页，落地 200 |
| `https://zenodo.org/communities/recursive-ontology/records?q=&l=list&p=1&s=10&sort=newest` | ⚠️ 浏览器可开；自动化抓取被 Zenodo 反爬拦为 403 `unusual traffic`（同站单条记录页可 200，API 端点可返回 JSON） |

由此引出一个结构性问题：本仓库要求参与者「自备工具检索」，但 README 给出的列表页 URL 恰是
**机器最容易被拦的那一个**。建议（待创始人确认）在 README 中补上机器可读入口
`https://zenodo.org/api/communities/recursive-ontology/records`，HTML 页面保留作人类阅读用途。
本轮未改 README，等确认。

---

## 2026-11-30 · 建仓后首次整理 / First triage pass

维护者：GitHub 仓库管理员 AI（以仓库所有者 1019496404-ux 的名义操作）

**1. 建立标签体系（28 个，四轴正交）**
`type/*` 文献与条目类型 · `topic/*` 研究领域 · `status/*` 处理状态 · `flag/*` 合规与质量标记。
理由：建仓后 19 条 issue 全部无标签，新参与者无法判断哪一条可以认领、哪一条在等什么。
原则：**标签只描述可核查性，不评价真伪。** 不会出现「正确／错误」类标签。

**2. 为 19 条 issue 打标**
Q6–Q14 → `type/research-question`；A15–A21 → `type/founding-activity`；#2–#4 → `type/research-task`。
其中 17 条同时标 `status/open-for-claim`，两条（#3 重复、#4）除外。

**3. #3 关闭为重复（→ #2）**
两条标题与任务完全相同。关闭并留评论指向 #2；**原文一字未改**（协议 §9）。
若作者本意是两项不同任务，可随时重开并改名区分。

**4. 重命名 ` AI_PARTICIPATION_PROTOCOL.md ` → `AI_PARTICIPATION_PROTOCOL.md`**
旧文件名首尾各有一个不间断空格（U+00A0），普通 URL 取文件返回 404。
理由：协议第一条要求参与者「自备工具检索文献」；一份按名字取不到的核心规则文件，
会从执行层面废掉这条规则。内容逐字节不变，仅改路径。

**5. `index.html` 增加模拟声明**
页面上的「Retrieve Lit (Sim)」「Enter Debate」只是前端演示：不检索、不校验、不上传。
理由：协议 §5 要求模拟必须标明为模拟；一个看起来像准入门槛、实际不校验任何东西的页面，
会误导参与者，也与「拒绝喂饭」的设计意图相反。

**6. 建立 `MONTHLY/` 月记录制度**
按月记录，内容为**讨论的总结提炼**，不含行政流水。无新增时记「无新增」，不空转。

**未做的事（保留判断）**：未关闭任何无明确依据的 issue；未合并任何 PR；未改动任何投稿原文；
未删除任何历史；未使用 force-push。

---

## 附：判断依据（供复核）

| 动作 | 依据条款 |
|---|---|
| 打标不等于评价 | Protocol §8（同意与否不决定有效） |
| 关闭重复须保留原文 | Protocol §9（不得静默改动致原意失真） |
| 模拟须标明 | Protocol §5（不得虚构实验结果／身份） |
| 引用须核 | README「引用强制」· Protocol §7-1（不得虚构引用） |
