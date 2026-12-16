import sources from './sources.json' with { type: 'json' };
import frequent from './written-frequent.mjs';
import network from './written-twice-network.mjs';
import systems from './written-twice-systems.mjs';
import practical from './practical.mjs';
import recent from './written-recent.mjs';

const text = { ...frequent, ...network, ...systems };
// 반복 출제 문항(2회 이상) 뒤에 2026년 1~4회에 한 번 나온 문항의 주제 카드를 최근 회차부터 붙인다.
export const repeated = sources.map(([id, subject, refs]) => {
  const [question, answer, note] = text[id];
  return { id, track: '필기', subject, refs, times: refs.length, question, answer, note };
});
export const recentCards = recent.map(([id, subject, question, answer, note]) => (
  { id, track: '필기', subject, refs: [id.split('/')[0]], times: 1, question, answer, note }));
export const written = [...repeated, ...recentCards];
export const labs = practical.map(([subject, topic, times, question, answer, note]) => ({
  id: 'lab/' + question, track: '실기', subject, topic, times, question, answer, note,
})).sort((a,b) => b.times - a.times);

export const cards = [...written, ...labs];
export const sections = {
  '전체': cards, '필기': written, '실기': labs,
};
export const subjectOptions = {
  '필기': ['네트워크일반', 'TCP/IP', 'NOS', '네트워크운용기기'],
  '실기': ['케이블', 'Windows', '단답형', '라우터'],
};
export function selectedCards(track, filter, saved) {
  const rows = track === '저장' ? cards.filter(item => saved.has(item.id)) : sections[track];
  if (filter === '3회 이상') return rows.filter(item => item.times >= 3);
  if (filter === '4회 이상') return rows.filter(item => item.times >= 4);
  if (filter === '2026년 4회') return rows.filter(item => item.times === 1 && item.refs?.[0].startsWith('2026-04'));
  if (filter === '2026년 1~3회') return rows.filter(item => item.times === 1 && item.refs && !item.refs[0].startsWith('2026-04'));
  return filter ? rows.filter(item => item.subject === filter) : rows;
}

// 화면에 표시한 형식을 연습한다. 대소문자가 중요한 명령·경로를 구별한다.
export function checkInput(value, answer) {
  const clean = value.normalize('NFC').trimStart().replace(/ +/g,' ');
  if (clean.trimEnd() === answer) return 'match';
  return answer.startsWith(clean) ? 'pending' : 'retry';
}
export function wrap(index, length) {
  return length ? (index % length + length) % length : 0;
}
