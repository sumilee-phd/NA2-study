import test from 'node:test';
import assert from 'node:assert/strict';
import { narrate } from '../src/cram/narration.mjs';
import { written } from '../src/cram/deck.mjs';

function session(t, params={}, voices=[{lang:'en-US'},{lang:'ko-KR'},{lang:'ko_KR',localService:true}]) {
  t.mock.timers.enable({apis:['setTimeout']});
  const logs = { lines:[], phases:[], errors:[], done:0, cancelled:0 };
  const env = {
    speechSynthesis: {
      getVoices: () => voices,
      speak(line) { logs.lines.push(line); line.onstart(); },
      cancel() { logs.cancelled++; },
    },
    SpeechSynthesisUtterance: class { constructor(text) {this.text=text;} },
  };
  const stop = narrate({
    card:written[0], rate:1.2, includeNote:true, think:true,
    onPhase: phase => logs.phases.push(phase),
    onDone: () => logs.done++,
    onError: text => logs.errors.push(text),
    ...params,
  }, env);
  return {logs, stop, tick: n => t.mock.timers.tick(n)};
}

test('음성은 읽기가 끝난 뒤에만 다음 단계로 이동하고 3초의 생각 시간을 지킨다', t => {
  const {logs, stop, tick}=session(t);
  const [q]=logs.lines;
  assert.equal(q.voice.localService,true);
  assert.equal(q.lang,'ko-KR');
  assert.equal(q.rate,1.2);
  tick(11000);
  assert.equal(logs.lines.length,1);
  q.onend(); tick(2999);
  assert.equal(logs.lines.length,1);
  tick(1);
  assert.match(logs.lines[1].text,/정답은, 어댑티브 에이알큐/);
  logs.lines[1].onend(); tick(450);
  assert.match(logs.lines[2].text,/회선 상태/);
  tick(15000);
  assert.equal(logs.done,0);
  logs.lines[2].onend(); tick(950);
  assert.equal(logs.done,1);
  assert.deepEqual(logs.phases,['question','wait','answer','note','done']);
  stop();
});

test('정지하거나 문항을 바꾼 후 이전 음성의 종료·오류 이벤트를 무시한다', t => {
  const {logs, stop, tick}=session(t);
  const {onend,onerror}=logs.lines[0];
  stop(); onend(); onerror({error:'interrupted'}); tick(61000);
  assert.equal(logs.cancelled,1);
  assert.equal(logs.lines.length,1);
  assert.equal(logs.errors.length,0);
  assert.equal(logs.done,0);
});

test('해설을 끄면 정답 뒤에 바로 넘어가며 기기의 빈 음성 목록을 허용한다', t => {
  const {logs,tick,stop}=session(t,{from:'answer',includeNote:false},[]);
  assert.match(logs.lines[0].text,/정답은/);
  logs.lines[0].onend(); tick(950);
  assert.equal(logs.lines.length,1);
  assert.equal(logs.done,1);
  stop();
});

test('대기 중 재생을 종료하면 다음 문장을 읽지 않는다', t => {
  const {logs,stop,tick}=session(t);
  logs.lines[0].onend();stop();tick(5000);
  assert.equal(logs.lines.length,1);
});

test('응답하지 않는 음성 엔진은 멈추고 사용자에게 알린다',t => {
  const {logs,tick}=session(t);
  tick(60000);
  assert.equal(logs.done,0);
  assert.equal(logs.cancelled,1);
  assert.equal(logs.errors.length,1);
});

test('한국어 음성이 없는 경우 영문 음성으로 재생하지 않는다',t=>{
  const {logs}=session(t,{},[{lang:'en'}]);
  assert.equal(logs.lines.length,0);
  assert.match(logs.errors[0],/한국어/);
});
