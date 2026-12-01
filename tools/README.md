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
