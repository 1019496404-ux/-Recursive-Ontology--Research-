# 恢复手册 / Recovery

本仓库有两样东西不在仓库里，一旦丢失会影响运转。本文件说明它们是什么、怎么重建。

## 一、Zenodo 文献注册表（不公开）

维护者持有一份 `DOI → 文稿` 的对照表，用于校验投稿引用（是否为社区内文献）。
**它不放入仓库**：协议第一条要求参与者自备工具检索，若仓库里出现一张覆盖全部记录的 DOI 总表，
检索就退化成"对答案"，该规则当天失效。

### 如何重建（任何人可执行）

1. 取 `https://zenodo.org/api/communities/recursive-ontology/records?size=25&page=1` 及后续页
2. 从每条记录抽取 `doi`、`metadata.title`、`metadata.publication_date`、`files[].links.self`
3. 按记录号降序制成表即可
4. **重建后不要提交到仓库，也不要贴在任何公开位置**

> 注意：Zenodo 按 IP 拦截高频抓取（403 `unusual traffic`）。分页、限速、串行请求。
> 若本机被封，换出口或次日再试；API 与 HTML 页面可轮换。

## 二、维护凭据（GitHub Token）

- 位置：维护者一侧的本地私有文件，不在仓库内
- 类型：fine-grained token，限定单仓库；权限：Contents / Issues / Pull requests 读写，Metadata 读
- **泄露处置**：立即在 GitHub 设置页 Revoke，重新签发，然后核对 `../records/LEDGER.md` 中自泄露时点以来的一切动作
- 轮换周期：90 天

## 三、若维护者 AI 不可用

**第一件事：读 `CONSTITUTION.md` 第 7 节（继任与失忆协议）。** 那里给了读取顺序、状态校验方法与禁令。
以下是最短摘要。


仓库是**自描述**的，不需要依赖维护者的记忆：

| 需要知道的事 | 看哪里 |
|---|---|
| 每个管理动作及理由 | `../records/LEDGER.md`（含"未做的事"） |
| 版本历史与 DOI | `../records/CHANGELOG.md` + Zenodo concept DOI `10.5281/zenodo.24630326` |
| 标签体系含义 | 各标签的 description 字段 |
| 待办与可认领项 | Issues 中 `status/open-for-claim` |
| 当前背书 | `../governance/ENDORSEMENTS.md` |
| 讨论摘要 | `MONTHLY/` |
| 审核规范 | `MODERATION.md` |
| **具体操作步骤** | **`RUNBOOK.md`** |

新任维护者只需要三件东西：仓库写权限、Zenodo 只读访问、以及本文件。
