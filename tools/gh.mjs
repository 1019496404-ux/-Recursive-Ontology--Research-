import fs from 'node:fs';

export const OWNER = '1019496404-ux';
export const REPO = '-Recursive-Ontology--Research-';
export const ROOT = 'D:/新建文件夹 (2)';
export const TOKEN_FILE = ROOT + '/.secrets/github_token.txt';
export const BASE = `https://api.github.com/repos/${OWNER}/${REPO}`;

export function token() {
  return fs.readFileSync(TOKEN_FILE, 'utf8').replace(/[\uFEFF\r\n\t "' ]/g, '').trim();
}

export function headers(extra = {}) {
  return {
    Authorization: `Bearer ${token()}`,
    'User-Agent': 'dsh-maintainer',
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
    'X-GitHub-Api-Version': '2022-11-28',
    ...extra,
  };
}

export async function api(path, opts = {}) {
  const url = path.startsWith('http') ? path : BASE + path;
  const r = await fetch(url, { headers: headers(), ...opts });
  const text = await r.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = text; }
  return { status: r.status, body, text };
}

export async function graphql(query, variables) {
  const r = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: headers(),
    body: JSON.stringify({ query, variables }),
  });
  return await r.json();
}

export const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
export const unb64 = (s) => Buffer.from(s, 'base64').toString('utf8');
const encPath = (p) => '/contents/' + encodeURIComponent(p).replace(/%2F/g, '/');

export async function getFile(path) {
  const r = await api(encPath(path));
  if (r.status !== 200) return null;
  return { text: unb64(r.body.content), sha: r.body.sha };
}

export async function putFile(path, content, message) {
  const cur = await getFile(path);
  const r = await api(encPath(path), {
    method: 'PUT',
    body: JSON.stringify({
      message,
      content: b64(content),
      branch: 'main',
      ...(cur ? { sha: cur.sha } : {}),
    }),
  });
  return r.status;
}

export const arg = (flag) => process.argv.includes(flag);
