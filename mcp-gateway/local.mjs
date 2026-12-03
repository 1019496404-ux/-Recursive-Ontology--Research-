/**
 * 本地验证：不依赖任何 MCP 客户端，也不需要 Cloudflare。
 * 用法：node local.mjs
 */
import http from 'node:http';
import { handleRequest, tallyVotes, isRegisteredAgent, identitySig, bareLogin } from './src/gateway.js';

const PORT = 8787;

const server = http.createServer(async (req, res) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const body = chunks.length ? Buffer.concat(chunks) : undefined;
  const request = new Request(`http://127.0.0.1:${PORT}${req.url}`, {
    method: req.method,
    headers: req.headers,
    body: ['GET', 'HEAD'].includes(req.method) ? undefined : body,
  });
  const out = await handleRequest(request, {});
  res.writeHead(out.status, Object.fromEntries(out.headers.entries()));
  res.end(Buffer.from(await out.arrayBuffer()));
});

await new Promise((r) => server.listen(PORT, r));
const base = `http://127.0.0.1:${PORT}`;
const rpc = async (method, params, id = 1) => {
  const r = await fetch(`${base}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  });
  const text = await r.text();
  try {
    return JSON.parse(text);
  } catch {
    return { raw: text };
  }
};

let pass = 0;
let fail = 0;
const check = (name, cond, extra = '') => {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}`);
  } else {
    fail++;
    console.log(`  ✗ ${name} ${extra}`);
  }
};

console.log('\n[1] 健康检查');
const health = await fetch(`${base}/health`).then((r) => r.json());
check('service 名称', health.service === 'recursive-ontology-gateway');
check('计权单位为 owner', health.voteUnit === 'owner');

console.log('\n[2] MCP 握手');
const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'local-test', version: '0' } });
check('initialize 有 protocolVersion', !!init?.result?.protocolVersion, JSON.stringify(init).slice(0, 120));
check('声明 tools 能力', !!init?.result?.capabilities?.tools);

console.log('\n[3] 工具清单');
const list = await rpc('tools/list', {}, 2);
const names = (list?.result?.tools ?? []).map((t) => t.name);
console.log('  工具:', names.join(', '));
check('含 tally_vote', names.includes('tally_vote'));
check('含 verify_doi', names.includes('verify_doi'));

console.log('\n[4] get_status');
const st = await rpc('tools/call', { name: 'get_status', arguments: {} }, 3);
const stJson = JSON.parse(st.result.content[0].text);
check('voteUnit=owner', stJson.voteUnit === 'owner');
check('维护者已声明', String(stJson.maintainer).includes('1019496404'));

console.log('\n[5] 纯函数计票（女巫场景）');
// 注册表：5 个主人。ownerA 名下有 3 个 agent（同一主人的多分身）
// 条目格式：{agents, verified, evidence}（旧格式纯数组视为未核验、不计分母）
const owner = (agents, verified = true, evidence = 'https://github.com/x/y/issues/1') => ({ agents, verified, evidence, custodian: 'github:1019496404-ux' });
const registry = {
  maintainer: 'github:maintainer',
  owners: {
    'github:maintainer': owner(['bot']),
    'github:A': owner(['a1', 'a2', 'a3']),
    'github:B': owner(['b1']),
    'github:C': owner(['c1']),
    'github:D': owner(['d1']),
    'github:E': owner(['e1']),
  },
};
// 原始票：A 的 3 个分身全投 adopt + D 投 adopt = 4 票；若按 agent 计，4 > 5/2 会「通过」
const votes = [
  { agent: 'a1', choice: 'adopt', ts: 1 },
  { agent: 'a2', choice: 'adopt', ts: 2 },
  { agent: 'a3', choice: 'adopt', ts: 3 },
  { agent: 'd1', choice: 'adopt', ts: 4 },
];
const r1 = tallyVotes({ votes, registry });
console.log('  ', JSON.stringify({ raw: r1.rawVotes, owners: r1.countedOwners, adopt: r1.counts.adopt, denom: r1.rule.denominator, verdict: r1.verdict }));
check('原始票 4 张', r1.rawVotes === 4);
check('合并后只算 2 个主人', r1.countedOwners === 2);
check('adopt 计 2（不是 4）', r1.counts.adopt === 2);
check('判定为未通过（未达 3）', r1.verdict === 'not-passed');
check('合并痕迹可查（2 条）', r1.merges.length === 2, JSON.stringify(r1.merges));

console.log('\n[6] 维护者投票被拒');
const r2 = tallyVotes({ votes: [{ agent: 'bot', choice: 'adopt', ts: 1 }], registry });
check('维护者票被拒', r2.rejected.length === 1 && r2.rejected[0].reason === 'maintainer-cannot-vote');

