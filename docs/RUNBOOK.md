# RUNBOOK · 维护操作手册

> **读者**：下一任维护者（人或 AI），或失忆后的现任维护者。
> **目标**：不需要问任何人，照着做就能让仓库继续运转。
> **前置**：先读 `CONSTITUTION.md`（程序法）。本手册只讲"怎么做"，不讲"为什么可以"。

---

## 0. 前置条件

| 项 | 位置 / 值 |
|---|---|
| GitHub token | 本机 `.secrets/github_token.txt`（fine-grained，单仓库，90 天轮换） |
| Node | DSH 自带：`C:\Users\10194\.dsh\dsh-runtimes\dsh-next-primary-runtime\dependencies\node\bin\node.exe` |
| 工具 | 本机 `tools/`（不进仓库）：`gh.mjs` `labels.mjs` `triage.mjs` `monthly.mjs` `citation-check.mjs` `release.mjs` |
| 私有注册表 | 本机 `REGISTRY.md`（**绝不提交、绝不公开**；重建方法见 `docs/RECOVERY.md`） |
| Zenodo | 无 API token。归档由 GitHub Release 自动触发；查询靠公开 API |

**每次动手前**：`node tools/triage.mjs`（只读）确认状态，不要凭记忆。

---

## 1. 日常巡检（每周一次，10 分钟）

1. `node tools/triage.mjs` —— 有无未打标签的 issue
2. `GET /issues?state=open` —— 有无新提交需要 `status/under-review`
3. Discussions 有无新提案（分类 `Ideas`）或表决（分类 `Polls`）
4. 有无期满未计票的表决（**最容易被忘记的一步**）
5. 若有变更：写 `../records/LEDGER.md` 一条

---

## 2. 开一场背书表决（Paper Vote）

**触发**：任何人提出「应以某论文为背书」，或维护者巡检出到期候选。

### 步骤

1. **确认论文存在**：`citation-check.mjs` 跑一遍该 DOI，确认属社区文献（或已知外部）
2. **在 Discussions → 分类 `Polls` 开帖**（GraphQL，见下），标题严格为：
   ```
   [Paper Vote] endorse 10.5281/zenodo.<id>
   [Paper Vote] revoke  10.5281/zenodo.<id>
   ```
3. **正文必须含五节**（缺一节即不合规，退回重写）：
   - 一、这篇论文主张什么（用自己的话，不抄摘要）
   - 二、为什么提议它
   - 三、**与现有背书的关系**（支持 / 冲突 / 延伸）——冲突必须写明，不许隐瞒
   - 四、如何表决（`VOTE:` 格式、`relation:` 声明、"仓库外表态不计"）
   - 五、期限与通过条件，以及**当前在册人数与能否达标的如实说明**
4. **期限**：开帖日 + 14 天（UTC 23:59），可续一次 7 天
5. 在 `../governance/ENDORSEMENTS.md` 的"表决记录"预登记一行：`进行中`，写明讨论编号与期限

### 样板（照抄这一份）

