import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildOneDaySets, writtenSignature, splitWrittenText, finalExamIds, minutesOf, durationText, setProgress, wrongCount, latestRecord } from '../src/oneday-model.mjs';
import { writtenCourse, practicalCourse, PRACTICAL_QUESTION_COUNT, ONEDAY_TRACKS } from '../src/content/oneday.mjs';
import { ONE_DAY_COURSE } from '../src/content/practical.mjs';
import { TOPICS } from '../src/content/learning.mjs';
import { writtenCourseRoute, writtenRoundTitle } from '../src/modules/written/integration.mjs';
import { safeReturnPath, parseRoute } from '../src/learning-model.mjs';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const bank = read('../public/data/bank.json');
const scope = read('../src/modules/written/scope-2027.json');
const saved = read('../src/content/oneday-written.json');
const excluded = new Set(Object.entries(scope.items).filter(([, item]) => item.status === 'exclude').map(([id]) => id));
const byId = new Map(bank.questions.map((question) => [question.id, question]));

test('저장된 반복 출제 세트가 지금 문제은행에서 계산한 값과 같다', () => {
  assert.deepEqual(saved, buildOneDaySets(bank, scope));
});

test('세트 문항은 2027 기준 학습 문항이며 겹치지 않고 마무리 실전 회차를 쓰지 않는다', () => {
  const finals = new Set(saved.finalExams.map((exam) => exam.id));
  const all = [...saved.sets.repeat3.ids, ...saved.sets.repeat2.ids];
  assert.equal(new Set(all).size, all.length);
  assert.ok(saved.sets.repeat3.ids.length > 0 && saved.sets.repeat2.ids.length > 0);
  for (const id of all) {
    assert.ok(byId.has(id), id);
    assert.ok(!excluded.has(id), id);
    assert.ok(!finals.has(byId.get(id).exam), id);
  }
  for (const set of Object.values(saved.sets)) {
    assert.equal(Object.values(set.subjects).reduce((sum, value) => sum + value, 0), set.ids.length);
  }
});

test('세트별 출제 회차 수가 3회 이상·2회로 나뉜다', () => {
  const rounds = new Map();
  for (const question of bank.questions) {
    if (excluded.has(question.id)) continue;
    const signature = writtenSignature(question);
    const key = `${signature.body}|${signature.answer}`;
    if (!rounds.has(key)) rounds.set(key, new Set());
    rounds.get(key).add(question.exam);
  }
  const timesOf = (id) => { const signature = writtenSignature(byId.get(id)); return rounds.get(`${signature.body}|${signature.answer}`).size; };
  for (const id of saved.sets.repeat3.ids) assert.ok(timesOf(id) >= 3, id);
  for (const id of saved.sets.repeat2.ids) assert.equal(timesOf(id), 2, id);
});

test('마무리 실전은 선별 기출이 아닌 최근 2개 회차이며 문항 수는 학습 문항 수다', () => {
  assert.deepEqual(saved.finalExams.map((exam) => exam.id), finalExamIds(bank.exams, 2));
  for (const exam of saved.finalExams) {
    assert.equal(exam.count, bank.questions.filter((question) => question.exam === exam.id && !excluded.has(question.id)).length);
    assert.ok(!bank.exams.find((item) => item.id === exam.id).partialSelection);
  }
});

test('같은 문제 판정은 공백과 따옴표 모양만 무시한다', () => {
  const base = { text: '5. IP 헤더에 포함이  되지 않는 필드는?\n①ACK\n②Version\n③Header checksum\n④Header length', answer: 1 };
  const spaced = { text: '12.IP 헤더에 포함이 되지 않는 필드는?\n①Version\n②ACK\n③Header length\n④Header checksum', answer: 2 };
  const other = { ...spaced, answer: 1 };
  assert.deepEqual(splitWrittenText(base.text).choices, ['ACK', 'Version', 'Header checksum', 'Header length']);
  assert.deepEqual(writtenSignature(base), writtenSignature(spaced));
  assert.equal(writtenSignature(base).body, writtenSignature(other).body);
  assert.notEqual(writtenSignature(base).answer, writtenSignature(other).answer);
  assert.notDeepEqual(writtenSignature({ text: '1. 주소는?\n①192.168.1.10\n②a\n③b\n④c', answer: 1 }), writtenSignature({ text: '1. 주소는?\n①192.16.81.10\n②a\n③b\n④c', answer: 1 }));
  assert.equal(writtenSignature({ text: '보기가 없는 문항', answer: 1 }), null);
});

test('하루 완성 코스 필기 경로를 해석한다', () => {
  assert.deepEqual(writtenCourseRoute('/written/round/2026-04/exam'), { kind: 'round', exam: '2026-04', mode: 'exam' });
  assert.deepEqual(writtenCourseRoute('/written/round/2026-03'), { kind: 'round', exam: '2026-03', mode: 'practice' });
  assert.deepEqual(writtenCourseRoute('/written/set/repeat3'), { kind: 'set', set: 'repeat3' });
  assert.deepEqual(writtenCourseRoute('/written/review'), { kind: 'review' });
  for (const route of ['/written', '/written/question/2022-01-Q01', '/written/round/26-4', '/written/set/', '/written/set/Repeat3', null]) assert.equal(writtenCourseRoute(route), null);
  assert.equal(writtenRoundTitle({ year: 2026, round: 4 }, 'exam'), '2026년 4회 · 실전 시험');
  assert.equal(writtenRoundTitle({ year: 2021, round: 2, partialSelection: true }, 'practice'), '2021년 2회 선별 기출 · 회차 연습');
});

