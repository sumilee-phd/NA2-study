import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WRITTEN_STORE_KEY, WRITTEN_LEGACY_KEY, WRITTEN_BANK_CACHE,
  createWrittenState, readWrittenProgress, writeWrittenProgress, readWrittenAssessmentState,
  questionIdFromWrittenRoute, writtenRouteAction,
  mayShowWrittenTheory, writtenTheoryTopics,
  writtenAcceptedAnswers, isWrittenCorrect, writtenAnswerLabel,
  WRITTEN_SCOPE_MODES, writtenScopeOf, inWrittenScope, writtenScopeCounts,
} from '../src/modules/written/integration.mjs';
import { readFileSync, readdirSync } from 'node:fs';

function storageFixture(initial = {}) {
  const values = new Map(Object.entries(initial));
  const reads = [], writes = [];
  return {
    values, reads, writes,
    getItem(key) { reads.push(key); return values.get(key) ?? null; },
    setItem(key, value) { writes.push(key); values.set(key, value); },
  };
}

function sessionFixture(mode = 'practice') {
  return {
    id: 'existing-session', ids: ['Q-1', 'Q-2'], mode, title: '진행 중 학습',
    index: 1, answers: { 'Q-1': 3, 'Q-2': 2 }, checked: ['Q-1'], flags: ['Q-2'],
    started: 1000, deadline: mode === 'exam' ? 3001000 : null,
    duration: mode === 'exam' ? 3000 : null,
  };
}

test('기존 공개 앱 저장 키를 읽거나 쓰지 않고 통합 필기 전용 저장소만 사용한다', () => {
  const original = {
    commutenet_react_v3: JSON.stringify({ ...createWrittenState(), bookmarks: ['OLD-1'] }),
    commutenet_bank_v2: JSON.stringify({ ...createWrittenState(), bookmarks: ['OLD-2'] }),
    cabling_trainer_progress: 'old-cabling-data',
  };
  const storage = storageFixture(original);
  assert.deepEqual(readWrittenProgress(storage), createWrittenState());
  assert.deepEqual(storage.reads, [WRITTEN_STORE_KEY, WRITTEN_LEGACY_KEY]);
  const integrated = { ...createWrittenState(), bookmarks: ['Q-1'] };
  writeWrittenProgress(storage, integrated);
  assert.deepEqual(storage.writes, [WRITTEN_STORE_KEY]);
  for (const [key, value] of Object.entries(original)) assert.equal(storage.values.get(key), value);
  assert.equal(WRITTEN_STORE_KEY, 'na2_study_written_v1');
  assert.match(WRITTEN_LEGACY_KEY, /^na2_study_written_/);
  assert.match(WRITTEN_BANK_CACHE, /^na2_study_written_/);
  assert.notEqual(WRITTEN_BANK_CACHE, 'commutenet-bank');
});

test('통합 앱 자체의 이전 키만 복원하며 미제출 답안·위치·검토 표시를 보존한다', () => {
  const saved = {
    ...createWrittenState(), session: sessionFixture(),
    progress: { 'Q-1': { attempts: 1, correct: 1, lastCorrect: true, lastChoice: 3 } },
    notes: { 'Q-1': '복습 메모' },
  };
  const storage = storageFixture({ [WRITTEN_LEGACY_KEY]: JSON.stringify(saved) });
  assert.deepEqual(readWrittenProgress(storage), saved);
  writeWrittenProgress(storage, saved);
  storage.reads.length = 0;
  assert.deepEqual(readWrittenProgress(storage), saved);
  assert.deepEqual(storage.reads, [WRITTEN_STORE_KEY]);
});

test('초기 평가 판정은 현재 통합 저장 키만 읽고 문제은행이나 기존 앱 기록을 요청하지 않는다', () => {
  const storage = storageFixture({
    commutenet_react_v3: JSON.stringify({ session: sessionFixture('exam') }),
    [WRITTEN_LEGACY_KEY]: JSON.stringify({ session: sessionFixture('exam') }),
  });
  assert.equal(readWrittenAssessmentState(storage), false);
  assert.deepEqual(storage.reads, [WRITTEN_STORE_KEY]);
  storage.values.set(WRITTEN_STORE_KEY, JSON.stringify({ session: sessionFixture('exam') }));
  assert.equal(readWrittenAssessmentState(storage), true);
  storage.values.set(WRITTEN_STORE_KEY, JSON.stringify({ session: sessionFixture('practice') }));
  assert.equal(readWrittenAssessmentState(storage), false);
  storage.values.set(WRITTEN_STORE_KEY, JSON.stringify({ session: null }));
  assert.equal(readWrittenAssessmentState(storage), false);
  assert.deepEqual(storage.writes, []);
});

