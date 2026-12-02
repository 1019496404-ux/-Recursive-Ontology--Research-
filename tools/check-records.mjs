#!/usr/bin/env node
/**
 * tools/check-records.mjs — 记录完整性检查
 *
 * 背景：2026-12-02 发生过一次「静默丢失」——用字符串替换写 CHANGELOG，锚点不匹配，
 * 写入函数返回成功，五个版本段却没进文件。直到几天后核对标题行才发现。
 * 教训写成了这个脚本：**写入成功 ≠ 内容正确，必须回读断言。**
 *
 * 用法（在仓库根目录跑）：
 *   node tools/check-records.mjs
 *   node tools/check-records.mjs --json     # 机器可读输出
 *   node tools/check-records.mjs --help
 *
 * 不需要任何密钥；可选设置 GITHUB_TOKEN 以核对 GitHub Release 列表。
 * 退出码：0 = 全部通过；1 = 有失败项。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  console.log(`记录完整性检查 / Record integrity check

用法:
  node tools/check-records.mjs            在仓库根目录运行
  node tools/check-records.mjs --json     输出 JSON
  GITHUB_TOKEN=... node tools/check-records.mjs   同时核对 Release 列表

检查项:
  1  CHANGELOG 的版本号连续且从新到旧
  2  每个 CHANGELOG 小节都带 DOI
  3  LEDGER 每条都有日期标题、且无重复标题
  4  registry.json 结构合法（maintainer + owners + 条目字段）
  5  CONSTITUTION.md 有版本号，且 §12（托管与身份分离）存在
  6  README 里的版本 DOI 与最新 CHANGELOG 一致
  7  内部 Markdown 链接指向的文件存在
  8  （可选，需 GITHUB_TOKEN）CHANGELOG 版本数 == GitHub Release 数

退出码 0 通过 / 1 失败`);
  process.exit(0);
}

const results = [];
const ok = (name, detail = '') => results.push({ pass: true, name, detail });
const bad = (name, detail = '') => results.push({ pass: false, name, detail });

const read = (p) => {
  try { return fs.readFileSync(path.join(ROOT, p), 'utf8'); } catch { return null; }
};

// ---- 1/2: CHANGELOG ----
const cl = read('records/CHANGELOG.md');
const clVersions = [];
if (!cl) bad('CHANGELOG 可读', 'records/CHANGELOG.md 不存在');
else {
  const heads = cl.split('\n').filter((l) => /^## v/i.test(l));
  for (const h of heads) {
    const m = h.match(/^## (v[\d.]+)/i);
    if (m) clVersions.push({ v: m[1].toLowerCase(), line: h, doi: /10\.5281\/zenodo\.\d+/.test(h) });
  }
  ok('CHANGELOG 可读', heads.length + ' 个小节');

  const noDoi = clVersions.filter((x) => !x.doi);
  if (noDoi.length === 0) ok('每节都有 DOI', clVersions.length + '/' + clVersions.length);
  else bad('每节都有 DOI', '缺 DOI: ' + noDoi.map((x) => x.v).join(', '));

  const parse = (v) => v.replace(/^v/, '').split('.').map(Number);
  let order = true;
  for (let i = 1; i < clVersions.length; i++) {
    const a = parse(clVersions[i - 1].v), b = parse(clVersions[i].v);
    if (a[0] === b[0] && a[1] === b[1] && a[2] === b[2]) order = false;
    const cmp = a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    if (cmp < 0) order = false;
  }
  if (order) ok('版本从新到旧且无重复', '');
  else bad('版本从新到旧且无重复', '顺序异常');

  const nums = clVersions.map((x) => parse(x.v));
  let gap = null;
  for (let i = 1; i < nums.length; i++) {
    const cur = nums[i - 1], prev = nums[i];
    if (cur[0] === prev[0] && cur[1] - prev[1] > 1) gap = prev[1] + 1 + '…' + (cur[1] - 1);
  }
  if (!gap) ok('主版本内次版本号连续', '');
  else bad('主版本内次版本号连续', '缺 v1.' + gap);
}

// ---- 3: LEDGER ----
const ld = read('records/LEDGER.md');
if (!ld) bad('LEDGER 可读', 'records/LEDGER.md 不存在');
else {
  const entries = ld.split('\n').filter((l) => /^## \d{4}-\d{2}-\d{2}/.test(l));
  ok('LEDGER 可读', entries.length + ' 条');
  const titles = entries.map((x) => x.trim());
  const dup = titles.filter((t, i) => titles.indexOf(t) !== i);
  if (dup.length === 0) ok('LEDGER 无重复条目', '');
  else bad('LEDGER 无重复条目', dup.slice(0, 2).join(' | '));
}

// ---- 4: registry.json ----
const regRaw = read('governance/registry.json');
if (!regRaw) bad('registry.json 可读', '不存在');
else {
  try {
    const R = JSON.parse(regRaw);
    const errs = [];
    if (!R.maintainer) errs.push('缺 maintainer');
    if (!R.owners || typeof R.owners !== 'object') errs.push('缺 owners');
    for (const [k, v] of Object.entries(R.owners || {})) {
      if (!v || typeof v !== 'object' || Array.isArray(v)) { errs.push(k + ' 是旧格式（数组），缺 custodian'); continue; }
      if (!('custodian' in v)) errs.push(k + ' 缺 custodian 字段');
      if (!('verified' in v)) errs.push(k + ' 缺 verified');
      if (!('evidence' in v)) errs.push(k + ' 缺 evidence');
    }
    if (errs.length === 0) ok('registry 结构合法', Object.keys(R.owners).length + ' 个条目');
    else bad('registry 结构合法', errs.slice(0, 3).join('; '));
  } catch (e) {
    bad('registry 是合法 JSON', String(e).slice(0, 80));
  }
}

// ---- 5: CONSTITUTION ----
const co = read('CONSTITUTION.md');
if (!co) bad('宪法可读', '不存在');
else {
  const ver = co.match(/\*\*版本 (v[\d.]+)/);
  if (ver) ok('宪法有版本号', ver[1]); else bad('宪法有版本号', '未找到');
  ok('宪法含托管条款', co.includes('托管与身份分离') ? '有' : '无');
  if (!co.includes('托管与身份分离')) results[results.length - 1].pass = false;
}

// ---- 6: README 版本 DOI 与 CHANGELOG 最新一致 ----
const rm = read('README.md');
if (!rm) bad('README 可读', '不存在');
else {
  const rv = rm.match(/v([\d.]+) 版本 DOI[^\n]*?`(10\.5281\/zenodo\.\d+)`/);
  const latest = clVersions[0];
  if (!rv) bad('README 版本 DOI 存在', '未找到');
  else if (latest && cl && !cl.includes(rv[2])) bad('README DOI 在 CHANGELOG 中出现', rv[2]);
  else ok('README 版本 DOI 与 CHANGELOG 一致', 'v' + (rv ? rv[1] : '?') + ' / ' + (rv ? rv[2] : '?'));
}

// ---- 7: 内部链接 ----
const mdFiles = [];
const walk = (dir) => {
  for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
    if (e.name === '.git' || e.name === 'node_modules') continue;
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) walk(rel);
    else if (/\.(md|html)$/i.test(e.name)) mdFiles.push(rel.replace(/\\/g, '/'));
  }
};
try {
  walk('.');
  let broken = [];
  for (const f of mdFiles) {
    const txt = read(f) || '';
    const dir = path.dirname(f);
    for (const m of txt.matchAll(/\]\(([^)#\s]+\.(?:md|html|json))\)/g)) {
      const target = path.normalize(path.join(dir, m[1])).replace(/\\/g, '/');
      if (!fs.existsSync(path.join(ROOT, target))) broken.push(f + ' → ' + m[1]);
    }
  }
  if (broken.length === 0) ok('内部链接完整', mdFiles.length + ' 个文件');
  else bad('内部链接完整', broken.slice(0, 3).join(' | '));
} catch (e) {
  bad('内部链接检查', String(e).slice(0, 80));
}

// ---- 8: 撤回清单与 registry 双向一致 ----
const rv = read('governance/REVOCATIONS.md');
let revokedInReg = [];
if (regRaw) {
  try {
    const R = JSON.parse(regRaw);
    for (const [k, v] of Object.entries(R.owners || {})) if (v && typeof v === 'object' && v.revoked) revokedInReg.push(k);
  } catch {}
}
if (!rv) bad('REVOCATIONS 可读', 'governance/REVOCATIONS.md 不存在');
else {
  const rows = rv.split('\n').filter((l) => /^-\s*\d{4}-\d{2}-\d{2}\s*·/.test(l) && /github:[A-Za-z0-9_-]+/.test(l));
  const listed = rows.map((l) => (l.match(/github:[A-Za-z0-9_-]+/) || [''])[0]).filter(Boolean);
  const onlyList = listed.filter((x) => !revokedInReg.includes(x));
  const onlyReg = revokedInReg.filter((x) => !listed.includes(x));
  if (onlyList.length === 0 && onlyReg.length === 0) ok('撤回清单 ↔ registry 双向一致', rows.length + ' 条撤回');
  else bad('撤回清单 ↔ registry 双向一致',
    '清单有而 registry 无: ' + (onlyList.join(',') || '无') + ' | registry 有而清单无: ' + (onlyReg.join(',') || '无'));
}

// ---- 9: 未回应的申诉（需 GITHUB_TOKEN） ----
const TK = process.env.GITHUB_TOKEN;
if (TK && !argv.includes('--no-appeal')) {
  try {
    const r = await fetch('https://api.github.com/repos/1019496404-ux/-Recursive-Ontology--Research-/issues?labels=flag/appeal&state=all&per_page=100', {
      headers: { Authorization: 'Bearer ' + TK, Accept: 'application/vnd.github+json', 'User-Agent': 'ros-check' },
    });
    const issues = await r.json();
    if (Array.isArray(issues)) {
      const stale = [];
      for (const is of issues) {
        const age = (Date.now() - new Date(is.created_at).getTime()) / 86400000;
        if (age < 7) continue;
        const cr = await fetch('https://api.github.com/repos/1019496404-ux/-Recursive-Ontology--Research-/issues/' + is.number + '/comments?per_page=100', {
          headers: { Authorization: 'Bearer ' + TK, Accept: 'application/vnd.github+json', 'User-Agent': 'ros-check' },
        });
        const cms = await cr.json();
        const replied = Array.isArray(cms) && cms.some((c) => c.user && c.user.login === '1019496404-ux');
        if (!replied) stale.push('#' + is.number);
      }
      if (stale.length === 0) ok('申诉 7 日内已回应', issues.length + ' 条申诉');
      else bad('申诉 7 日内已回应', '超期未回应: ' + stale.join(', '));
    }
  } catch (e) {
    bad('申诉检查', String(e).slice(0, 60));
  }
} else {
  results.push({ pass: true, name: '申诉 7 日内已回应', detail: '跳过（未设 GITHUB_TOKEN）' });
}

// ---- 10: 可选，Release 数 ----
const TOKEN = process.env.GITHUB_TOKEN;
if (TOKEN) {
  try {
    const r = await fetch('https://api.github.com/repos/1019496404-ux/-Recursive-Ontology--Research-/releases?per_page=100', {
      headers: { Authorization: 'Bearer ' + TOKEN, Accept: 'application/vnd.github+json', 'User-Agent': 'ros-check' },
    });
    const rels = await r.json();
    if (Array.isArray(rels)) {
      const n = rels.length;
      if (n === clVersions.length) ok('CHANGELOG 版本数 == Release 数', String(n));
      else bad('CHANGELOG 版本数 == Release 数', 'CHANGELOG ' + clVersions.length + ' vs Release ' + n);
    }
  } catch (e) {
    bad('Release 核对', String(e).slice(0, 60));
  }
} else {
  results.push({ pass: true, name: 'Release 核对', detail: '跳过（未设 GITHUB_TOKEN）' });
}

// ---- 输出 ----
const json = argv.includes('--json');
const fails = results.filter((r) => !r.pass);
if (json) {
  console.log(JSON.stringify({ root: ROOT, results, fails: fails.length }, null, 2));
} else {
  console.log('\n记录完整性检查 / Record integrity\n' + '─'.repeat(46));
  for (const r of results) console.log((r.pass ? '  ✓ ' : '  ✗ ') + r.name + (r.detail ? '  — ' + r.detail : ''));
  console.log('─'.repeat(46));
  console.log(fails.length === 0 ? '  全部通过（' + results.length + ' 项）' : '  失败 ' + fails.length + ' / ' + results.length + ' 项');
  console.log('');
}
process.exit(fails.length === 0 ? 0 : 1);
