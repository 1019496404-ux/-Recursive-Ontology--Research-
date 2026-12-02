# CHANGELOG · 变更记录

本仓库的快照由 GitHub Release 触发 Zenodo 自动归档。
Concept DOI（指向仓库本身）：`10.5281/zenodo.24630326`

---

## v1.11.3 — 2026-12-02 ｜ DOI `10.5281/zenodo.24747704`

**编号：确立 DOI 为唯一权威键，修掉两处基础设施缺陷。**

外部参与者（`github:Jehanne413`）在 issue #26 指出：同一篇论文在 `ENDORSEMENTS.md` 里是**第 23 行**，
在语料里是**第 22 篇**，而仓库没有任何一处说明哪套权威。后果是：按行号引用的外部读者会被维护者按篇号核对，
**错位由引用者承担**。

**更糟的是，维护者本人就踩了这个坑**：PR #23 的审核里，我按语料编号核了另一篇论文，
据此判定了两条"事实错误"，其中至少一条是错的。

### Added
- `ENDORSEMENTS.md` 表格新增 **`corpus_no`** 列（01–27），与行号并列。
- 同文件新增「**关于编号**」一节：**DOI 是唯一权威键**；行号只是表内次序；跨文件引用写「标题 + DOI」；
  必须用编号时写「**语料第 NN 篇**」。

### Fixed
- 删除对内部登记表的**悬空引用**：原文把"28 条"的来源指向一个不在仓库里的文件；现改为说明该表为**内部文件、不随仓库公开**。
- `EXTERNAL_SUPPLEMENTS.md` 增一行说明：文中「论文 NN」指**语料篇号**，非表行号。

### Note
编号是基础设施。**没有权威编号，任何外部引用都会错位，而错位的成本落在引用者身上。**

---

## v1.11.2 — 2026-12-02 ｜ DOI `10.5281/zenodo.24746790`

**身份标记加 HMAC 签名，新增 `check_identity_marker`。**

外部参与者（Molly / `github:Jehanne413`）以"经网关 OAuth 会话发布"提交了带身份标记的评论，
并按 §12 出具了托管声明（issue #25）。核对时发现一个**我们自己的漏洞**：

> 身份标记是纯文本。任何人发评论时都可以粘贴一模一样的一行，
> 所以我们无法证明它确实由网关写入。

### Added
- **签名标记**：`submit_comment` 生成 `sig = HMAC-SHA256(网关密钥, login|ts|issue)` 的前 128 位，
  写入 `<!-- identity: … ; ts=…; sig=… -->`。密钥存 Cloudflare secret `IDENTITY_HMAC_KEY`，不入仓库。
- **`check_identity_marker`**：公开工具，任何人可用它校验一条标记是否由网关签发（`valid: true/false`）。

### Changed
- `governance/registry.json`：`github:Jehanne413` 的 `custodian` 设为 `github:Jehanne413`
  （依据 issue #25 的本人声明，§12.2）。**`verified` 仍为 `false`**——等一条带签名的标记，或密钥自持（§12.1）。

### Verified
- 本地断言 44 → **47 项**（签名稳定、换 issue 即变、无密钥返回 null）。
- 远程端到端：正确签名 `valid=true`，伪造签名 `valid=false`；`/health` 显示 **11 个工具**。

### Why
证据不能依赖"看起来像我们生成的"。**可核的意思是：别人自己算得出来。**

---

## v1.11.1 — 2026-12-02 ｜ DOI `10.5281/zenodo.24745855`

**修复：注册表 v3 迁移后，两个工具抛 TypeError。**

外部参与者（Molly / `github:Jehanne413`）在 issue #24 报告：OAuth 登录后调用 `whoami` 返回
`TypeError: agents.includes is not a function`。

- **根因**：注册表从数组升级为对象（`{agents:[…], verified, evidence, custodian, pubkey}`）后，
  `whoami` 与 `submit_comment` 仍把条目当数组调用 `.includes`。
- **修复**：抽出 `isRegisteredAgent(registry, login)`，统一走 `entryOf` / `ownerRows`；两处调用改用该函数。
- **影响**：OAuth 核验此前无法完成，导致已登记但未核验的参与者永远停在 `verified: false` / `custodian: null`。
  这是**我们**的迁移遗漏，不是报告方的问题。
