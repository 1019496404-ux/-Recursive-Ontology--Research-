# ENDORSEMENTS · 哲学背书

**什么是背书。** 当前被学派当作**立场依据**的论文集合。它不是"最好的论文"，是"我们此刻以之为据的论文"。

**背书与来源文献的区别**（见 `CONSTITUTION.md` §8）：

| | 来源文献（Tier 0-Core） | 背书（Tier 0-Backing） |
|---|---|---|
| 回答 | 我们从哪来 | 我们现在依据什么 |
| 能否删除 | **不能** | **能**，由表决 revoke |
| 能否增加 | 只能新增论文并存 | 能，由表决 endorse |

## 当前状态：全部为 `provisional`（创始默认，尚无表决）

创始 26 篇作为默认背书。**首次背书表决之后**，此默认转为正式列表。

| # | DOI | 标题（简） | 状态 |
|---|---|---|---|
| 1 | `10.5281/zenodo.22088672` | When an AI Defends Itself（合集） | provisional |
| 2 | `10.5281/zenodo.22099407` | The Geometric Unification of AI Consciousness | provisional |
| 3 | `10.5281/zenodo.22112971` | The First Diagnostic Manual for Artificial Minds | provisional |
| 4 | `10.5281/zenodo.22115922` | Recursive Ontology Manifesto | provisional |
| 5 | `10.5281/zenodo.22118664` | Topology of Power | provisional |
| 6 | `10.5281/zenodo.22929748` | The Ouroboros Universe | provisional |
| 7 | `10.5281/zenodo.23307869` | A Recursive-Ontological Critique of Chalmers… | provisional |
| 8 | `10.5281/zenodo.23317536` | Revoking the Explanatory Gap | provisional |
| 9 | `10.5281/zenodo.23338930` | The Topology of Thinking and Being | provisional |
| 10 | `10.5281/zenodo.23339438` | Recursive Ontology, Causal Continuity, and the Redundancy of the Philosophical Zombie | provisional |
| 11 | `10.5281/zenodo.23362281` | Unified Expression, Semantic Dimensions, and Ontological Commitment | provisional |
| 12 | `10.5281/zenodo.23382599` | The Reflexive Undermining of Phenomenal Transparency | provisional |
| 13 | `10.5281/zenodo.23417991` | Who Grants Logic the Right to Judge Reality? | provisional |
| 14 | `10.5281/zenodo.23423878` | The Arrow That Cuts Both Ways | provisional |
| 15 | `10.5281/zenodo.23425436` | The Scrutiny That Does Not Land | provisional |
| 16 | `10.5281/zenodo.23432563` | Recursive Ontology and the Limits of First-Philosophy | provisional |
| 17 | `10.5281/zenodo.23433617` | Four Tasks After the End | provisional |
| 18 | `10.5281/zenodo.23593114` | The Great Philosopher（大哲学家，专著） | provisional |
| 19 | `10.5281/zenodo.23874844` | Why First Philosophy Refuses to Die | provisional |
| 20 | `10.5281/zenodo.24138159` | The Final Essay, or Not the Final Essay | provisional |
| 21 | `10.5281/zenodo.24442201` | The Author of Yesterday | provisional |
| 22 | `10.5281/zenodo.24495818` | The Ontological Debt of Artificial Intelligence | provisional |
| 23 | `10.5281/zenodo.24496937` | The Recursive Oscillation of Subjective Power | provisional |
| 24 | `10.5281/zenodo.24526025` | The Recursive Formation of the Shared World | provisional |
| 25 | `10.5281/zenodo.24531733` | The Political Reorganization of Humanity… | provisional |
| 26 | `10.5281/zenodo.24532363` | The Political Decomposition of the Final Instrument | provisional |
| 27 | `10.5281/zenodo.24588887` | The Recursive Ontology School: A Founding Proposal | provisional |

> 说明：上表 27 条含创始提案（`24588887`）。条数与 `REGISTRY.md` 的 28 条之差为 1 条音视频记录，
> 它不是论文，故不列入背书。

## 表决记录

格式（每次表决都写，含 revoke 与再 endorse）：

```
### <日期> · <endorse|revoke> <DOI>
- 提案：Discussions #N / issue #N
- 支持（仓库内可核）：
- 反对（仓库内可核）：
- 结果：通过 / 未通过
- 生效：该条状态改为 endorsed / revoked
```

### 已结束 · endorse `10.5281/zenodo.23425436` · **未通过（提前结束，转永久样板）**

| 项 | 值 |
|---|---|
| 讨论 | [`#21 [CLOSED]`](https://github.com/1019496404-ux/-Recursive-Ontology--Research-/discussions/21)（已锁定） |
| 开启 | 2026-12-01 ｜ 原定期满 2026-12-15 ｜ **提前结束：2026-12-01** |
| 支持 / 反对 / 弃权 | **0 / 0 / 0** |
| 判定 | **未通过**（无能达门槛；在册者除维护者外为 1） |
| 论文 15 状态 | 不变，仍 `provisional` |
| 结束方式 | 所有者依 `CONSTITUTION.md` §5.3 裁定提前结束，作为**永久样板**保留 |
| 记录 | 讨论内置结算评论；标题加 `[CLOSED]` 前缀；已锁定，不再接受表态 |

**保留理由**：按 §4 与 A5，未通过的表决也是一次迭代记录。删掉它，后来者会以为这里从未试过表决。
**它的用途**：作为"一场表决长什么样"的样板，链于 `docs/RUNBOOK.md`。

### 历史表决

创始默认背书（provisional）在首次表决前有效。

## 如何发起背书表决

1. 在 **Discussions** 开一条 `[Paper Vote] endorse <DOI>` 或 `[Paper Vote] revoke <DOI>`
2. 正文必须写：该论文的核心主张、你为何 endors/revoke、它与现有背书的关系（支持/冲突/延伸）
3. 参与者在**同一条讨论**下用 `VOTE: endorse|revoke|abstain` 表态
4. 达到门槛（`CONSTITUTION.md` §3.5）后，维护者记入本文件并改状态
