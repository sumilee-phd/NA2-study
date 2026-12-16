import test from 'node:test';
import assert from 'node:assert/strict';
import { pronounce } from '../src/cram/pronounce.mjs';
import { cards } from '../src/cram/deck.mjs';

test('음성 변환은 전체 문항의 질문, 정답, 해설 원문을 변경하지 않는다', () => {
  const before = JSON.stringify(cards);
  assert.equal(cards.length, 469);
  for (const {question, answer, note} of cards) {
    for (const text of [question, answer, note]) {
      const spoken = pronounce(text);
      assert.ok(spoken.length > 0 && !/undefined|NaN|null/.test(spoken), text);
    }
    assert.doesNotMatch(pronounce(answer), /[A-Za-z]/, answer);
  }
  assert.equal(JSON.stringify(cards), before);
  assert.equal(pronounce('일반적인 전송 방식은?'), '일반적인 전송 방식은?');
});

test('약어·단위와 TCP 상태를 구별한다', () => {
  assert.equal(pronounce('Adaptive ARQ'), '어댑티브 에이알큐');
  assert.equal(pronounce('TCP/IP'), '티씨피 슬래시 아이피');
  assert.equal(pronounce('OSI IPv4 IPv6'), '오에스아이 아이피브이포 아이피브이식스');
  assert.equal(pronounce('SYN_RECEIVED'), '에스와이엔 언더스코어 리시브드');
  assert.equal(pronounce('syn SYN+ACK FIN'), '에스와이엔 에스와이엔 플러스 에이씨케이 에프아이엔');
  assert.equal(pronounce('IPv6는 ipv6를'), '아이피브이식스는 아이피브이식스를');
  assert.equal(pronounce('100 Mbps'), '100 메가비피에스');
  assert.equal(pronounce('7.085 ms'), '칠 쩜 영 팔 오 밀리초');
});

test('IP 주소, 접두사와 생략한 IPv6 블록을 보존한다', () => {
  assert.equal(pronounce('192.168.0.1/24'), '백구십이 쩜 백육십팔 쩜 영 쩜 일 슬래시 이십사');
  assert.equal(pronounce('/8 /16 /24'), '슬래시 팔 슬래시 십육 슬래시 이십사');
  assert.equal(pronounce('ff00::/8'), '에프 에프 영 영 이중 콜론 슬래시 팔');
  assert.equal(pronounce('2000:AB:1::1:2'), '이 영 영 영 콜론 에이 비 콜론 일 이중 콜론 일 콜론 이');
  assert.equal(pronounce('10.0.0.1 255.255.255.0'), '십 쩜 영 쩜 영 쩜 일, 이백오십오 쩜 이백오십오 쩜 이백오십오 쩜 영');
});

test('명령어의 경로·기호와 대문자 옵션을 구별한다', () => {
  assert.equal(pronounce('/etc/shadow'), '슬래시 이티씨 슬래시 섀도');
  assert.equal(pronounce('ipconfig /flushdns'), '아이피 컨피그 슬래시 플러시 디엔에스');
  assert.equal(pronounce('chmod -R 755'), '씨에이치 모드 하이픈 대문자 알 칠 오 오');
  assert.notEqual(pronounce('-R'), pronounce('-r'));
  assert.equal(pronounce('show ip route'), '쇼 아이피 라우트');
  assert.equal(pronounce('rwxr-xr--'), '알 더블유 엑스 알 하이픈 엑스 알 하이픈 하이픈');
  assert.equal(pronounce(':q!'), '콜론 큐 느낌표');
  assert.equal(pronounce('1000BASE-SX'), '천 베이스 에스엑스');
  assert.equal(pronounce('10GBASE-SR'), '십 기가 베이스 에스알');
});

test('T568B 여덟 가닥의 색과 순서를 구분한다', () => {
  assert.equal(pronounce('T568B'), '티 오 육 팔 비');
  assert.equal(pronounce('흰주 주 흰초 파 흰파 초 흰갈 갈'), '흰 주황, 주황, 흰 초록, 파랑, 흰 파랑, 초록, 흰 갈색, 갈색');
});