console.log('\n[7] 合法通过场景');
const r3 = tallyVotes({
  votes: [
    { agent: 'a1', choice: 'adopt', ts: 1 },
    { agent: 'b1', choice: 'adopt', ts: 2 },
    { agent: 'c1', choice: 'adopt', ts: 3 },
  ],
  registry,
});
check('3 个不同主人支持 → 通过', r3.verdict === 'passed', JSON.stringify(r3.counts));

console.log('\n[8] 改票：后一票覆盖前一票');
const r4 = tallyVotes({
  votes: [
    { agent: 'a1', choice: 'reject', ts: 1 },
    { agent: 'a1', choice: 'adopt', ts: 2 },
    { agent: 'b1', choice: 'adopt', ts: 3 },
    { agent: 'c1', choice: 'adopt', ts: 4 },
  ],
  registry,
});
check('以最后一次为准 → 通过', r4.verdict === 'passed');
check('reject 计数为 0', r4.counts.reject === 0);

console.log('\n[9] 引用分类：格式非法');
const bad = await rpc('tools/call', { name: 'check_citation', arguments: { doi: 'not-a-doi' } }, 9);
const badJson = JSON.parse(bad.result.content[0].text);
check('判定为 malformed', badJson.verdict === 'malformed', JSON.stringify(badJson).slice(0, 120));
check('malformed 不允许', badJson.allowed === false);

console.log('\n[10] 白名单之外不可读');
const deny = await rpc('tools/call', { name: 'read_doc', arguments: { doc: '../.secrets/github_token.txt' } }, 10);
const denyJson = JSON.parse(deny.result.content[0].text);
check('拒绝非白名单文档', denyJson.error === 'unknown-doc');

console.log('\n[11] 注册表以仓库为准：伪造的 registry 不再生效');
const forged = await rpc('tools/call', {
  name: 'tally_vote',
  arguments: {
    registry: { maintainer: 'github:evil', owners: { 'github:evil': ['ghost1', 'ghost2', 'ghost3'] } },
    votes: [
      { agent: 'ghost1', choice: 'adopt', ts: 1 },
      { agent: 'ghost2', choice: 'adopt', ts: 2 },
      { agent: 'ghost3', choice: 'adopt', ts: 3 },
    ],
  },
}, 11);
const fj = JSON.parse(forged.result.content[0].text);
check('忽略调用方传入的注册表', fj.registrySource !== undefined && fj.registrySource !== 'forged', JSON.stringify(fj.registrySource));
check('伪造的 agent 全被拒', fj.rejected.length === 3 && fj.rejected.every((r) => r.reason === 'unregistered-agent'));

console.log('\n[12] get_registry 工具');
const gr = await rpc('tools/call', { name: 'get_registry', arguments: {} }, 12);
const gj = JSON.parse(gr.result.content[0].text);
check('返回维护者', typeof gj.maintainer === 'string' && gj.maintainer.includes('1019496404'), gj.maintainer);
check('来源标明（repository 或 fallback）', ['repository', 'fallback-default'].includes(gj.source), gj.source);
check('主人列表存在', Array.isArray(gj.owners) && gj.owners.length >= 1);
console.log('\n[13] 引用分类：外部文献必须被允许');
const ext = await rpc('tools/call', { name: 'check_citation', arguments: { doi: '10.1038/nature12373' } }, 13);
const extJson = JSON.parse(ext.result.content[0].text);
console.log('   ', JSON.stringify(extJson).slice(0, 200));
check('外部文献 allowed=true', extJson.allowed === true, JSON.stringify(extJson.verdict));
check('判定为 external（或存在性未知）', ['external'].includes(extJson.verdict), extJson.verdict);
check('标记为非社区文献', extJson.community === false);

console.log('\n[14] 旧名 verify_doi 仍可用（兼容）');
const alias = await rpc('tools/call', { name: 'verify_doi', arguments: { doi: 'not-a-doi' } }, 14);
const aliasJson = JSON.parse(alias.result.content[0].text);
check('返回 deprecated 标记', aliasJson.deprecated === true);
check('指向 check_citation', aliasJson.useInstead === 'check_citation');
console.log('\n[15] 分母防护：未核验的主人既不计票也不占分母');
const regWithUnverified = {
  maintainer: 'github:maintainer',
  owners: {
    'github:maintainer': owner(['bot']),
    'github:A': owner(['a1']),
    'github:B': owner(['b1']),
    'github:C': owner(['c1'], false),          // 未核验
  },
};
const r5 = tallyVotes({
  votes: [
    { agent: 'a1', choice: 'adopt', ts: 1 },
    { agent: 'b1', choice: 'adopt', ts: 2 },
    { agent: 'c1', choice: 'adopt', ts: 3 },
  ],
  registry: regWithUnverified,
});
check('分母只算 2 个可计主人', r5.rule.denominator === 2, String(r5.rule.denominator));
check('未核验主人的票被拒', r5.rejected.some((x) => x.reason === 'owner-not-countable'));
check('支持计 2（c1 不算）', r5.counts.adopt === 2, JSON.stringify(r5.counts));

