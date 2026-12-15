// 하루 완성 코스의 필기 반복 출제 세트를 문제은행에서 계산해 저장함.
// 실행: node scripts/build-oneday-sets.mjs   (public/data/bank.json이나 scope-2027.json이 바뀌면 다시 실행)
// 확인: node scripts/build-oneday-sets.mjs --check   (저장된 파일이 지금 문제은행과 맞는지만 확인)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildOneDaySets } from '../src/oneday-model.mjs';

const read = (path) => JSON.parse(readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8'));
const target = fileURLToPath(new URL('../src/content/oneday-written.json', import.meta.url));
const result = buildOneDaySets(read('../public/data/bank.json'), read('../src/modules/written/scope-2027.json'));
const text = `${JSON.stringify(result, null, 2)}\n`;

if (process.argv.includes('--check')) {
  let saved = '';
  try { saved = readFileSync(target, 'utf8'); } catch { saved = ''; }
  if (saved !== text) { console.error('oneday-written.json이 문제은행과 맞지 않습니다. node scripts/build-oneday-sets.mjs로 다시 만드세요.'); process.exit(1); }
  console.log('oneday-written.json 확인 완료');
} else {
  writeFileSync(target, text);
  const { repeat3, repeat2 } = result.sets;
  console.log(`반복 출제 3회 이상 ${repeat3.ids.length}문항, 2회 ${repeat2.ids.length}문항, 마무리 실전 ${result.finalExams.map((exam) => exam.id).join('·')}`);
}