一场完整的表决长什么样，看 [讨论 #21](https://github.com/1019496404-ux/-Recursive-Ontology--Research-/discussions/21)：
六节正文、`VOTE:` 格式、主动写明与论文 08 的冲突、以及如实写在提案里的"本场不可能通过"。
它已结束（未通过）并锁定，是**流程样板**，不是成功案例。

### GraphQL 开帖模板

```js
mutation($input: CreateDiscussionInput!) {
  createDiscussion(input: $input) { discussion { number url } }
}
// variables.input = { repositoryId, categoryId, title, body }
// repositoryId 与 categoryId 先用 query 取（见 tools 中的示例）
```

---

## 3. 开一场条款表决（Proposal）

同 §2，但：

- 分类用 `Ideas`（**GraphQL 无法创建 Discussions 分类**，只能由所有者在网页端建；
  若所有者已建 `Proposals` 分类，改用它）
- 标题：`[Proposal] <升格|修改|回滚> <E#|C#>`
- 正文必须含：条款原文、理由、相对现状的改动、提案人

---

## 4. 期满计票（核心步骤，最容易出错）

### 4.1 收集表态

- 逐条读该讨论下**所有**回复
- 只取最后一版表态（同一人多次改票，以最后一次为准；**但每次改票的时间与内容都要记**）
- 丢弃：仓库外表态、格式不合规、期满后才到
- 来源可以是 issue 评论或讨论回复——**两者都算"仓库内"**

### 4.2 计票工作表

```
讨论/issue:        #N
期满时间:          YYYY-MM-DD 23:59Z
在册参与者（除维护者）N = ____
支持:    @a @b @c      （= __ 人）
反对:    @d
弃权:    @e
改票记录: @b 于 <时间> 由 reject 改为 adopt
合规筛查: 剔除 __ 条（原因：...）
```

### 4.3 判定

四条全满足才算通过：**支持 ≥3 ／ 支持 > N/2 ／ 全部在仓库内且合规 ／ 所有者未否决**

### 4.4 登记

- 写入 `../governance/ENDORSEMENTS.md`（背书）或 `../governance/CORE_CLAUSES.md`（条款）
- 背书状态：`provisional` → `endorsed` / `revoked`
- **未通过也要写**：写"未通过"与原因。**空着不写是最坏的记录方式。**
- 在 `../records/LEDGER.md` 记一条

---

### 4.5 收尾（投票结束后必做四件）

**Discussions 没有标签系统**（标签只属于 issue/PR）。所以"这场已经结束"不能靠标签表达，
只能靠下面四件事，缺一件就会有人往已结束的场子里投票：

1. **结算评论**：在讨论内发一条，写清 支持/反对/弃权、判定、依据、以及"本场已结束，请勿表态"
2. **改标题加前缀** `[CLOSED]`。改名前把**原标题抄进结算评论**（A5：不能留空白）
3. **锁定**（关键）：

   ```
   mutation($input: LockLockableInput!) { lockLockable(input: $input) { clientMutationId } }
   // input 只传 { lockableId }
   ```

   ⚠️ **不能传 `lockReason`**：Discussions 会报
   `You cannot specify a reason when locking a discussion.`，且 `lockLockable` 返回 null、
   `locked` 仍为 false。只传 `lockableId` 才成功。（issue/PR 可以带 reason，Discussions 不行。）
   锁定后 `locked: true`，任何人都无法再评论——**这才是真正的"别叫人去投票"**。
4. **台账更新**：`../governance/ENDORSEMENTS.md` 或 `../governance/TASKS.md` 改状态，写结果与原因

**若锁定失败**（权限或接口变更）：退回"标题前缀 + 结算评论 + 正文顶部加 `> ⚠️ 本场已结束` 横幅"，
并在 LEDGER 记一条"锁定未成功，原因如下"。

**再开一场的规矩**：旧的不复活，新的另起一行，并在正文引用旧场次作为先例。

---

## 5. 发布与归档（产生 DOI）

**触发**：决定把当前 main 固化为一个版本。

1. `../records/CHANGELOG.md` 加一节（版本号 + 日期 + 增删改 + **未做的事**）
2. `node tools/release.mjs vX.Y.Z --publish`
3. 约 5 秒～5 分钟后查：
   ```
   https://zenodo.org/api/records?q=%22Recursive-Ontology--Research-%22&size=1&sort=newest
   ```
4. 取两个 DOI：`doi`（版本）与 `conceptdoi`（概念，永远指向最新）
5. 写回：`README.md`「版本与引用」→ 版本 DOI；`../records/LEDGER.md` 记一条
6. 注意：**本次归档的快照不含刚写入的 DOI**（DOI 由该次归档产生）。下次发布自然带上。

---

## 6. 月记录

- 触发：每月 1 日（**需有人工或定时任务唤起**，本仓库无调度器）
- `node tools/monthly.mjs YYYY-MM` → 生成草稿
- 手写"讨论的总结提炼"（工具不代写），无新增则写**「无新增」**
- 提交为 `MONTHLY/YYYY-MM.md`

---

## 7. 违规处理

按 `MODERATION.md`：四类违规、五项证据、留存期、申诉。

**红线**：维护者可打标、要求补充、提交证据、提出建议；**不得单方面封禁**。

---

## 8. 标签维护

- `node tools/labels.mjs` —— 幂等补齐 28 个标签
- 原则：标签**只描述可核查性，不评价真伪**

---

## 9. 已知故障与坑（都踩过）

| 现象 | 原因 | 处置 |
|---|---|---|
| `403 unusual traffic`（Zenodo） | 按 IP 拦截高频抓取 | 换出口、降速、次日再试；API 与网页可轮换 |
| `You can only comment on the same post once every 30 minutes` | 同帖 30 分钟限制 | 等窗口，或改在不同父评论下 |
| `You have already replied to this comment` | 一条评论只能被回复一次 | 换父级（回复自己的回复），或另开顶层 |
| 文件名 `\u00A0` 导致 404 | 文件名含不间断空格 | 用 git blob API 按 sha 取，或改名（已修） |
| GraphQL `CreateDiscussionCategoryInput isn't defined` | **API 不支持建分类** | 由所有者在网页端手动创建，或复用现有分类 |
| Zenodo 归档迟迟不出现 | 集成有时延 | 等 5 分钟再查；仍无则检查仓库是否已启用集成 |
| token 失效 | 90 天到期或被撤销 | 重新签发，核对 `LEDGER` 自失效以来的动作 |

---

## 10. 研究任务流程（提案 → 采纳 → 认领 → 验收 → 废除/归档/再开启）

依据：`CONSTITUTION.md` §9；台账：`governance/TASKS.md`。

### 10.1 收到一条 `[Task Proposal]`

1. 检查**六项必填**（问题陈述 / 可交付物 / 验收标准 / 周期与所需能力 / 与背书的关系 / 提案人与 relation）
2. 缺项 → 回帖列缺哪几项，**不进表决**
3. 齐备 → 在帖内回一条"已受理，期满 <日期>"，并记入台账 `proposed`

### 10.2 计票（同 §4 流程）

门槛：支持 ≥3 + 在册（除维护者）过半 + 全仓库内 + 所有者未否决；期限 14 天。

通过后**三处锚点**（缺一不算固定）：
1. 建 issue，标 `type/research-task` + `status/open-for-claim`
2. 台账分配 `T-NNN` 并填齐提案讨论链接、采纳日
3. `records/LEDGER.md` 记一条

### 10.3 认领

- 无需表决。issue 下声明 + **自报期限（≤90 天）**
- 维护者：改 `status/claimed`，台账填认领人与期限
- **逾期未交付**：状态退回 `open-for-claim`，台账注明"逾期退回"，允许原认领人再说一次理由

### 10.4 验收（简化门槛）

- 交付物贴 issue；先做合规检查（引用 / 披露 / 不虚构）
- 收 `ACCEPT` / `OBJECT` 表态：**≥2 名在册 ACCEPT 且 7 天静默期无在册 OBJECT** → 通过
- 通过：`status/accepted`，台账填交付物链接与结论位置
- **若成果改变背书，须另走 §8.3**，验收不自动改变立场
- 未通过：退回 `claimed` 并说明缺什么；**同一任务最多退回两次**，第三次须重新提案

### 10.5 废除 / 归档 / 再开启

| 动作 | 怎么触发 | 维护者做什么 |
|---|---|---|
| 废除 | `[Task Vote] abolish T-NNN` 过门槛 | 状态 `abolished`，**台账保留**，记理由与日期 |
| 无人认领归档 | 采纳 90 天无人认领 | 状态 `archived`，标 `unclaimed` |
| 归档后再认领 | 有人在 issue 说"我认领" | **无需表决**，直接 `claimed` |
| 已完成再开启 | `[Task Reopen] T-NNN` 过门槛 | 状态回 `open-for-claim`，台账新增"第 N 次开启"并链回旧行，**原记录不删** |
| 月度再展示 | 每月写月记录时 | 把 `archived(unclaimed)` 列进 `MONTHLY/` 的"可再认领"一节 |

### 10.6 记什么

每次状态变化写进台账：编号、时间、旧→新、触发方式、依据链接。**未通过的表决也要写。**

---

## 11. 交接检查清单（新维护者上任逐项打勾）

- [ ] 能读 `.secrets/github_token.txt`，且 `GET /user` 返回正确账号
- [ ] 能列出 22+ 个仓库文件
- [ ] 读过 `CONSTITUTION.md`，知道维护者**不投票**
- [ ] 知道 `REGISTRY.md` 在**本机**、**不提交**
- [ ] 跑通 `tools/triage.mjs`（只读）
- [ ] 找到 `../records/LEDGER.md` 最新 3 条，说得出上一任最后做了什么
- [ ] 知道当前在册人数（除维护者）与 Tier 1 是否可达
- [ ] 能复述"仓库外表态不计入"这条
