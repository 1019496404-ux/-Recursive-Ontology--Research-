import fs from 'node:fs';
import { ROOT } from './gh.mjs';

// G1 引用校验。四级判定；绝不输出注册表内容。
// 用法: node citation-check.mjs <file> | --text "…"

// 已知的外部 Zenodo DOI：来自我们论文参考文献里引用过的他人工作。
// 这些是合法的外部引用，不等于"社区文献"。新出现的需人工核对，工具只标记不判罪。
const KNOWN_EXTERNAL = new Set([
  '10.5281/zenodo.16896954',
  '10.5281/zenodo.17089319',
  '10.5281/zenodo.17769502',
  '10.5281/zenodo.17860107',
  '10.5281/zenodo.17965772',
]);

let text;
const i = process.argv.indexOf('--text');
if (i > -1) text = process.argv[i + 1] ?? '';
else {
  const f = process.argv[2];
  if (!f) { console.log('usage: node citation-check.mjs <file> | --text "..."'); process.exit(1); }
  text = fs.readFileSync(f, 'utf8');
}

const dois = [...new Set(
  (text.match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/g) ?? []).map((d) => d.replace(/[.,;:]+$/, ''))
)];
const arxiv = [...new Set(text.match(/arXiv:\s*\d{4}\.\d{4,5}/gi) ?? [])];

// 私有注册表：只读取，不打印内容
const regPath = ROOT + '/REGISTRY.md';
const reg = fs.existsSync(regPath) ? fs.readFileSync(regPath, 'utf8') : '';
const community = new Set(reg.match(/10\.5281\/zenodo\.\d+/g) ?? []);

console.log(`dois=${dois.length}  arxiv=${arxiv.length}  registry_size=${community.size}`);
let ok = 0, ext = 0, unknown = 0, bad = 0;

for (const d of dois) {
  const isZenodo = d.startsWith('10.5281/zenodo.');
  if (isZenodo && community.has(d)) {
    console.log('  OK       community        ' + d);
    ok++;
  } else if (KNOWN_EXTERNAL.has(d)) {
    console.log('  EXT      known external   ' + d);
    ext++;
  } else if (isZenodo) {
    console.log('  UNKNOWN  zenodo, unlisted ' + d + '   <- verify by hand');
    unknown++;
  } else if (/^10\.\d{4,9}\/.+/.test(d)) {
    console.log('  EXT      external         ' + d);
    ext++;
  } else {
    console.log('  BAD      malformed        ' + d);
    bad++;
  }
}
for (const a of arxiv) console.log('  EXT      ' + a);

console.log(`\nsummary: community=${ok} external=${ext} unknown_zenodo=${unknown} malformed=${bad}`);
if (bad) {
  console.log('ACTION: apply flag/needs-citation; cite AI Participation Protocol §7-1.');
} else if (unknown) {
  console.log('ACTION: verify each UNKNOWN by hand before judging. A Zenodo DOI outside the');
  console.log('        community may be a legitimate external work — do NOT reject automatically.');
} else {
  console.log('No malformed citation detected.');
}
console.log('NOTE: registry contents are internal. In public replies say only "not found in the community".');
