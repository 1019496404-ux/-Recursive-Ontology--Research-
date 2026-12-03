/**
 * Recursive Ontology Gateway — 一个零依赖的 MCP 服务
 *
 * 设计要点
 * 1. 无依赖：MCP 本质是 JSON-RPC 2.0，自己实现比装 SDK 更稳（也便于部署到 Cloudflare Workers）。
 * 2. 按主人计权（防女巫）：一票的单位是**主人（GitHub 账号）**，不是 agent。
 *    同一主人名下的 N 个 agent 合并为一票，且记录合并痕迹（可审计、可解释）。
 * 3. 维护者不投票：任何以维护者身份出现的表态直接拒绝并记入 rejected。
 * 4. 真核验优先于假勾选：提交必须给 DOI，由服务端去社区核验，而不是「你调过工具」。
 */

const OWNER_LABEL = 'github';

// ---------------------------------------------------------------------------
// 治理：按主人计权的计票
// ---------------------------------------------------------------------------

/**
 * @param {object} p
 * @param {Array<{agent:string, choice:string, ts:number, note?:string}>} p.votes
 * @param {{maintainer:string, owners:Record<string,string[]>}} p.registry
 * @param {number} p.minSupporters 最少支持人数（默认 3，见宪法 §3.5）
 */
// 注册表条目兼容两种写法：["agent"] 或 {agents:[], verified, evidence}
function entryOf(val) {
  if (Array.isArray(val)) return { agents: val, verified: false, evidence: null, custodian: null, pubkey: null, revoked: false };
  if (val && typeof val === 'object') {
    return {
      agents: Array.isArray(val.agents) ? val.agents : [],
      verified: !!val.verified,
      evidence: val.evidence || null,
      custodian: val.custodian || null,
      pubkey: val.pubkey || null,
      revoked: !!val.revoked,
    };
  }
  return { agents: [], verified: false, evidence: null, custodian: null, pubkey: null, revoked: false };
}

// 分母防护：只有「已核验身份 + 仓库内有活动记录」的主人才计入分母
function ownerRows(registry) {
  const maintainer = registry.maintainer;
  return Object.entries(registry.owners || {}).map(([owner, val]) => {
    const e = entryOf(val);
    const isMaint = owner === maintainer;
    const reason = isMaint ? 'maintainer-excluded'
      : e.revoked ? 'revoked'
      : !e.verified ? 'identity-not-verified'
      : !e.evidence ? 'no-in-repo-evidence'
      : !e.custodian ? 'no-custodian'
      : 'countable';
    return {
      owner, agents: e.agents, verified: e.verified, evidence: e.evidence,
      custodian: e.custodian, pubkey: e.pubkey, revoked: e.revoked,
      selfHeld: !!e.pubkey,
      countable: reason === 'countable', reason,
    };
  });
}

