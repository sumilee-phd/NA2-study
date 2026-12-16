import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { cards, written, repeated, recentCards, labs, selectedCards, checkInput, wrap } from '../src/cram/deck.mjs';
import sets from '../src/content/oneday-written.json' with { type:'json' };

test('뽀개기 필기 출처가 최신 문제은행·정답 보정·학습 제외 기준과 일치한다', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/cram-sources.mjs',import.meta.url)), '--check']);
  assert.deepEqual(new Set(repeated.map(c => c.id)), new Set([...sets.sets.repeat2.ids,...sets.sets.repeat3.ids]));
  assert.deepEqual(written, [...repeated, ...recentCards]);
  for (const c of repeated) {
    assert.equal(c.times, new Set(c.refs.map(id => id.split('-Q')[0])).size);
    assert.ok(c.refs.includes(c.id));
  }
  assert.equal(written[0].answer,'Adaptive ARQ');
  assert.equal(written[0].times,6);
  assert.equal(selectedCards('필기','3회 이상').length,94);
  assert.equal(selectedCards('필기','4회 이상').length,34);
});
test('2026년 1~4회의 새 주제 카드는 학습 대상 원문을 가리키고 반복 출제 문항 뒤에 최근 회차부터 놓인다', () => {
  const scope = JSON.parse(readFileSync(new URL('../src/modules/written/scope-2027.json',import.meta.url),'utf8'));
  const repeatedRefs = new Set(repeated.flatMap(c => c.refs));
  const exams = recentCards.map(c => c.refs[0].slice(0,7));
  assert.deepEqual(exams, [...exams].sort().reverse());
  assert.deepEqual([...new Set(exams)], ['2026-04','2026-03','2026-02','2026-01']);
  for (const c of recentCards) {
    const [ref] = c.refs;
    assert.match(ref, /^2026-0[1-4]-Q\d\d$/);
    assert.equal(c.times, 1);
    assert.ok(c.id === ref || c.id.startsWith(ref + '/'), c.id);
    assert.notEqual(scope.items[ref]?.status, 'exclude', ref);
    assert.ok(!repeatedRefs.has(ref), ref);
    assert.ok(['네트워크일반','TCP/IP','NOS','네트워크운용기기'].includes(c.subject));
  }
  assert.equal(recentCards.length, 126);
  assert.equal(selectedCards('필기','2026년 4회').length, 69);
  assert.equal(selectedCards('필기','2026년 4회').length + selectedCards('필기','2026년 1~3회').length, recentCards.length);
  assert.equal(selectedCards('실기','2026년 4회').length, 0);
  assert.equal(labs.filter(c => c.subject === '단답형').length, 67);
});
test('각 영역·과목·저장 목록은 출제 회차 수 내림차순이고 한 영역이 끝나면 다음 영역으로 이동한다', () => {
  const saved = new Set(cards.filter((_,i) => i%3 === 0).map(c => c.id));
  assert.equal(selectedCards('저장','',saved).length,saved.size);
  assert.equal(selectedCards('전체','')[written.length].id,labs[0].id);
  assert.equal(labs[0].times,19);
  assert.equal(labs[0].answer,'T568B');
  const topics = new Map();
  for (const c of labs) {
    assert.ok(c.times > 0 && c.times <= 19 && c.topic);
    if (topics.has(c.topic)) assert.equal(c.times, topics.get(c.topic));
    topics.set(c.topic,c.times);
  }
  for (const track of ['전체','필기','실기','저장']) {
    for (const filter of ['', 'Windows','라우터','단답형','케이블','NOS','TCP/IP']) {
      const list = selectedCards(track, filter, saved);
      for (const [i,c] of list.entries()) {
        if (filter) assert.equal(c.subject,filter);
        if (list[i-1]?.track === c.track) assert.ok(list[i-1].times >= c.times);
      }
    }
  }
  assert.equal(wrap(cards.length,cards.length),0);
  assert.equal(wrap(-1,cards.length),cards.length-1);
  assert.equal(wrap(1,1),0);
  assert.equal(wrap(0,0),0);
});
test('모든 문답은 화면의 답을 그대로 입력할 수 있다', () => {
  assert.equal(new Set(cards.map(c => c.id)).size,cards.length);
  assert.equal(new Set(cards.map(c => c.question)).size,cards.length);
  for (const {question,answer,note} of cards) {
    assert.ok(question.trim() && note.trim() && answer.trim());
    assert.equal(checkInput(answer,answer),'match',answer);
    assert.equal(checkInput(' '+answer.normalize('NFD')+' ',answer),'match',answer);
    assert.equal(checkInput('',answer),'pending');
  }
  assert.equal(checkInput('chmod -r','chmod -R'),'retry');
  assert.equal(checkInput('ip   route','ip route'),'match');
  assert.equal(checkInput('iproute','ip route'),'retry');
});
