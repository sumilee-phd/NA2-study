import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { cards, written, labs } from '../src/cram/deck.mjs';
import { pronounce } from '../src/cram/pronounce.mjs';
import recordings from '../src/cram/recordings.json' with { type:'json' };
import { atTime, programFor, joinParts } from '../src/cram/program.mjs';

function digest(b) { return createHash('sha256').update(b).digest('hex'); }
const audio = file => readFileSync(new URL('../public/audio/'+file,import.meta.url));

test('공개 MP3 3개가 최신 문항 발음 및 파일 해시와 일치한다',()=>{
  const lines = cards.map(c=>[c.track,pronounce(c.question),'정답은, '+pronounce(c.answer)+'.',pronounce(c.note)]);
  assert.equal(digest(JSON.stringify(lines)),recordings.source);
  for (const deck of [cards,written,labs]) {
    const program = programFor(deck,false,true);
    const bytes = audio(program.source.file);
    assert.equal(program.times.length,deck.length);
    assert.equal(digest(bytes),program.source.hash);
    assert.equal(bytes.length,144*Math.round(program.duration/.024));
    for (let i=0;i<bytes.length;i+=144) {
      if (bytes[i]!==255 || bytes[i+1]!==243 || bytes[i+4]!==0) assert.fail('프레임 형식 오류 '+i);
    }
    for (const [i,[q,a,n]] of program.times.entries()) {
      assert.ok(q<a && a<n && n<(program.times[i+1]?.[0]??program.duration));
      assert.deepEqual(atTime(program.times,q),{index:i,phase:'question'});
      assert.equal(atTime(program.times,a).phase,'answer');
      assert.equal(atTime(program.times,n).phase,'note');
    }
  }
});

test('필기에서 실기로 전환하고 실기 문항 전체를 탐색할 수 있다',()=>{
  const all = programFor(cards,false,true);
  const lab = programFor(labs,false,true);
  assert.equal(lab.times.length,106);
  assert.equal(all.times.length,469);
  assert.equal(atTime(all.times,all.times[written.length][0]).index,363);
  assert.equal(atTime(lab.times,lab.duration-.1).index,105);
  assert.equal(atTime(lab.times,0).index,0);
  assert.equal(programFor([],true,true),null);
});

test('저장 목록과 과목 필터에 따라 한 개의 MP3로 조립한다',()=>{
  for (const deck of [[written[10],labs[7],labs.at(-1)],labs.filter(c=>c.subject==='라우터'),[written[5]]]) {
    const source = new Blob([audio(programFor(deck,false,true).source.file)]);
    for(const think of [false,true]) for(const note of [false,true]) {
      const plan = programFor(deck,think,note);
      assert.ok(plan.parts.every(([start,end])=>start>=0 && start<end && end<=source.size));
      const clip = joinParts(plan,source);
      assert.equal(clip.size,Math.round(plan.duration/.024)*144);
      assert.equal(plan.times.length,deck.length);
      assert.equal(plan.times[0][0],0);
      assert.equal(plan.times.at(-1).length,note ? 3 : 2);
      if(think) assert.ok(plan.times[0][1] - programFor(deck,false,note).times[0][1] > 2.29);
    }
  }
});