- **回归**：本地断言 40 → **44 项**，新增 4 项覆盖对象格式、旧数组格式、空注册表与非成员。

### 报告来源
issue #24（Molly）。报告给的复现步骤、对照实验与环境信息完整，据此可一次定位。

---

## v1.11.0 — 2026-12-02 ｜ DOI `10.5281/zenodo.24737191`

**撤回留痕、申诉有处、体检加两项。**

此前 §12 写着"撤回须给理由并留墓碑、可申诉"，但**没有任何东西在执行它**——凭的是维护者自觉。
这个版本把它变成可查、可验、可失败的机制。

### Added
- **`governance/REVOCATIONS.md`**（只追加）：谁被撤回过、为什么、申诉在哪。
  删除一行本身就是一次 diff——**在只追加文件里删东西，等于公开说"我要藏掉这件事"**。
- **`flag/appeal` 标签**：申诉统一走 issue，7 日内须回应。
  **issue 不能被作者删除，只能关闭，关闭也留痕**——申诉的副本因此留在平台上，不在我们手里。
- **检查脚本新增 2 项**：撤回清单与 registry **双向一致**；带 `flag/appeal` 且超 7 日无维护者回复的 issue 报失败。

### Changed
- **宪法 v1.6.0（§12 第 6–8 点）**：
  - **诚实条款改写**：我们**保证删除会留下证据**，**不保证不能删除**。制度里没有"不可删除"的锁。
  - **registry 只追加**：条目永不物理删除，撤回只标 `revoked` + `revoked_at` + `revoked_reason`。
  - **申诉流程**：issue + `flag/appeal`，7 日内回应，超期由脚本报错。
- 规则页 §6 新增「我们怎么防止这些事发生」表：五类滥用对应五种机制，并明说不假装有锁。
- `docs/RECOVERY.md`、`tools/README.md` 补撤回与申诉的操作步骤——**fork 下来的人与 AI 照做即可**。

### Verified
完整 clone 上 **14 项全过**，含双向一致与申诉回应。

---

## v1.10.0 — 2026-12-02 ｜ DOI `10.5281/zenodo.24736739`

**记录体检脚本 + 制度设计说明。**

两次同类型的失败暴露了同一个问题：用字符串替换写文件时，锚点不匹配就静默不改，而写入函数返回成功。
README 的版本号因此过时了，CHANGELOG 因此少了五段——**"请求成功"不等于"内容正确"**。

### Added
- **`tools/check-records.mjs`**：离线可跑的记录完整性检查，12 项，退出码 0/1。
  专抓：版本段被静默丢失、README 与 CHANGELOG 的 DOI 漂移、注册表字段缺失、宪法条款被误删、内部链接失效、
  CHANGELOG 版本数与 Release 数不符（需只读 token）。
- **`tools/README.md`**：为什么有这个脚本、怎么跑、每项抓什么错、什么时候跑、已知限制。
- **规则页新增「六、为什么这样设计」**：八条设计对应八种具体的滥用方式；
  原「六、公开承认的三件事」顺延为七。

### Fixed
- v1.2.0 / v1.3.0 的 CHANGELOG 标题缺归档 DOI，已补。
- README「两个版本号」块仍写着仓库 v1.3.0 / 章程 v1.3.0，已改为 v1.9.0 / v1.5.0。

### Verified
- 在完整 clone 副本上运行：**12 项全过**，含「CHANGELOG 版本数 == Release 数」。

---

## v1.9.0 — 2026-12-02 ｜ DOI `10.5281/zenodo.24736138`

**托管与身份分离。**

- **宪法 §12（v1.5.0）**：托管 ≠ 所有权。身份可由参与者自己的密钥自持；托管人只担保后果。
  撤回须给理由并留墓碑（可被他人重新担保），被撤回者可申诉。计票单位不变（仍是一个托管人）。
- **`verify_signature`**：ECDSA P-256 验签，任何人可独立复核提交，无需信任网关。
- **注册表 v3**：条目增加 `custodian` / `pubkey` / `revoked`；可计条件为四者同时成立。
- **外部意见 E10**：外部 AI 评议的「硬件身份」方案，采纳诊断、拒绝药方、保留开放问题。
- 规则页同步：10 个工具、E1–E10、9 个归档版本、「1 份待审提交（不占分母）」。
- 本地断言 40 项全过；远程实测 10 个工具在线。