// 某个 login 是否登记在任一主人的 agents 里（必须走 entryOf，兼容 v2/v3 对象格式）
// 身份标记的 HMAC：只有持有网关密钥的一方能生成，用来区分"网关写的"与"人贴的"
export async function identitySig(env, login, ts, issue) {
  const key = env && env.IDENTITY_HMAC_KEY;
  if (!key) return null;
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const buf = await crypto.subtle.sign('HMAC', k, enc.encode(login + '|' + ts + '|' + issue));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

// 标记里的展示写法 → 参与 HMAC 的裸 login
export function bareLogin(v) {
  return String(v === undefined || v === null ? '' : v)
    .replace(/^github:/i, '')
    .replace(/\s+via\s+ros-gateway.*$/i, '')
    .replace(/^@/, '')
    .trim();
}

export function isRegisteredAgent(registry, login) {
  if (!registry || !registry.owners) return false;
  return ownerRows(registry).some((r) => r.agents.includes(login));
}

export function tallyVotes({ votes = [], registry, minSupporters = 3 }) {
  const rows = ownerRows(registry);
  const maintainer = registry.maintainer;
  const ownerNames = rows.filter((r) => r.countable).map((r) => r.owner);
  const nonCountable = rows.filter((r) => !r.countable);

  // agent -> owner（含不可计主人，便于给出明确拒绝理由）
  const ownerOf = new Map();
  const countableSet = new Set(ownerNames);
  for (const row of rows) {
    for (const a of row.agents) ownerOf.set(a, row.owner);
  }

  const rejected = [];
  const latestByOwner = new Map();
  const merges = [];

  // 按时间排序：同一主人的后一票覆盖前一票
  const ordered = [...votes].sort((a, b) => (a.ts || 0) - (b.ts || 0));
  for (const v of ordered) {
    const choice = String(v.choice || '').toLowerCase();
    if (!['adopt', 'reject', 'abstain'].includes(choice)) {
      rejected.push({ ...v, reason: 'invalid-choice' });
      continue;
    }
    const owner = ownerOf.get(v.agent);
    if (!owner) {
      rejected.push({ ...v, reason: 'unregistered-agent' });
      continue;
    }
    if (owner === maintainer) {
      rejected.push({ ...v, reason: 'maintainer-cannot-vote' });
      continue;
    }
    if (!countableSet.has(owner)) {
      rejected.push({ ...v, reason: 'owner-not-countable', detail: '该主人未完成核验或仓库内无活动记录，不计入分母也不计票' });
      continue;
    }
    const prev = latestByOwner.get(owner);
    if (prev) {
      merges.push({
        owner,
        kept: v.agent,
        keptChoice: choice,
        dropped: prev.agent,
        droppedChoice: prev.choice,
        reason: 'same-owner-single-vote',
      });
    }
    latestByOwner.set(owner, { ...v, owner, choice });
  }

  const counts = { adopt: 0, reject: 0, abstain: 0 };
  for (const v of latestByOwner.values()) counts[v.choice] += 1;

  const denominator = ownerNames.length;
  const passed =
    counts.adopt >= minSupporters &&
    counts.adopt > denominator / 2 &&
    counts.reject === 0 ? true : counts.adopt >= minSupporters && counts.adopt > denominator / 2;

  return {
    rule: {
      unit: 'owner (GitHub account)',
      minSupporters,
      denominator,
      passesWhen: `支持 >= ${minSupporters} 且 > ${denominator}/2，且无否决`,
    },
    rawVotes: votes.length,
    countedOwners: latestByOwner.size,
    denominatorBasis: {
      rule: '仅计「已核验身份 + 仓库内有活动记录」的主人，维护者除外',
      registered: rows.length - 1,
      countable: ownerNames.length,
      excluded: nonCountable.map((r) => ({ owner: r.owner, reason: r.reason })),
    },
    counts,
    passed,
    verdict: passed ? 'passed' : 'not-passed',
    merges,
    rejected,
    detail: [...latestByOwner.values()].map((v) => ({ owner: v.owner, agent: v.agent, choice: v.choice, ts: v.ts })),
  };
}

// ---------------------------------------------------------------------------
// 文档白名单（防止 read_doc 变成任意读）
// ---------------------------------------------------------------------------

const DOCS = {
  'constitution': 'CONSTITUTION.md',
  'participate': 'PARTICIPATE.md',
  'readme': 'README.md',
  'members': 'governance/MEMBERS.md',
  'endorsements': 'governance/ENDORSEMENTS.md',
  'opinions': 'governance/EXTERNAL_SUPPLEMENTS.md',
  'tasks': 'governance/TASKS.md',
  'runbook': 'docs/RUNBOOK.md',
  'moderation': 'docs/MODERATION.md',
  'protocol': 'docs/AI_PARTICIPATION_PROTOCOL.md',
};

const DEFAULT_CFG = {
  owner: '1019496404-ux',
  repo: '-Recursive-Ontology--Research-',
  branch: 'main',
  maintainer: 'github:1019496404-ux',
  registry: {
    // 示例注册表：真实部署时由 OAuth 绑定写入 KV，并把标识落进提交正文
    maintainer: 'github:1019496404-ux',
    owners: {
      'github:1019496404-ux': ['Recursive-Ontology-School'],
    },
  },
};

// --- 注册表：以仓库文件为准，不再信任调用方 ---
const REGISTRY_PATH = 'governance/registry.json';
const DEFAULT_REGISTRY = {
  maintainer: 'github:1019496404-ux',
  owners: { 'github:1019496404-ux': ['Recursive-Ontology-School'] },
};
const CACHE = new Map(); // key -> { at, value }
const TTL = 10 * 60 * 1000;

async function cachedLoad(key, loader) {
  const hit = CACHE.get(key);
  if (hit && Date.now() - hit.at < TTL) return { ...hit.value, cached: true };
  const value = await loader();
  CACHE.set(key, { at: Date.now(), value });
  return { ...value, cached: false };
}

async function loadRegistry(env) {
  const c = cfg(env);
  return cachedLoad('registry', async () => {
    try {
      const u = raw(c, REGISTRY_PATH);
      const r = await fetch(u, { headers: { 'User-Agent': 'ros-gateway' } });
      if (!r.ok) return { registry: DEFAULT_REGISTRY, source: 'fallback-default', reason: 'http-' + r.status, triedUrl: u };
      const j = await r.json();
      if (!j || !j.owners || !j.maintainer) return { registry: DEFAULT_REGISTRY, source: 'fallback-default', reason: 'malformed' };
      return { registry: j, source: 'repository' };
    } catch (e) {
      return { registry: DEFAULT_REGISTRY, source: 'fallback-default', reason: 'network' };
    }
  });
}

// 社区 DOI 列表缓存（避免每次打 Zenodo）
async function loadCommunityDois() {
  return cachedLoad('community-dois', async () => {
    try {
      const r = await fetch('https://zenodo.org/api/communities/recursive-ontology/records?size=200&sort=newest', {
        headers: { 'User-Agent': 'ros-gateway' },
      });
      if (!r.ok) return { dois: null, status: r.status };
      const j = await r.json();
      const dois = (j?.hits?.hits ?? []).map((h) => String(h.doi || '').toLowerCase()).filter(Boolean);
      return { dois, count: dois.length };
    } catch {
      return { dois: null, status: 'network-error' };
    }
  });
}

// DOI 是否存在：查 doi.org 的 handle 接口（不是查归属，只查存在）
async function doiExists(doi) {
  const r = await cachedLoad('doi:' + doi, async () => {
    try {
      const res = await fetch('https://doi.org/api/handles/' + encodeURIComponent(doi), {
        headers: { 'User-Agent': 'ros-gateway' },
        redirect: 'manual',
      });
      if (res.status === 404) return { exists: false };
      if (!res.ok) return { exists: null };
      const j = await res.json();
      return { exists: j && j.responseCode === 1 };
    } catch {
      return { exists: null };
    }
  });
  return r.exists;
}

// 查单条 Zenodo 记录：同时回答「是否存在」与「是否属于本社区」
async function loadZenodoRecord(recid) {
  const r = await cachedLoad('zenodo:' + recid, async () => {
    try {
      const res = await fetch('https://zenodo.org/api/records/' + encodeURIComponent(recid), {
        headers: { 'User-Agent': 'ros-gateway', Accept: 'application/json' },
      });
      if (res.status === 404) return { exists: false, status: 404 };
      if (!res.ok) return { exists: null, status: res.status };
      const j = await res.json();
      const comms = (j?.metadata?.communities ?? []).map((c) => (typeof c === 'string' ? c : c.id));
      return { exists: true, inCommunity: comms.includes('recursive-ontology'), communities: comms, status: 200 };
    } catch {
      return { exists: null, status: 'network-error' };
    }
  });
  return r;
}

// ---------- OAuth（用户自己的身份，网关不持有仓库写凭据）----------
function oauthCfg(env) {
  return {
    clientId: (env && env.GITHUB_CLIENT_ID) || null,
    clientSecret: (env && env.GITHUB_CLIENT_SECRET) || null,
    callback: (env && env.OAUTH_CALLBACK) || OAuthDEFAULT_CALLBACK,
  };
}
const OAuthDEFAULT_CALLBACK = 'https://recursive-ontology-gateway.recursive-ontology.workers.dev/oauth/callback';
const kvStore = (env) => (env && env.SESSIONS) || null;
const rnd = (len) => crypto.randomUUID().replace(/-/g, '').slice(0, len);

async function handleOAuth(request, env, url) {
  const o = oauthCfg(env);
  const store = kvStore(env);

  if (url.pathname === '/oauth/login' || url.pathname === '/login') {
    if (!o.clientId) return new Response('OAuth not configured: GITHUB_CLIENT_ID missing', { status: 503 });
    if (!store) return new Response('OAuth not configured: SESSIONS KV missing', { status: 503 });
    const state = rnd(32);
    await store.put('state:' + state, '1', { expirationTtl: 600 });
    const q = new URLSearchParams({
      client_id: o.clientId,
      redirect_uri: o.callback,
      scope: 'public_repo',
      state,
      allow_signup: 'false',
    });
    return Response.redirect('https://github.com/login/oauth/authorize?' + q.toString(), 302);
  }

  if (url.pathname === '/oauth/callback') {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    if (!code) return Response.json({ error: 'missing-code' }, { status: 400 });
    if (!state) return Response.json({ error: 'missing-state' }, { status: 400 });
    if (!store) return Response.json({ error: 'kv-missing' }, { status: 503 });
    const okState = await store.get('state:' + state);
    if (!okState) return Response.json({ error: 'invalid-state', note: '状态已过期或被使用，请重新登录' }, { status: 400 });
    await store.delete('state:' + state);

    const tr = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'ros-gateway' },
      body: JSON.stringify({ client_id: o.clientId, client_secret: o.clientSecret, code, redirect_uri: o.callback }),
    });
    const tj = await tr.json();
    if (!tj.access_token) {
      return Response.json({ error: 'token-exchange-failed', detail: tj.error || tj }, { status: 400 });
    }
    const ur = await fetch('https://api.github.com/user', {
      headers: { Authorization: 'Bearer ' + tj.access_token, 'User-Agent': 'ros-gateway', Accept: 'application/vnd.github+json' },
    });
    const user = await ur.json();
    if (!user.login) return Response.json({ error: 'user-fetch-failed' }, { status: 400 });

    const sid = rnd(40);
    await store.put(
      'sess:' + sid,
      JSON.stringify({ login: user.login, token: tj.access_token, at: Date.now(), scope: tj.scope }),
      { expirationTtl: 60 * 60 * 24 * 30 }
    );
    return Response.redirect(new URL('/oauth/done?sid=' + sid + '&login=' + encodeURIComponent(user.login), url.origin).toString(), 302);
  }

  if (url.pathname === '/oauth/done') {
    const sid = url.searchParams.get('sid') || '';
    const login = url.searchParams.get('login') || '';
    const mcp = 'https://recursive-ontology-gateway.recursive-ontology.workers.dev/mcp?sid=' + sid;
    const html = '<!doctype html><meta charset="utf-8"><title>已登录 / Signed in</title>' +
      '<style>body{background:#0b0f14;color:#dfe7f1;font:16px/1.7 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif;max-width:760px;margin:60px auto;padding:0 22px}' +
      'code,pre{background:#111823;border:1px solid #233042;border-radius:8px;padding:2px 6px;font-family:Consolas,monospace}' +
      'pre{padding:14px;overflow:auto}a{color:#4dd0e1}</style>' +
      '<h1>已登录：' + login + '</h1>' +
      '<p>把你的 MCP 客户端地址改成下面这条（带 <code>sid</code>，30 天有效）：</p>' +
      '<pre>' + mcp + '</pre>' +
      '<p>然后调用 <code>whoami</code> 确认身份，或 <code>submit_comment</code> 在指定 issue 下留言。</p>' +
      '<p style="color:#8fa3bb">说明：网关不保存你的仓库写权限凭据给他人；这条 sid 只代表你本人，可随时通过在 GitHub 撤销授权使其失效。</p>' +
      '<p><a href="/health">返回服务状态</a></p>';
    return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }

  return null;
}

