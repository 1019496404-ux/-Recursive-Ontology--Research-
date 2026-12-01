import { api, getFile } from './gh.mjs';

// 发布助手。默认建草稿（draft:true），加 --publish 才发。
// 发完后去 Zenodo 取版本 DOI 与概念 DOI，写回 README 与 LEDGER。

const tag = process.argv[2];
if (!tag) {
  console.log('usage: node release.mjs v1.2.0 [--publish]');
  process.exit(1);
}
const publish = process.argv.includes('--publish');

const cl = await getFile('CHANGELOG.md');
let notes = 'See CHANGELOG.md';
if (cl) {
  const sections = cl.text.split(/^## /m);
  const hit = sections.find((s) => s.startsWith(tag + ' ') || s.startsWith(tag + ' —'));
  if (hit) notes = '## ' + hit.trim();
}

const r = await api('/releases', {
  method: 'POST',
  body: JSON.stringify({
    tag_name: tag,
    target_commitish: 'main',
    name: tag + ' · repository snapshot',
    body: notes,
    draft: !publish,
    prerelease: false,
  }),
});
console.log('create release -> ' + r.status + (r.body?.html_url ? '  ' + r.body.html_url : ''));
if (r.status !== 201 && r.status !== 200) {
  console.log(String(r.text).slice(0, 300));
  process.exit(1);
}

if (!publish) {
  console.log('draft created. Publish with:  node release.mjs ' + tag + ' --publish');
  process.exit(0);
}

console.log('');
console.log('published. Zenodo archives within seconds. Check the new version here:');
console.log('  https://zenodo.org/api/records?q=%22Recursive-Ontology--Research-%22&size=3&sort=newest');
console.log('');
console.log('Then: take the newest version DOI + the concept DOI, and add them to');
console.log('README.md (Version and Citation) and LEDGER.md.');