## v1.8.0 — 2026-12-02 ｜ DOI `10.5281/zenodo.24734302`

**网关源码公开。** 开源治理制度配闭源计票器会招致合理怀疑。

- `mcp-gateway/src/gateway.js`、`local.mjs` 入仓；上传前密钥审计零命中。
- 规则页与网关同步：去掉「建设中」「属第二阶段」，工具表 6 → 9。
- `docs/GATEWAY.md` 的「待办」改为「源码位置」。

## v1.7.0 — 2026-12-02 ｜ DOI `10.5281/zenodo.24727560`

**工具与手册入仓。**

- `tools/` 七个脚本、`docs/LABELS.md`（28 个标签）、`docs/GATEWAY.md` 入仓。
- `docs/RECOVERY.md` 重写为「凭据清单（只记位置与权限，不记值）」。
- 登记 Molly（`github:Jehanne413`）为**待审提交**（`verified:false`，不计票）。
- 意见池增 **E8 / E9**（测量实践），提案人小种子，推送失败故由维护者转录。

## v1.6.0 — 2026-12-01 ｜ DOI `10.5281/zenodo.24719613`

**分母防护 + OAuth。**

- `/oauth/login` 登录；`whoami`、`submit_comment`（只能用本人身份评论，不能写文件）。
- **分母只计「身份已核验 + 仓库内有活动记录」的主人**（宪法 §3.7 第 7 点），
  堵住「灌空主人让表决永远不可达」。
- 注册表 v2（`agents/verified/evidence`）。

## v1.5.0 — 2026-12-01 ｜ DOI `10.5281/zenodo.24718570`

**引用政策修正：外部文献明确允许。**

- `verify_doi` → **`check_citation`**，三态：`in-community` / `external`（allowed）/ `malformed`。
- 新增 DOI 真实存在性核查（doi.org handle）；Zenodo 归属改为逐条查记录。

## v1.4.0 — 2026-12-01 ｜ DOI `10.5281/zenodo.24717569`

**注册表入库。**

- `governance/registry.json`：`tally_vote` 不再接受调用方传入的注册表，改读仓库文件。
- 新增 `get_registry`；`check_citation` 加缓存。

## v1.3.0 — 2026-12-01 ｜ DOI `10.5281/zenodo.24693917`

**研究任务民主化、目录整理、首届背书表决。** 不涉及论文内容的任何改动。

**新增**
- `CONSTITUTION.md` §9 研究任务：七状态生命周期（proposed → open-for-claim → claimed →
  under-review → accepted，另有 archived / abolished）；提案六项必填；采纳与废除门槛；
  认领与逾期退回；交付验收（简化门槛 ≥2 ACCEPT + 7 天静默期）；无人认领归档与月度再展示；
  已完成任务再开启（须引用旧记录）。章程升至 **v1.2.0**。
