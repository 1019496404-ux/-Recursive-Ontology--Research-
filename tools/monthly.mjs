import fs from 'node:fs';
import { api, graphql, ROOT } from './gh.mjs';

// 用途：汇总某月的新增条目，生成草稿。
// 只汇总「原料」（链接 + 评论数），不代写「讨论的总结提炼」——那需要判断。
// 无新增时打印「无新增」，不生成空文件。

const ym = process.argv[2];
if (!/^\d{4}-\d{2}$/.test(ym || '')) {
  console.log('usage: node monthly.mjs YYYY-MM');
  process.exit(1);
}
const prefix = ym + '-';

const all = await api('/issues?state=all&per_page=100&sort=created&direction=desc');
if (all.status !== 200) {
  console.log('list failed: ' + all.status);
  process.exit(1);
}
const inMonth = all.body.filter((i) => (i.created_at || '').startsWith(prefix));
const issues = inMonth.filter((i) => !i.pull_request);
const prs = inMonth.filter((i) => i.pull_request);
const closedInMonth = all.body.filter(
  (i) => (i.closed_at || '').startsWith(prefix) && !(i.created_at || '').startsWith(prefix)
);

const g = await graphql(`query {
  repository(owner:"1019496404-ux", name:"-Recursive-Ontology--Research-") {
    discussions(first:50) {
      nodes { number title createdAt comments { totalCount } }
    }
  }
}`);
const discs = (g?.data?.repository?.discussions?.nodes ?? []).filter((d) =>
  (d.createdAt || '').startsWith(prefix)
);

const total = issues.length + prs.length + discs.length + closedInMonth.length;
if (!total) {
  console.log('无新增 / no additions in ' + ym);
  process.exit(0);
}

const lines = [];
lines.push(`# ${ym} 月记录草稿 / draft`);
lines.push('');
lines.push('> 由 tools/monthly.mjs 汇总原料。「讨论的总结提炼」需人工撰写，本文件不代写。');
lines.push('');
lines.push('## 新增 / New');
lines.push('');
lines.push(`开 issue ${issues.length} · PR ${prs.length} · 讨论 ${discs.length} · 本月关闭 ${closedInMonth.length}`);
lines.push('');
for (const i of issues) lines.push(`- #${i.number} ${i.title}（评论 ${i.comments}）`);
for (const p of prs) lines.push(`- PR #${p.number} ${p.title}`);
for (const d of discs) lines.push(`- Discussion #${d.number} ${d.title}（回复 ${d.comments.totalCount}）`);
for (const c of closedInMonth) lines.push(`- 关闭 #${c.number} ${c.title}`);
lines.push('');
lines.push('## 讨论总结（待写）/ Digest (to write)');
lines.push('');
lines.push('- ');
lines.push('');
lines.push('## 下月待观察 / Watch next month');
lines.push('');
lines.push('- ');

const file = ROOT + '/_draft-' + ym + '.md';
fs.writeFileSync(file, lines.join('\n'), 'utf8');
console.log('draft -> ' + file + `  (items=${total})`);
console.log('Fill the digest by hand, then commit as MONTHLY/' + ym + '.md');
