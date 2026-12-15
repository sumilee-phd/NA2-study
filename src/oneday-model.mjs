// 하루 완성 코스의 계산 함수.
// 필기 반복 출제 세트는 scripts/build-oneday-sets.mjs가 buildOneDaySets로 계산해
// src/content/oneday-written.json에 저장한다(bank.json·scope-2027.json이 바뀌면 다시 실행).

export const ONEDAY_SUBJECTS = ['네트워크일반', 'TCP/IP', 'NOS', '네트워크운용기기'];
export const ONEDAY_SET_TITLES = { repeat3: '반복 출제 3회 이상', repeat2: '반복 출제 2회' };

// 같은 문제 판정은 공백과 따옴표 모양만 무시한다. 숫자·마침표·기호는 그대로 비교한다.
const normalize = (value) => String(value ?? '').replace(/[\s ]+/g, '').replace(/["'`‘’“”′″]/g, '');

export function splitWrittenText(text) {
  const body = String(text ?? '').replace(/^\s*\d+\s*\.\s*/, '');
  const [stem, ...choices] = body.split(/[①②③④]/);
  return { stem, choices: choices.map((choice) => choice.trim()) };
}

export function writtenSignature(question) {
  const { stem, choices } = splitWrittenText(question?.text);
  if (choices.length !== 4 || !normalize(stem)) return null;
  const accepted = (Array.isArray(question.accept) && question.accept.length ? question.accept : [question.answer])
    .filter((number) => Number.isInteger(number) && number >= 1 && number <= 4);
  if (!accepted.length) return null;
  return {
    body: [normalize(stem), ...choices.map(normalize).sort()].join('\u0001'),
    answer: accepted.map((number) => normalize(choices[number - 1])).sort().join('\u0001'),
  };
}

const examOrder = (exam) => Number(exam.year) * 100 + Number(exam.round);

// 마무리 실전으로 쓰는 회차: 선별 기출이 아닌 회차 중 가장 최근 회차부터.
export function finalExamIds(exams, count = 2) {
  return exams.filter((exam) => !exam.partialSelection).sort((a, b) => examOrder(b) - examOrder(a)).slice(0, count).map((exam) => exam.id);
}

// 같은 문제(문제·보기 구성·정답 일치)가 몇 개 회차에 나왔는지 센다. 문제와 보기가 같은데
// 정답이 다른 묶음은 뺀다. 대표 문항은 마무리 실전 회차를 제외한 가장 최근 회차의 문항이다.
export function buildOneDaySets(bank, scope, { finalCount = 2 } = {}) {
  const excluded = new Set(Object.entries(scope?.items ?? {}).filter(([, item]) => item?.status === 'exclude').map(([id]) => id));
  const examsById = new Map(bank.exams.map((exam) => [exam.id, exam]));
  const finals = finalExamIds(bank.exams, finalCount);
  const reserved = new Set(finals);
  const groups = new Map();
  const answersByBody = new Map();
  for (const question of bank.questions) {
    if (excluded.has(question.id) || !examsById.has(question.exam)) continue;
    const signature = writtenSignature(question);
    if (!signature) continue;
    const key = `${signature.body}\u0002${signature.answer}`;
    if (!groups.has(key)) groups.set(key, { body: signature.body, questions: [] });
    groups.get(key).questions.push(question);
    if (!answersByBody.has(signature.body)) answersByBody.set(signature.body, new Set());
    answersByBody.get(signature.body).add(signature.answer);
  }
  const picks = [];
  let conflicts = 0;
  for (const group of groups.values()) {
    const rounds = new Set(group.questions.map((question) => question.exam));
    if (rounds.size < 2) continue;
    if (answersByBody.get(group.body).size > 1) { conflicts += 1; continue; }
    const candidates = group.questions.filter((question) => !reserved.has(question.exam))
      .sort((a, b) => examOrder(examsById.get(b.exam)) - examOrder(examsById.get(a.exam)) || a.number - b.number);
    if (!candidates.length) continue;
    picks.push({ id: candidates[0].id, subject: candidates[0].subject, times: rounds.size });
  }
  const subjectIndex = (subject) => { const index = ONEDAY_SUBJECTS.indexOf(subject); return index < 0 ? ONEDAY_SUBJECTS.length : index; };
  picks.sort((a, b) => subjectIndex(a.subject) - subjectIndex(b.subject) || b.times - a.times || a.id.localeCompare(b.id));
  const makeSet = (key, list) => ({
    title: ONEDAY_SET_TITLES[key],
    ids: list.map((pick) => pick.id),
    subjects: Object.fromEntries(ONEDAY_SUBJECTS.map((subject) => [subject, list.filter((pick) => pick.subject === subject).length])),
  });
  const inScope = (examId) => bank.questions.filter((question) => question.exam === examId && !excluded.has(question.id)).length;
  return {
    source: { questions: bank.questions.length, exams: bank.exams.length, excluded: bank.questions.filter((question) => excluded.has(question.id)).length, conflicts },
    finalExams: finals.map((id) => { const exam = examsById.get(id); return { id, year: exam.year, round: exam.round, count: inScope(id) }; }),
    sets: {
      repeat3: makeSet('repeat3', picks.filter((pick) => pick.times >= 3)),
      repeat2: makeSet('repeat2', picks.filter((pick) => pick.times === 2)),
    },
  };
}

// 「약 1시간 30분」 같은 권장 시간 문구를 분으로 바꾼다.
export function minutesOf(text) {
  const hours = /(\d+)\s*시간/.exec(text ?? '');
  const minutes = /(\d+)\s*분/.exec(text ?? '');
  return (hours ? Number(hours[1]) * 60 : 0) + (minutes ? Number(minutes[1]) : 0);
}

export function durationText(total) {
  const hours = Math.floor(total / 60); const minutes = total % 60;
  return `약 ${hours ? `${hours}시간` : ''}${hours && minutes ? ' ' : ''}${minutes ? `${minutes}분` : ''}`;
}

// 필기 기록(na2_study_written_v1)에서 세트별 풀이·최근 정답 수를 센다. 읽기만 한다.
export function setProgress(state, ids) {
  let solved = 0; let correct = 0;
  for (const id of ids) {
    const item = state?.progress?.[id];
    if (!item?.attempts) continue;
    solved += 1;
    if (item.lastCorrect) correct += 1;
  }
  return { solved, correct, total: ids.length };
}

export function wrongCount(state) {
  return Object.values(state?.progress ?? {}).filter((item) => item?.attempts && item.lastCorrect === false).length;
}

export function latestRecord(state, title) {
  return (state?.history ?? []).find((item) => item?.title === title) ?? null;
}