test('필기 코스의 링크는 모두 앱 안의 유효한 경로다', () => {
  const course = writtenCourse(saved, TOPICS);
  const topicIds = new Set(TOPICS.map((topic) => topic.id));
  for (const step of [...course.steps, course.extra]) {
    for (const link of step.links) {
      assert.equal(link.external, false);
      const route = parseRoute(link.href);
      if (route.path.startsWith('/learn/theory/')) {
        assert.ok(topicIds.has(route.path.slice('/learn/theory/'.length)), link.href);
        assert.equal(safeReturnPath(route.params.get('from')), '/learn/oneday');
      } else {
        const parsed = writtenCourseRoute(route.path);
        assert.ok(parsed, link.href);
        if (parsed.kind === 'set') assert.ok(saved.sets[parsed.set], link.href);
        if (parsed.kind === 'round') assert.ok(saved.finalExams.some((exam) => exam.id === parsed.exam), link.href);
      }
    }
  }
  assert.equal(course.steps.find((step) => step.id === 'theory').links.length, 8);
  assert.equal(course.steps.reduce((sum, step) => sum + minutesOf(step.time), 0), 420);
});

test('실기 코스는 실습형 하루 완성 코스의 단계와 링크를 그대로 쓴다', () => {
  const course = practicalCourse();
  for (const id of ['win-guide', 'win-alone', 'router', 'final']) {
    const step = course.steps.find((item) => item.id === id);
    const source = ONE_DAY_COURSE.find((item) => item.id === id);
    assert.equal(step.time, source.time);
    assert.deepEqual(step.links.map((link) => link.href), source.links.map((link) => link.url));
    assert.ok(step.links.every((link) => link.external && link.href.startsWith('https://')));
  }
  assert.deepEqual(course.extra.links.map((link) => link.href), ONE_DAY_COURSE.find((item) => item.id === 'win-rest').links.map((link) => link.url));
  assert.equal(PRACTICAL_QUESTION_COUNT, read('../src/content/practical-questions.json').questions.length);
  assert.equal(course.steps.reduce((sum, step) => sum + minutesOf(step.time), 0), 420);
  assert.deepEqual(ONEDAY_TRACKS.map((track) => parseRoute(track.path).path), ['/learn/oneday', '/learn/oneday']);
});

test('실기 코스는 단답형 따라 치기를 문제풀이와 별도 단계로 둔다', () => {
  const course = practicalCourse();
  const ids = course.steps.map((step) => step.id);
  assert.ok(ids.indexOf('short-type') >= 0 && ids.indexOf('short-type') + 1 === ids.indexOf('questions'));
  const typing = course.steps.find((step) => step.id === 'short-type');
  assert.equal(typing.links.length, 8);
  const cats = new Set();
  for (const link of typing.links) {
    assert.ok(link.external);
    const url = new URL(link.href);
    assert.equal(url.origin + url.pathname, 'https://sumilee-phd.github.io/NA2-short/');
    assert.equal(url.searchParams.get('view'), 'type');
    cats.add(url.searchParams.get('cat'));
  }
  assert.deepEqual([...cats], ['proto', 'sec', 'layer', 'port', 'route', 'addr', 'tcp', 'cmd']);
  const quiz = course.steps.find((step) => step.id === 'questions');
  assert.deepEqual(quiz.links.map((link) => [link.href, link.external]), [['#/practical/questions', false]]);
  assert.equal(minutesOf(typing.time) + minutesOf(quiz.time), 60);
});

test('권장 시간과 진행 기록을 계산한다', () => {
  assert.equal(minutesOf('약 1시간 30분'), 90);
  assert.equal(minutesOf('약 2시간'), 120);
  assert.equal(minutesOf('약 45분'), 45);
  assert.equal(durationText(450), '약 7시간 30분');
  assert.equal(durationText(420), '약 7시간');
  const state = {
    progress: { a: { attempts: 2, correct: 1, lastCorrect: true }, b: { attempts: 1, correct: 0, lastCorrect: false }, c: { attempts: 0, correct: 0 }, d: { attempts: 1, correct: 0, lastCorrect: false } },
    history: [{ title: '2026년 4회 · 실전 시험', correct: 40, total: 50, date: '2026-12-16T00:00:00.000Z' }, { title: '2026년 4회 · 실전 시험', correct: 30, total: 50 }],
  };
  assert.deepEqual(setProgress(state, ['a', 'b', 'c', 'x']), { solved: 2, correct: 1, total: 4 });
  assert.equal(wrongCount(state), 2);
  assert.equal(latestRecord(state, '2026년 4회 · 실전 시험').correct, 40);
  assert.equal(latestRecord(state, '2026년 3회 · 실전 시험'), null);
  assert.deepEqual(setProgress(null, ['a']), { solved: 0, correct: 0, total: 1 });
});

test('하루 완성 페이지로 돌아오는 주소만 추가로 허용한다', () => {
  assert.equal(safeReturnPath('/learn/oneday'), '/learn/oneday');
  for (const value of ['/learn/onedayx', '/learn/oneday/x', '/learn', '/learn/theory']) assert.equal(safeReturnPath(value), '/learn');
});
