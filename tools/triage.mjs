import { api, arg } from './gh.mjs';

// 按标题关键词推断「应有哪些标签」。只补缺失的，不删任何已有标签。
// 已含某个 type/* 时，不再追加别的 type/*（避免同一 issue 被同时标成"投稿"和"创始行动"）。
const RULES = [
  [/Q\d+\b|Research Question/i, ['type/research-question']],
  [/\bA\d{2}\b|Founding Activity/i, ['type/founding-activity']],
  [/Research Task/i, ['type/research-task']],
  [/Submission\b|投稿/i, ['type/submission']],
  [/causal|因果/i, ['topic/causality']],
  [/quantum|量子/i, ['topic/quantum']],
  [/conscious|意识|主体/i, ['topic/consciousness']],
  [/cosmolog|宇宙/i, ['topic/cosmology']],
  [/governance|治理|计算|compute/i, ['topic/power-economy']],
  [/ontology|本体|topolog|三角/i, ['topic/ontology']],
  [/seminar|bibliograph|working group|工作组|研讨会|参考书目|论文|概念/i, ['topic/methodology']],
];

const apply = arg('--apply');
const r = await api('/issues?state=open&per_page=100');
if (r.status !== 200) {
  console.log('list failed: ' + r.status);
  process.exit(1);
}

let need = 0;
for (const it of r.body) {
  if (it.pull_request) continue;
  const have = new Set((it.labels || []).map((l) => l.name));

  const types = new Set();
  const topics = new Set();
  for (const [re, labels] of RULES) {
    if (!re.test(it.title)) continue;
    for (const l of labels) (l.startsWith('type/') ? types : topics).add(l);
  }

  const existingTypes = [...have].filter((l) => l.startsWith('type/'));
  const finalTypes = existingTypes.length ? [] : (types.size ? [...types] : ['type/meta']);

  const want = new Set([...finalTypes, ...topics, 'status/open-for-claim']);
  if (have.has('status/archived')) want.delete('status/open-for-claim');
  if ([...have].some((l) => l.startsWith('status/'))) want.delete('status/open-for-claim');

  const add = [...want].filter((l) => !have.has(l));
  if (!add.length) continue;

  need++;
  console.log(`#${it.number}  ${it.title.slice(0, 56)}`);
  console.log('    add: ' + add.join(', '));
  if (apply) {
    const w = await api(`/issues/${it.number}/labels`, {
      method: 'POST',
      body: JSON.stringify({ labels: add }),
    });
    console.log('    -> ' + w.status);
  }
}

console.log(apply
  ? `applied to ${need} issue(s). REMINDER: record this in LEDGER.md.`
  : `${need} issue(s) need labels. Dry run — add --apply to write.`);