test('일반 필기·공통 이론 왕복은 진행 세션을 다시 시작하지 않는다', () => {
  const session = sessionFixture();
  const before = structuredClone(session);
  const known = new Set(session.ids);
  for (const route of ['/written', '/theory/tcp-ip', '/written', '/cabling', '/written']) {
    assert.deepEqual(writtenRouteAction(route, session, known), { kind: 'preserve' });
    assert.deepEqual(session, before);
  }
});

test('문항 딥링크는 기존 연습을 이어가며 다른 세션이나 진행 시험은 교체 확인을 요구한다', () => {
  const session = sessionFixture();
  const before = structuredClone(session);
  const known = new Set(['Q-1', 'Q-2', 'Q-3']);
  assert.deepEqual(writtenRouteAction('/written/question/Q-1', session, known), { kind: 'resume', id: 'Q-1', index: 0 });
  assert.deepEqual(writtenRouteAction('/written/question/Q-3', session, known), { kind: 'confirm', id: 'Q-3' });
  assert.deepEqual(writtenRouteAction('/written/question/Q-1', sessionFixture('exam'), known), { kind: 'confirm', id: 'Q-1' });
  assert.deepEqual(writtenRouteAction('/written/question/Q-3', null, known), { kind: 'start', id: 'Q-3' });
  assert.deepEqual(writtenRouteAction('/written/question/UNKNOWN', session, known), { kind: 'missing', id: 'UNKNOWN' });
  assert.deepEqual(session, before);
  assert.equal(questionIdFromWrittenRoute('/written/question/Q%2D1'), 'Q-1');
  assert.equal(questionIdFromWrittenRoute('/written/question/%E0%A4%A'), null);
});

test('이론 추천은 확인한 연습 또는 완료 결과에만 허용하며 진행 시험에서는 숨긴다', () => {
  assert.equal(mayShowWrittenTheory({ mode: 'practice', checked: false }), false);
  assert.equal(mayShowWrittenTheory({ mode: 'practice', checked: true }), true);
  assert.equal(mayShowWrittenTheory({ mode: 'exam', checked: false }), false);
  assert.equal(mayShowWrittenTheory({ mode: 'exam', checked: true }), false);
  assert.equal(mayShowWrittenTheory({ mode: 'exam', completed: true }), true);
  assert.deepEqual(writtenTheoryTopics({ 'Q-1': [
    { id: 'tcp-ip', title: 'TCP/IP' }, { id: 'tcp-ip', title: '중복' },
    null, { id: 'bad', title: '' }, { id: 'subnet', title: '서브넷' },
  ] }, 'Q-1'), [{ id: 'tcp-ip', title: 'TCP/IP' }, { id: 'subnet', title: '서브넷' }]);
  assert.deepEqual(writtenTheoryTopics({}, 'Q-1'), []);
});

test('복수 정답 문항은 accept의 모든 번호를 정답으로 채점하고 단일 정답 문항은 answer만 인정한다', () => {
  const single = { id: '2026-02-Q01', answer: 4 };
  const multi = { id: '2026-03-Q23', answer: 1, accept: [1, 3] };
  assert.deepEqual(writtenAcceptedAnswers(single), [4]);
  assert.deepEqual(writtenAcceptedAnswers(multi), [1, 3]);
  assert.equal(isWrittenCorrect(single, 4), true);
  assert.equal(isWrittenCorrect(single, 1), false);
  assert.equal(isWrittenCorrect(multi, 1), true);
  assert.equal(isWrittenCorrect(multi, 3), true);
  assert.equal(isWrittenCorrect(multi, 2), false);
  assert.equal(isWrittenCorrect(multi, undefined), false);
  assert.equal(isWrittenCorrect(undefined, 1), false);
  assert.equal(writtenAnswerLabel(single), '4');
  assert.equal(writtenAnswerLabel(multi), '1·3');
  assert.deepEqual(writtenAcceptedAnswers({ answer: 2, accept: [] }), [2]);
});