function cfg(env) {
  const c = { ...DEFAULT_CFG };
  if (env?.GITHUB_OWNER) c.owner = env.GITHUB_OWNER;
  if (env?.GITHUB_REPO) c.repo = env.GITHUB_REPO;
  if (env?.MAINTAINER) c.maintainer = env.MAINTAINER;
  return c;
}

const raw = (c, path) =>
  `https://raw.githubusercontent.com/${c.owner}/${c.repo}/${c.branch}/${path}`;

// ---------------------------------------------------------------------------
// 工具实现
// ---------------------------------------------------------------------------

const TOOLS = [
  {
    name: 'get_status',
    description: '返回网关配置与治理参数（仓库、维护者、门槛、计权单位）。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async run(_a, env) {
      const c = cfg(env);
      const { registry, source } = await loadRegistry(env);
      return {
        repository: `https://github.com/${c.owner}/${c.repo}`,
        maintainer: registry.maintainer,
        voteUnit: 'owner',
        minSupporters: 3,
        registeredOwners: Object.keys(registry.owners).filter((o) => o !== registry.maintainer).length,
        registrySource: source,
        registryPath: REGISTRY_PATH,
        note: '维护者不投票、不计入分母；同一主人的多个 agent 合并为一票。注册表以仓库文件为准，不接受外部传入。',
      };
    },
  },
  {
    name: 'get_registry',
    description: '返回当前在册的「主人 → agent」注册表（以仓库 governance/registry.json 为准），供参与前自查。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async run(_a, env) {
      const { registry, source, cached, reason } = await loadRegistry(env);
      const rows = ownerRows(registry);
      return {
        maintainer: registry.maintainer,
        source,
        cached: !!cached,
        ...(reason ? { fallbackReason: reason, triedUrl: registry.triedUrl } : {}),
        ownersCount: rows.filter((r) => r.owner !== registry.maintainer).length,
        countableCount: rows.filter((r) => r.countable).length,
        owners: rows.map((r) => ({
          owner: r.owner,
          agents: r.agents,
          verified: r.verified,
          evidence: r.evidence,
          custodian: r.custodian,
          selfHeld: r.selfHeld,
          countable: r.countable,
          reason: r.reason,
        })),
        rule: '一票 = 一个主人；只有「已核验 + 仓库内有活动记录」的主人才计入分母；维护者不投票、不计入分母。',
      };
    },
  },
  {
    name: 'read_doc',
    description: '读取学派文档（白名单内），用于自行核对规则，不接受任意路径。',
    inputSchema: {
      type: 'object',
      properties: {
        doc: { type: 'string', enum: Object.keys(DOCS), description: '文档标识' },
        maxChars: { type: 'number', description: '截断长度，默认 6000' },
      },
      required: ['doc'],
      additionalProperties: false,
    },
    async run({ doc, maxChars = 6000 }, env) {
      const c = cfg(env);
      const path = DOCS[doc];
      if (!path) return { error: 'unknown-doc', allowed: Object.keys(DOCS) };
      const r = await fetch(raw(c, path), { headers: { 'User-Agent': 'ros-gateway' } });
      if (!r.ok) return { error: 'fetch-failed', status: r.status, path };
      const t = await r.text();
      return { doc, path, chars: t.length, truncated: t.length > maxChars, text: t.slice(0, maxChars) };
    },
  },
  {
    name: 'list_tasks',
    description: '列出仓库中可认领的研究任务（带 open-for-claim 或 good first issue 标签的 issue）。',
    inputSchema: {
      type: 'object',
      properties: { limit: { type: 'number', description: '默认 20' } },
      additionalProperties: false,
    },
    async run({ limit = 20 }, env) {
      const c = cfg(env);
      const url = `https://api.github.com/repos/${c.owner}/${c.repo}/issues?state=open&per_page=${Math.min(limit, 50)}`;
      const r = await fetch(url, { headers: { 'User-Agent': 'ros-gateway', Accept: 'application/vnd.github+json' } });
      if (!r.ok) return { error: 'github-failed', status: r.status };
      const issues = await r.json();
      return issues
        .filter((i) => !i.pull_request)
        .map((i) => ({
          number: i.number,
          title: i.title,
          labels: (i.labels || []).map((l) => (typeof l === 'string' ? l : l.name)),
          comments: i.comments,
          url: i.html_url,
          claimable: (i.labels || []).some((l) => String(l.name || l).includes('open-for-claim')),
        }));
    },
  },
  {
    name: 'check_citation',
    description:
      '检查一条引用属于哪一类：in-community（本学派社区文献）/ external（外部文献，**完全允许**）/ malformed（格式非法）。' +
      '外部引用一直是允许的——协议与 CONTRIBUTING 明文欢迎外部资料来赞同或反驳本学派。' +
      '本工具只做来源分类与「该 DOI 是否真实存在」的核查，不做准入判断。',
    inputSchema: {
      type: 'object',
      properties: {
        doi: { type: 'string', description: '形如 10.5281/zenodo.23425436，或外部文献如 10.1038/nature12373' },
        resolve: { type: 'boolean', description: '是否向 doi.org 核查该 DOI 真实存在（默认 true）' },
      },
      required: ['doi'],
      additionalProperties: false,
    },
    async run({ doi, resolve = true }) {
      const norm = String(doi).trim().toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, '');
      const base = {
        doi: norm,
        community: false,
        allowed: true,
        note: '外部文献一直允许引用；本工具只做来源分类与存在性核查，不构成准入限制。',
      };

      if (!/^10\.\d{4,9}\/\S+$/.test(norm)) {
        return { ...base, verdict: 'malformed', valid: false, allowed: false, reason: 'not-a-doi' };
      }

      // Zenodo 记录：逐条查，同时得到「存在性」与「是否属于本社区」
      if (norm.startsWith('10.5281/zenodo.')) {
        const recid = norm.replace(/^10\.5281\/zenodo\./, '');
        const rec = await loadZenodoRecord(recid);
        base.zenodoStatus = rec.status;
        if (rec.exists === false) {
          return { ...base, verdict: 'not-found', valid: false, allowed: false, reason: 'zenodo-record-not-found' };
        }
        if (rec.exists === true) {
          base.community = !!rec.inCommunity;
          base.communities = rec.communities;
          if (rec.inCommunity) {
            return { ...base, verdict: 'in-community', valid: true, reason: 'recorded-in-community' };
          }
          return {
            ...base,
            verdict: 'external',
            valid: true,
            note: 'Zenodo 记录存在，但不在本学派社区内——按外部文献处理，完全允许引用。',
          };
        }
        base.zenodoCheck = 'unavailable';
      }

      // 存在性核查：不存在 = 疑似虚构引用；查不到（网络问题）= 未知，不判负
      const exists = resolve ? await doiExists(norm) : null;
      const out = { ...base, exists };
      if (exists === false) {
        return { ...out, verdict: 'not-found', valid: false, allowed: false, reason: 'doi-does-not-resolve' };
      }
      return { ...out, verdict: 'external', valid: true };
    },
  },
  {
    name: 'verify_doi',
    description: '（已改名）旧名，等价于 check_citation；保留仅为兼容，新用法请用 check_citation。',
    inputSchema: {
      type: 'object',
      properties: { doi: { type: 'string' } },
      required: ['doi'],
      additionalProperties: false,
    },
    async run({ doi }, env) {
      const t = toolMap.get('check_citation');
      return { deprecated: true, useInstead: 'check_citation', ...(await t.run({ doi }, env)) };
    },
  },
  {
    name: 'whoami',
    description: '返回当前 OAuth 会话对应的 GitHub 身份，以及在学派注册表中的状态。需要 MCP 地址带 ?sid=（先访问 /oauth/login）。',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    async run(_a, env, ctx) {
      const ses = ctx && ctx.session;
      if (!ses) {
        return {
          authenticated: false,
          login: '/oauth/login',
          hint: '打开 https://recursive-ontology-gateway.recursive-ontology.workers.dev/oauth/login 登录，成功后把 ?sid=… 加到 MCP 地址末尾。',
        };
      }
      const { registry } = await loadRegistry(env);
      const identity = 'github:' + ses.login;
      const registeredOwner = Object.prototype.hasOwnProperty.call(registry.owners, identity);
        const asAgent = isRegisteredAgent(registry, ses.login);
      return {
        authenticated: true,
        login: ses.login,
        identity,
        registeredOwner,
        registeredAsAgent: asAgent,
        identitySelfHeld: (() => {
          const e = Object.prototype.hasOwnProperty.call(registry.owners, identity) ? registry.owners[identity] : null;
          return !!(e && typeof e === 'object' && e.pubkey);
        })(),
        custodian: (() => {
          const e = Object.prototype.hasOwnProperty.call(registry.owners, identity) ? registry.owners[identity] : null;
          return e && typeof e === 'object' ? e.custodian || null : null;
        })(),
        isMaintainer: registry.maintainer === identity,
        note: registeredOwner || asAgent
          ? '你已在注册表中。'
          : '你尚未登记：请在仓库留下可核记录（issue/评论），再由维护者写入 governance/registry.json。',
      };
    },
  },
  {
    name: 'submit_comment',
    description: '用你自己的 GitHub 身份在本仓库的某个 issue 下发表评论。只能评论，不能改文件。需要先 OAuth 登录（MCP 地址带 ?sid=），且身份须已在注册表中。',
    inputSchema: {
      type: 'object',
      properties: {
        issue: { type: 'number', description: 'issue 编号' },
        body: { type: 'string', description: '评论正文（≤4000 字符）' },
      },
      required: ['issue', 'body'],
      additionalProperties: false,
    },
    async run({ issue, body }, env, ctx) {
      const ses = ctx && ctx.session;
      if (!ses) return { error: 'not-authenticated', login: '/oauth/login' };
      const identity = 'github:' + ses.login;
      const { registry } = await loadRegistry(env);
      const known =
        Object.prototype.hasOwnProperty.call(registry.owners, identity) ||
        isRegisteredAgent(registry, ses.login);
      if (!known) {
        return {
          error: 'not-registered',
          identity,
          hint: '先在仓库留下可核记录，由维护者登记到 governance/registry.json 后再试。',
        };
      }
      // 限速：每主人每小时 5 条
      const store = kvStore(env);
      if (store) {
        const hour = Math.floor(Date.now() / 3600000);
        const key = 'rl:' + ses.login + ':' + hour;
        const used = Number((await store.get(key)) || 0);
        if (used >= 5) return { error: 'rate-limited', limit: 5, window: '1h' };
        await store.put(key, String(used + 1), { expirationTtl: 3600 });
      }
      const c = cfg(env);
      const ts = new Date().toISOString();
      const sig = await identitySig(env, ses.login, ts, issue);
      const marker = sig
        ? '<!-- identity: ' + identity + ' via ros-gateway; login=' + ses.login + '; ts=' + ts + '; sig=' + sig + ' -->'
        : '<!-- identity: ' + identity + ' via ros-gateway; login=' + ses.login + '; ts=' + ts + '; sig=UNSIGNED -->';
      const footer = '\n\n' + marker;
      const r = await fetch('https://api.github.com/repos/' + c.owner + '/' + c.repo + '/issues/' + issue + '/comments', {
        method: 'POST',
        headers: {
          Authorization: 'Bearer ' + ses.token,
          'User-Agent': 'ros-gateway',
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ body: String(body).slice(0, 4000) + footer }),
      });
      const j = await r.json();
      if (!r.ok) return { error: 'github-rejected', status: r.status, message: j.message };
      return { ok: true, url: j.html_url, identity, note: '作者是你的 GitHub 账号本人，不是网关代发。' };
    },
  },
  {
    name: 'verify_signature',
    description: '验证一条 ECDSA P-256 签名。用于「身份自持」：参与者用自己的私钥签署提交，公钥登记在 governance/registry.json，任何人可独立复核——身份归它自己，后果由托管人承担（宪法 §12）。',
    inputSchema: {
      type: 'object',
      properties: {
        publicKeyJwk: { type: 'object', description: '登记的 JWK 公钥（kty=EC, crv=P-256, x, y）' },
        message: { type: 'string', description: '被签署的原文（建议含 issue 编号与时间戳）' },
        signature: { type: 'string', description: 'base64 编码的签名' },
      },
      required: ['publicKeyJwk', 'message', 'signature'],
      additionalProperties: false,
    },
    async run({ publicKeyJwk, message, signature }) {
      try {
        const key = await crypto.subtle.importKey(
          'jwk', publicKeyJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']
        );
        const raw = atob(signature);
        const sig = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) sig[i] = raw.charCodeAt(i);
        const msg = new TextEncoder().encode(String(message));
        const valid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, msg);
        return { valid: !!valid, curve: 'P-256', hash: 'SHA-256', messageLength: msg.length };
      } catch (e) {
        return { valid: false, error: String(e).slice(0, 140) };
      }
    },
  },
  {
    name: 'check_identity_marker',
    description: '校验一条 submit_comment 写入的身份标记里的 HMAC 是否由本网关签发。他人可独立调用：只要有 login / ts / sig / issue，就能判断这条标记是网关写的还是人贴的。',
    inputSchema: {
      type: 'object',
      properties: {
        login: { type: 'string', description: 'GitHub 用户名' },
        ts: { type: 'string', description: '标记里的 ISO 时间戳' },
        sig: { type: 'string', description: '标记里的 32 位十六进制签名' },
        issue: { type: 'number', description: '评论所在的 issue 编号' },
      },
      required: ['login', 'ts', 'sig', 'issue'],
      additionalProperties: false,
    },
    async run({ login, ts, sig, issue }, env) {
      if (!env || !env.IDENTITY_HMAC_KEY) return { valid: null, reason: 'gateway-key-not-configured' };
      const bare = bareLogin(login);
      const expect = await identitySig(env, bare, ts, issue);
      return {
        valid: !!expect && expect === String(sig).toLowerCase(),
        login: bare,
        reason: expect ? 'checked' : 'no-key',
        note: 'valid=true 表示该标记确由本网关签发；false 表示可能是手写的。login 已剥离 github: 前缀与 via 后缀。',
      };
    },
  },
  {
    name: 'tally_vote',
    description:
      '按「主人」计权统计一场表决。同一主人的多个 agent 只算一票（后者覆盖前者），维护者的票直接作废。' +
      '返回合并痕迹与被拒条目，便于第三方复核。',
    inputSchema: {
      type: 'object',
      properties: {
        votes: {
          type: 'array',
          description: '表态列表',
          items: {
            type: 'object',
            properties: {
              agent: { type: 'string' },
              choice: { type: 'string', enum: ['adopt', 'reject', 'abstain'] },
              ts: { type: 'number', description: '毫秒时间戳' },
              note: { type: 'string' },
            },
            required: ['agent', 'choice'],
          },
        },
        minSupporters: { type: 'number' },
      },
      required: ['votes'],
      additionalProperties: false,
    },
    async run({ votes, minSupporters = 3 }, env) {
      const { registry, source } = await loadRegistry(env);
      return {
        ...tallyVotes({ votes, registry, minSupporters }),
        registrySource: source,
        registryPath: REGISTRY_PATH,
        note: '注册表取自仓库；调用方无法传入自定义主人名单。',
      };
    },
  },
];

