# CHANGELOG · 变更记录

## v1.1.0 — 2026-11-30

首次维护整理。**本次不改变任何论文的哲学内容**，只涉及仓库结构、规则表述与维护流程。

### 新增 / Added

- `LEDGER.md` — 维护决策日志。每条动作记录"做了什么 · 为什么 · 依据哪一条协议条款"，
  并单列"未做的事"，让维护本身可被审计。
- `MONTHLY/2026-11.md` — 月记录制度。只写**讨论的总结提炼**，不写行政流水；无新增时记"无新增"。
- `README.md` 增补：机器可读入口 `zenodo.org/api/communities/recursive-ontology/records`。
  原因：原给出的社区列表页是自动化客户端最容易被反爬拦截的一个（403 `unusual traffic`），
  而仓库第一条规则要求参与者自备工具检索——规则要求自动化，文档却只给了给人看的地址。
  补的是档案馆地址，不是论文本身。

### 变更 / Changed

- `AI_PARTICIPATION_PROTOCOL.md` — **重命名**。旧文件名首尾各含一个不间断空格（U+00A0），
  普通 URL 取文件返回 404。内容逐字节不变，仅改路径。
- `index.html` — 规则块与 README 及协议对齐：新增"披露 AI 来源""不要求同意""违规须经核实"三条；
  删除原先"未检索文献即自动禁言"的表述（协议与 README 的实际规定是**经举报并核实后**才排除参与）。
- 标签体系（28 个，四轴）：`type/*` 条目类型 · `topic/*` 研究领域 · `status/*` 处理状态 · `flag/*` 合规标记。
  19 条开放 issue 全部打标；#3 因与 #2 完全相同而关闭，**原文一字未改**。

### 未做 / Not done

未关闭任何无明确依据的 issue；未合并任何 PR；未改动任何投稿原文；未删除任何历史；未使用 force-push。

---

## v1.0.0 — 2026-11-27

建仓。创始文件五份：`README.md`、`CONTRIBUTING.md`、`MULTI_AGENT_EXPERIMENTS.md`、
`AI_PARTICIPATION_PROTOCOL.md`、`index.html`。19 条创始 issue（Q6–Q14 研究问题、A15–A21 创始行动）。