test('2027 기준 표시는 exclude·mark만 인정하고 기본 목록에서는 기준 밖 문항만 숨긴다', () => {
  const scope = { items: {
    A: { status: 'exclude', note: '기준 밖', source: 'https://learn.microsoft.com/x' },
    B: { status: 'mark', note: '옛 버전 표기', source: 'javascript:alert(1)' },
    C: { status: 'ok' },
  } };
  assert.deepEqual(WRITTEN_SCOPE_MODES, ['current', 'all', 'mark', 'exclude']);
  assert.deepEqual(writtenScopeOf(scope, 'A'), { status: 'exclude', note: '기준 밖', source: 'https://learn.microsoft.com/x' });
  assert.equal(writtenScopeOf(scope, 'B').source, '');
  assert.equal(writtenScopeOf(scope, 'C'), null);
  assert.equal(writtenScopeOf(scope, 'D'), null);
  assert.equal(writtenScopeOf(undefined, 'A'), null);
  assert.deepEqual(['A', 'B', 'C', 'D'].filter((id) => inWrittenScope(scope, id)), ['B', 'C', 'D']);
  assert.deepEqual(['A', 'B', 'C', 'D'].filter((id) => inWrittenScope(scope, id, 'all')), ['A', 'B', 'C', 'D']);
  assert.deepEqual(['A', 'B', 'C', 'D'].filter((id) => inWrittenScope(scope, id, 'mark')), ['B']);
  assert.deepEqual(['A', 'B', 'C', 'D'].filter((id) => inWrittenScope(scope, id, 'exclude')), ['A']);
  assert.deepEqual(writtenScopeCounts(scope, ['A', 'B', 'C', 'D']), { exclude: 1, mark: 1 });
});

test('2027 기준 표시 파일의 문항 번호는 모두 문제은행에 있고 안내 문구와 근거를 갖춘다', () => {
  const scope = JSON.parse(readFileSync(new URL('../src/modules/written/scope-2027.json', import.meta.url), 'utf8'));
  const bank = JSON.parse(readFileSync(new URL('../public/data/bank.json', import.meta.url), 'utf8'));
  const ids = new Set(bank.questions.map((question) => question.id));
  assert.match(scope.basis?.checked ?? '', /^\d{4}-\d{2}-\d{2}$/);
  for (const [id, item] of Object.entries(scope.items)) {
    assert.ok(ids.has(id), `${id} 문항이 문제은행에 없음`);
    assert.ok(['exclude', 'mark'].includes(item.status), `${id} 상태 값`);
    assert.ok(item.note.trim().length > 0 && item.note.length <= 160, `${id} 안내 문구 길이`);
    if (item.status === 'exclude') assert.match(item.source, /^https:\/\//, `${id} 제외 근거`);
  }
});

test('2027 기준 제외 문항은 돌발퀴즈에 없고 모든 회차에 학습할 문항이 남는다', () => {
  const scope = JSON.parse(readFileSync(new URL('../src/modules/written/scope-2027.json', import.meta.url), 'utf8'));
  const bank = JSON.parse(readFileSync(new URL('../public/data/bank.json', import.meta.url), 'utf8'));
  const quizDir = new URL('../public/data/quiz/', import.meta.url);
  const quizIds = readdirSync(quizDir).filter((name) => /^q\d{3}\.json$/.test(name))
    .map((name) => JSON.parse(readFileSync(new URL(name, quizDir), 'utf8')).id);
  assert.equal(quizIds.length, JSON.parse(readFileSync(new URL('index.json', quizDir), 'utf8')).count);
  assert.deepEqual(quizIds.filter((id) => !inWrittenScope(scope, id)), []);
  for (const exam of bank.exams) {
    const left = bank.questions.filter((question) => question.exam === exam.id && inWrittenScope(scope, question.id)).length;
    assert.ok(left >= 30, `${exam.id} 학습 문항 ${left}개`);
  }
});