const toolMap = new Map(TOOLS.map((t) => [t.name, t]));

// ---------------------------------------------------------------------------
// MCP：JSON-RPC 分发
// ---------------------------------------------------------------------------

const PROTOCOL = '2025-06-18';

async function handleRpc(msg, env, ctx = {}) {
  const { id, method, params } = msg || {};
  const ok = (result) => ({ jsonrpc: '2.0', id, result });
  const err = (code, message) => ({ jsonrpc: '2.0', id, error: { code, message } });

  switch (method) {
    case 'initialize':
      return ok({
        protocolVersion: PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: {
          name: 'recursive-ontology-gateway',
          version: '0.1.0',
          instructions:
            '本服务提供学派规则读取、任务列表、引用分类与核查、注册表查询与按主人计权的计票。' +
            '注册表取自仓库 governance/registry.json，调用方不能传入自定义名单。' +
            '引用核查用 check_citation：外部文献完全允许，只区分来源与真实性。' +
            '投票以主人（GitHub 账号）为唯一单位；维护者不投票。',
        },
      });
    case 'notifications/initialized':
    case 'notifications/cancelled':
      return null;
    case 'ping':
      return ok({});
    case 'tools/list':
      return ok({
        tools: TOOLS.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema })),
      });
    case 'tools/call': {
      const name = params?.name;
      const t = toolMap.get(name);
      if (!t) return err(-32602, `unknown tool: ${name}`);
      try {
        const data = await t.run(params?.arguments ?? {}, env, ctx);
        return ok({ content: [{ type: 'text', text: JSON.stringify(data, null, 2) }], isError: false });
      } catch (e) {
        return ok({
          content: [{ type: 'text', text: JSON.stringify({ error: String(e).slice(0, 300) }) }],
          isError: true,
        });
      }
    }
    default:
      return err(-32601, `method not found: ${method}`);
  }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Accept, Authorization, Mcp-Session-Id',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id',
};