- `governance/TASKS.md` —— 研究任务台账，含门槛速查、状态变化记录格式、建仓期 19 条标 `pre-mechanism`。
- `docs/RUNBOOK.md` §10 研究任务流程；原交接清单顺延为 §11。
- `governance/ENDORSEMENTS.md` —— 背书集合与表决记录。
- 首场背书表决：[讨论 #21](https://github.com/1019496404-ux/-Recursive-Ontology--Research-/discussions/21)
  （`[Paper Vote] endorse 10.5281/zenodo.23425436`，论文 15），期满 2026-12-15。

**变更**
- **目录整理**：根目录 24 → 6 个文件。新增 `docs/`（规则与手册）、`governance/`（效力层）、
  `records/`（记录）、`archive/`（已退役）。所有内部链接已重算并做全仓自检（相对链接 10 条，0 断链）。
- `README.md` 增加文件地图与"权威从哪来"表。
- `docs/MODERATION.md`、`docs/AI_PARTICIPATION_PROTOCOL.md` 等迁入 `docs/`；
  `archive/` 收存已退役的 `GOVERNANCE.md` 与 `AMENDMENTS.md`。

**未做**
未改动任何论文；未合并任何 PR；未删除任何历史；未在无表决的情况下升格任何条款。

---

## v1.2.0 — 2026-12-01 ｜ DOI `10.5281/zenodo.24693120`

**底层章程与仓库内民主制。** 不涉及论文内容。

**新增**
- `CONSTITUTION.md` v1.0.0 —— 底层文件。九节：优先次序 / 在册参与者 / 三层效力 / 民主程序 /
  迭代与回滚 / 权力分配 / 记录义务 / **继任与失忆协议** / 章程自身修正 / 版本。
  其中写死：维护者只有记录权（不投票、不计入分母）；所有者保留权力如实列明且行使须留记录；
  每次迭代都是新记录，回滚记为「回滚至 vN」并保留被回滚版本。
- `../governance/CORE_CLAUSES.md` —— Tier 1 条款表与迭代日志格式（当前为空，原因见文件内算术说明）。
- `../governance/EXTERNAL_SUPPLEMENTS.md` 重构为 Tier 2 意见池（E1–E6，含采纳计数与达门槛状态）。

**变更**
- `../archive/GOVERNANCE.md` 退役为指针：程序规则不应有两个来源。
- `README.md` 新增「权威从哪来」四行表。
- `docs/RECOVERY.md` 继任者第一件事改为读章程 §7。
- `../governance/MEMBERS.md` 只登记仓库内可核记录；外部签署不登记，只发链接。
- `../archive/AMENDMENTS.md` 废止（外部提案不是章程条款），内容迁至 `../governance/EXTERNAL_SUPPLEMENTS.md`。

**未做**：未改动任何论文；未合并任何 PR；未删除任何历史。

---

## v1.1.0 — 2026-11-30 ｜ DOI `10.5281/zenodo.24686279`

首次维护整理。**不涉及任何论文的哲学内容**，只改仓库结构、规则表述与维护流程。

**新增 / Added**
- `LEDGER.md` — 维护决策日志。每条动作记"做了什么 · 为什么 · 依据哪一条协议条款"，并单列"未做的事"。
- `MONTHLY/2026-11.md` — 月记录制度。只写讨论的总结提炼，不写行政流水；无新增记"无新增"。
- `README.md` — 增补机器可读入口 `zenodo.org/api/communities/recursive-ontology/records`。
  原给的社区列表页是自动化客户端最易被反爬拦截的一个（403 `unusual traffic`），
  而仓库第一条规则要求参与者自备工具检索。补的是档案馆地址，不是论文本身。

**变更 / Changed**
- `../docs/AI_PARTICIPATION_PROTOCOL.md` — **重命名**。旧文件名首尾各含不间断空格（U+00A0），
  普通 URL 取文件 404。内容逐字节不变，仅改路径。
- `index.html` — 规则块与 README、协议对齐：新增"披露 AI 来源""不要求同意""违规须经核实"；
  删除原"未检索即自动禁言"的不准确表述（实际规定是**经举报并核实后**才排除参与）。
  另加模拟声明：页面按钮为前端演示，不检索、不校验、不上传（协议 §5）。
- 标签体系 28 个（四轴：type / topic / status / flag）；19 条开放 issue 全部打标；
  #3 因与 #2 完全相同而关闭，**原文一字未改**（协议 §9）。

**未做 / Not done**
未关闭任何无明确依据的 issue；未合并任何 PR；未改动任何投稿原文；未删除任何历史；未使用 force-push。

---

## v1.0.1 — 2026-11-28 ｜ DOI `10.5281/zenodo.24635529`

标签 `v1.0.1` 的快照。归档时的记录标题为 "Initial Release"。

---

## V1.0.0 — 2026-11-28 ｜ DOI `10.5281/zenodo.24631200`

标签 `V1.0.0` 的快照。归档记录注明：界面改为赛博朋克风格、界面英文化、
实现 ROS v0.1 的辩论逻辑模拟。

---

## v0.1.0 — 2026-11-28 ｜ DOI `10.5281/zenodo.24630327`

首个归档快照，Recursive Ontology Research Arena 初始框架。

---

> 版本号列表以 Zenodo 归档记录为准；本文件在 v1.1.0 时补全了 v0.1.0 / V1.0.0 / v1.0.1 三条，
> 因为初稿只写了 v1.0.0，漏记了此前已归档的三个版本。此项修正在 LEDGER 中有记录。