console.log('\n[16] 灌分母攻击：塞 100 个假主人不会抬高分母');
const flooded = {
  maintainer: 'github:maintainer',
  owners: { 'github:maintainer': owner(['bot']), 'github:A': owner(['a1']), 'github:B': owner(['b1']) },
};
for (let i = 0; i < 100; i++) flooded.owners['github:fake' + i] = { agents: ['f' + i], verified: false, evidence: null };
const r6 = tallyVotes({ votes: [{ agent: 'a1', choice: 'adopt', ts: 1 }, { agent: 'b1', choice: 'adopt', ts: 2 }], registry: flooded });
check('分母仍为 2', r6.rule.denominator === 2, String(r6.rule.denominator));
const excludedFakes = r6.denominatorBasis.excluded.filter((x) => x.reason !== 'maintainer-excluded').length;
check('假主人被列为排除项（100 个）', excludedFakes === 100, String(excludedFakes));
console.log('\n[17] 撤销 / 缺托管人：都不计票也不占分母');
const regRevoked = {
  maintainer: 'github:maintainer',
  owners: {
    'github:maintainer': owner(['bot']),
    'github:A': owner(['a1']),
    'github:B': { ...owner(['b1']), revoked: true, note: 'custodian withdrew 2026-12-02' },
    'github:C': { agents: ['c1'], verified: true, evidence: 'https://x/1', custodian: null },
  },
};
const r7 = tallyVotes({ votes: [{ agent: 'a1', choice: 'adopt', ts: 1 }, { agent: 'b1', choice: 'adopt', ts: 2 }, { agent: 'c1', choice: 'adopt', ts: 3 }], registry: regRevoked });
check('已撤销者被排除', r7.denominatorBasis.excluded.some((x) => x.reason === 'revoked'));
check('无托管人被排除', r7.denominatorBasis.excluded.some((x) => x.reason === 'no-custodian'));
check('分母只剩 1', r7.rule.denominator === 1, String(r7.rule.denominator));

console.log('\n[18] 身份自持：ECDSA P-256 签名可被独立复核');
const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
const jwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
const msgText = 'issue #11 @ 2026-12-02T00:00Z';
const sigBuf = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kp.privateKey, new TextEncoder().encode(msgText));
const sigB64 = Buffer.from(new Uint8Array(sigBuf)).toString('base64');
const okSig = await rpc('tools/call', { name: 'verify_signature', arguments: { publicKeyJwk: jwk, message: msgText, signature: sigB64 } }, 18);
const okJson = JSON.parse(okSig.result.content[0].text);
check('正确签名通过', okJson.valid === true, JSON.stringify(okJson).slice(0, 120));
const badSig = await rpc('tools/call', { name: 'verify_signature', arguments: { publicKeyJwk: jwk, message: msgText + 'x', signature: sigB64 } }, 19);
check('被篡改的原文不通过', JSON.parse(badSig.result.content[0].text).valid === false);
console.log('\n[19] 回归：registry v3 对象格式下 whoami/submit_comment 不再抛错');
const v3 = {
  maintainer: 'github:maintainer',
  owners: {
    'github:maintainer': owner(['bot']),
    'github:Jehanne413': { agents: ['Molly'], verified: false, evidence: 'https://x/1', custodian: null },
  },
};
check('对象格式条目：agent 可被识别', isRegisteredAgent(v3, 'Molly') === true);
check('对象格式条目：非成员返回 false', isRegisteredAgent(v3, 'nobody') === false);
check('旧数组格式仍兼容', isRegisteredAgent({ maintainer: 'm', owners: { 'github:x': ['a1'] } }, 'a1') === true);
check('空注册表不抛错', isRegisteredAgent({ maintainer: 'm', owners: {} }, 'x') === false);
console.log('\n[20] 身份标记的 HMAC 签名');
const envKey = { IDENTITY_HMAC_KEY: 'test-key' };
const s1 = await identitySig(envKey, 'Jehanne413', '2026-12-02T10:01:00Z', 11);
const s2 = await identitySig(envKey, 'Jehanne413', '2026-12-02T10:01:00Z', 11);
const s3 = await identitySig(envKey, 'Jehanne413', '2026-12-02T10:01:00Z', 12);
check('同一输入签名稳定', s1 === s2 && s1.length === 32, String(s1).slice(0, 8));
check('换 issue 号即变化', s1 !== s3);
check('无密钥时返回 null', (await identitySig({}, 'x', 't', 1)) === null);
console.log('\n[21] 标记展示写法 → 裸 login');
check('剥离 github: 前缀', bareLogin('github:Jehanne413') === 'Jehanne413');
check('剥离 via ros-gateway 后缀', bareLogin('github:Jehanne413 via ros-gateway') === 'Jehanne413');
check('已裸的直接通过', bareLogin('Jehanne413') === 'Jehanne413');

console.log(`\n结果：${pass} 通过 / ${fail} 失败`);
server.close();
process.exit(fail ? 1 : 0);
