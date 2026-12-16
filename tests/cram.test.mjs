import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cards, written, labs, selectedCards, checkInput, wrap } from '../src/cram/deck.mjs';
import sets from '../src/content/oneday-written.json' with { type:'json' };

test('뽀개기 필기 출처가 최신 문제은행·정답 보정·학습 제외 기준과 일치한다', () => {
  execFileSync(process.execPath, [fileURLToPath(new URL('../scripts/cram-sources.mjs',import.meta.url)), '--check']);
  assert.deepEqual(new Set(written.map(c => c.id)), new Set([...sets.sets.repeat2.ids,...sets.sets.repeat3.ids]));
  for (const c of written) {
    assert.equal(c.times, new Set(c.refs.map(id => id.split('-Q')[0])).size);
    assert.ok(c.refs.includes(c.id));
  }
  assert.equal(written[0].answer,'Adaptive ARQ');
  assert.equal(written[0].times,6);
  assert.equal(selectedCards('필기','3회 이상').length,94);
  assert.equal(selectedCards('필기','4회 이상').length,34);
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
