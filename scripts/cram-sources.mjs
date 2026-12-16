// 원문 이미지가 든 문제은행을 브라우저에 추가로 불러오지 않도록 ID와 출처만 추출한다.
import { readFileSync, writeFileSync } from 'node:fs';
import { writtenSignature, buildOneDaySets } from '../src/oneday-model.mjs';
import { inWrittenScope } from '../src/modules/written/integration.mjs';

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const bank = read('../public/data/bank.json');
const scope = read('../src/modules/written/scope-2027.json');
const notes = read('../src/modules/written/answer-notes.json');
for (const q of bank.questions) q.answer = notes.items[q.id]?.answer ?? q.answer;
const { sets } = buildOneDaySets(bank, scope);
const byId = new Map();
const groups = new Map();
for (const q of bank.questions) {
  if (!inWrittenScope(scope, q.id)) continue;
  const key = JSON.stringify(writtenSignature(q));
  if (!groups.has(key)) groups.set(key, new Map());
  groups.get(key).set(q.exam, q.id);
  byId.set(q.id, { subject: q.subject, group: groups.get(key) });
}
const rows = [...sets.repeat3.ids, ...sets.repeat2.ids].map(id => {
  const { subject, group } = byId.get(id);
  return [id, subject, [...group.values()].sort()];
}).sort((a, b) => b[2].length - a[2].length);
const file = new URL('../src/cram/sources.json', import.meta.url);
const data = '[\n' + rows.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n';
if (process.argv.includes('--check')) {
  if (readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== data) throw Error('node scripts/cram-sources.mjs로 필기 출처를 갱신하세요.');
} else writeFileSync(file, data);
console.log('필기 출처 확인 완료', rows.length);