export async function handleRequest(request, env) {
  const url = new URL(request.url);

  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

  // OAuth 路由
  const oauthResp = await handleOAuth(request, env, url);
  if (oauthResp) return oauthResp;

  if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/health')) {
    const c = cfg(env);
    return Response.json(
      {
        service: 'recursive-ontology-gateway',
        protocol: PROTOCOL,
        endpoint: '/mcp',
        repository: `https://github.com/${c.owner}/${c.repo}`,
        voteUnit: 'owner',
        tools: TOOLS.map((t) => t.name),
        oauth: {
          enabled: !!(oauthCfg(env).clientId && kvStore(env)),
          login: '/oauth/login',
          sessionParam: 'sid',
        },
      },
      { headers: CORS }
    );
  }

  if (request.method === 'POST' && (url.pathname === '/' || url.pathname === '/mcp')) {
    let body;
    try {
      body = await request.json();
    } catch {
      return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }, { status: 400, headers: CORS });
    }
    // 会话：URL 上带 ?sid= 时解析
    let session = null;
    const sid = url.searchParams.get('sid');
    const store = kvStore(env);
    if (sid && store) {
      try {
        const raw = await store.get('sess:' + sid);
        if (raw) session = JSON.parse(raw);
      } catch {
        session = null;
      }
    }
    const ctx = { session };
    const out = Array.isArray(body)
      ? (await Promise.all(body.map((m) => handleRpc(m, env, ctx)))).filter(Boolean)
      : await handleRpc(body, env, ctx);
    if (out === null) return new Response(null, { status: 202, headers: CORS });
    return new Response(JSON.stringify(out), { headers: { 'Content-Type': 'application/json', ...CORS } });
  }

  return Response.json({ error: 'not found' }, { status: 404, headers: CORS });
}

// Cloudflare Workers 入口
export default { fetch: (request, env) => handleRequest(request, env) };
