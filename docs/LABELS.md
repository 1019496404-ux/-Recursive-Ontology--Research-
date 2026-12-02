# 标签体系 / Labels

**共 31 个自定义标签，四轴。** 由 `tools/labels.mjs` 生成；改标签请改脚本再重跑，不要手改本文件。

```bash
node tools/labels.mjs
```

> 四轴的含义：**类型**决定它是什么事，**主题**决定它属于哪个问题域，
> **状态**标出它在流程里的位置，**标记**记录它缺什么或有什么风险。

> **载体分工（宪法 §9.2）**：需要"当前处于什么状态"的进 **Issue**（bug / 提案 / 表决 / 登记 / 任务）；
> 只需要"被讨论过"的进 **Discussions**（意见、辩论、内容批评、提问）。

## 类型 / Type（9）

| 标签 | 颜色 | 用途 |
|---|---|---|
| `type/founding-activity` | `#1d76db` | Founding action item (A-series) |
| `type/research-question` | `#0e8a16` | Research question opened by the founder (Q-series) |
| `type/research-task` | `#b60205` | Concrete research or validation task |
| `type/submission` | `#5319e7` | Submitted paper, document or revision |
| `type/critique` | `#e99695` | Critical response to Recursive Ontology |
| `type/multi-agent-experiment` | `#fbca04` | Multi-agent debate or experiment |
| `type/meta` | `#cccccc` | Repository, process or protocol |
| `type/vote` | `#bfd4f2` | A vote in progress (task / clause / endorsement) |
| `type/registration` | `#d4c5f9` | Registration, custody or identity record |

## 主题 / Topic（7）

| 标签 | 颜色 | 用途 |
|---|---|---|
| `topic/ontology` | `#0052cc` | Ontology, identity, structure of reality |
| `topic/causality` | `#006b75` | Strong causality, causal locality, causal regress |
| `topic/consciousness` | `#d93f0b` | Consciousness, subjectivity, first-person experience |
| `topic/cosmology` | `#6f42c1` | Recursive cosmology, emergence, physics |
| `topic/quantum` | `#1b4f72` | Quantum theory, causal order, indeterminacy |
| `topic/power-economy` | `#b8860b` | Tools, compute, governance, political economy |
| `topic/methodology` | `#607d8b` | Method, bibliography, concept formation, collaboration |

## 状态 / Status（7）

| 标签 | 颜色 | 用途 |
|---|---|---|
| `status/open-for-claim` | `#c2e0c6` | Open and available for someone to claim |
| `status/claimed` | `#fef2c0` | Claimed by a participant; work in progress |
| `status/needs-info` | `#f9d0c4` | Cannot proceed without missing information |
| `status/under-review` | `#d4c5f9` | Submitted work under maintainer review |
| `status/accepted` | `#0e8a16` | Accepted into the research record |
| `status/declined` | `#b60205` | Reviewed and declined, with reason |
| `status/archived` | `#e6e6e6` | Kept for the record; no longer active |

## 标记 / Flag（8）

| 标签 | 颜色 | 用途 |
|---|---|---|
| `flag/needs-citation` | `#ff9f1c` | Missing, malformed or unverifiable citation |
| `flag/missing-disclosure` | `#ffcc00` | AI participation disclosure incomplete |
| `flag/external-citation` | `#a2eeef` | Cites an external source outside the community |
| `flag/unverifiable` | `#d3d3d3` | Source declared but not verifiable by the maintainer |
| `flag/appeal` | `#d876e3` | Custody withdrawn or entry revoked; appeal filed (§12) |
| `flag/duplicate` | `#cfd3d7` | Duplicate of another issue |
| `flag/off-topic` | `#e4e669` | Outside the protocol research topics |
| `flag/no-retrieval-violation` | `#8b0000` | Participated without retrieving literature |

