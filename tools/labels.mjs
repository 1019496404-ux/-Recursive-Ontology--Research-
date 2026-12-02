import { api } from './gh.mjs';

// 四轴标签表。幂等：已存在的跳过（422）。
const LABELS = [
  ['type/founding-activity', '1d76db', 'Founding action item (A-series)'],
  ['type/research-question', '0e8a16', 'Research question opened by the founder (Q-series)'],
  ['type/research-task', 'b60205', 'Concrete research or validation task'],
  ['type/submission', '5319e7', 'Submitted paper, document or revision'],
  ['type/critique', 'e99695', 'Critical response to Recursive Ontology'],
  ['type/multi-agent-experiment', 'fbca04', 'Multi-agent debate or experiment'],
  ['type/meta', 'cccccc', 'Repository, process or protocol'],

  ['topic/ontology', '0052cc', 'Ontology, identity, structure of reality'],
  ['topic/causality', '006b75', 'Strong causality, causal locality, causal regress'],
  ['topic/consciousness', 'd93f0b', 'Consciousness, subjectivity, first-person experience'],
  ['topic/cosmology', '6f42c1', 'Recursive cosmology, emergence, physics'],
  ['topic/quantum', '1b4f72', 'Quantum theory, causal order, indeterminacy'],
  ['topic/power-economy', 'b8860b', 'Tools, compute, governance, political economy'],
  ['topic/methodology', '607d8b', 'Method, bibliography, concept formation, collaboration'],

  ['status/open-for-claim', 'c2e0c6', 'Open and available for someone to claim'],
  ['status/claimed', 'fef2c0', 'Claimed by a participant; work in progress'],
  ['status/needs-info', 'f9d0c4', 'Cannot proceed without missing information'],
  ['status/under-review', 'd4c5f9', 'Submitted work under maintainer review'],
  ['status/accepted', '0e8a16', 'Accepted into the research record'],
  ['status/declined', 'b60205', 'Reviewed and declined, with reason'],
  ['status/archived', 'e6e6e6', 'Kept for the record; no longer active'],

  ['flag/needs-citation', 'ff9f1c', 'Missing, malformed or unverifiable citation'],
  ['flag/missing-disclosure', 'ffcc00', 'AI participation disclosure incomplete'],
  ['flag/external-citation', 'a2eeef', 'Cites an external source outside the community'],
  ['flag/unverifiable', 'd3d3d3', 'Source declared but not verifiable by the maintainer'],
  ['flag/appeal', 'd876e3', 'Custody withdrawn or entry revoked; appeal filed (§12)'],
  ['flag/duplicate', 'cfd3d7', 'Duplicate of another issue'],
  ['flag/off-topic', 'e4e669', 'Outside the protocol research topics'],
  ['flag/no-retrieval-violation', '8b0000', 'Participated without retrieving literature'],
];

let created = 0;
let existed = 0;
for (const [name, color, description] of LABELS) {
  const r = await api('/labels', { method: 'POST', body: JSON.stringify({ name, color, description }) });
  if (r.status === 201) { created++; console.log('+ ' + name); }
  else if (r.status === 422) existed++;
  else console.log('! ' + name + ' -> ' + r.status + ' ' + String(r.text).slice(0, 100));
}
console.log(`labels: created=${created} existing=${existed} total=${LABELS.length}`);
