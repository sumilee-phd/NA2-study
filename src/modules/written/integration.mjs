// This module owns only the integrated app's namespace. Never fall back to the
// separately published NA2-com app's progress or question-bank cache.
export const WRITTEN_STORE_KEY = 'na2_study_written_v1';
export const WRITTEN_LEGACY_KEY = 'na2_study_written_legacy_v1';
export const WRITTEN_BANK_CACHE = 'na2_study_written_bank_v1';

export const createWrittenState = () => ({
  progress: {}, bookmarks: [], notes: {}, history: [], days: [], session: null,
});

export function readWrittenProgress(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    const current = target.getItem(WRITTEN_STORE_KEY);
    const saved = JSON.parse(current ?? target.getItem(WRITTEN_LEGACY_KEY));
    if (saved?.progress && Array.isArray(saved.bookmarks) && Array.isArray(saved.history)) {
      return {
        ...createWrittenState(), ...saved,
        notes: saved.notes && typeof saved.notes === 'object' ? saved.notes : {},
      };
    }
  } catch { /* Reading unavailable or malformed integrated progress starts fresh. */ }
  return createWrittenState();
}

export function writeWrittenProgress(storage, state) {
  storage.setItem(WRITTEN_STORE_KEY, JSON.stringify(state));
}

// The parent can import this small helper before lazy-loading WrittenApp. It
// checks only this app's current key and never requests question-bank data.
export function readWrittenAssessmentState(storage) {
  try {
    const target = storage ?? globalThis.localStorage;
    return JSON.parse(target.getItem(WRITTEN_STORE_KEY))?.session?.mode === 'exam';
  } catch { return false; }
}

export function questionIdFromWrittenRoute(route) {
  if (typeof route !== 'string') return null;
  const match = /^\/written\/question\/([^/?#]+)\/?$/.exec(route);
  if (!match) return null;
  try { return decodeURIComponent(match[1]); } catch { return null; }
}

// 하루 완성 코스에서 여는 학습 경로. 처리한 뒤 주소를 /written으로 바꿔 같은 링크를
// 다시 눌러도 동작하게 하고, 뒤로 가기로 실전 시험이 다시 시작되지 않게 한다.
//   /written/round/{회차}        회차 연습      /written/round/{회차}/exam  실전 시험
//   /written/set/{세트}          반복 출제 세트 /written/review             오답 목록
export function writtenCourseRoute(route) {
  if (typeof route !== 'string') return null;
  let match = /^\/written\/round\/(\d{4}-\d{2})(\/exam)?\/?$/.exec(route);
  if (match) return { kind: 'round', exam: match[1], mode: match[2] ? 'exam' : 'practice' };
  match = /^\/written\/set\/([a-z0-9]+)\/?$/.exec(route);
  if (match) return { kind: 'set', set: match[1] };
  if (/^\/written\/review\/?$/.test(route)) return { kind: 'review' };
  return null;
}

export function writtenRoundTitle(exam, mode) {
  return `${exam.year}년 ${exam.round}회${exam.partialSelection ? ' 선별 기출' : ''} · ${mode === 'exam' ? '실전 시험' : '회차 연습'}`;
}

// Returning to /written, or opening a shared theory page, is deliberately a
// no-op. The parent keeps WrittenApp mounted so its view and drafts survive.
export function writtenRouteAction(route, session, knownQuestions) {
  const id = questionIdFromWrittenRoute(route);
  if (!id) return { kind: 'preserve' };
  if (!knownQuestions.has(id)) return { kind: 'missing', id };
  const index = session?.mode === 'practice' ? session.ids.indexOf(id) : -1;
  if (index >= 0) return { kind: 'resume', id, index };
  return { kind: session ? 'confirm' : 'start', id };
}

// Most questions have one answer. A question may list several accepted
// answers in `accept` (for example 2026-03-Q23: [1, 3]); `answer` then holds
// the first of them so older code paths still see a single number.
export function writtenAcceptedAnswers(question) {
  const list = Array.isArray(question?.accept) && question.accept.length ? question.accept : [question?.answer];
  return list.filter((value) => Number.isInteger(value) && value >= 1 && value <= 4);
}

export function isWrittenCorrect(question, choice) {
  return Number.isInteger(choice) && writtenAcceptedAnswers(question).includes(choice);
}

export function writtenAnswerLabel(question) {
  return writtenAcceptedAnswers(question).join('·');
}

// 2027 출제 기준 표시(scope-2027.json). 협회 2025-01-13 공지로 2025-08-01부터
// Windows 문항은 Windows Server 2022 기준이다. 과년도 문항 중 기준 밖이 된 것은
// 'exclude', 옛 버전 표기지만 정답이 그대로인 것은 'mark'로 둔다. 목록에 없으면 ok.
export const WRITTEN_SCOPE_MODES = ['current', 'all', 'mark', 'exclude'];

export function writtenScopeOf(scope, id) {
  const item = scope?.items?.[id];
  if (!item || (item.status !== 'exclude' && item.status !== 'mark')) return null;
  return {
    status: item.status,
    note: typeof item.note === 'string' ? item.note : '',
    source: typeof item.source === 'string' && /^https:\/\//.test(item.source) ? item.source : '',
  };
}

// current: 기준 밖 문항만 숨김(기본값) · all: 모두 · mark/exclude: 해당 표시 문항만
export function inWrittenScope(scope, id, mode = 'current') {
  const status = writtenScopeOf(scope, id)?.status ?? 'ok';
  if (mode === 'all') return true;
  if (mode === 'mark' || mode === 'exclude') return status === mode;
  return status !== 'exclude';
}

export function writtenScopeCounts(scope, ids) {
  const counts = { exclude: 0, mark: 0 };
  for (const id of ids) { const status = writtenScopeOf(scope, id)?.status; if (status) counts[status] += 1; }
  return counts;
}

// 답안 보정·해설(answer-notes.json). 답안표에 의문이 있는 문항만 둔다.
// answer가 있으면 그 번호로 채점하고 sheet에 답안표의 원래 번호를 남긴다.
// 문제은행 파일은 그대로 두어 브라우저에 저장된 문제은행 캐시를 다시 받지 않게 한다.
const choiceNumber = (value) => (Number.isInteger(value) && value >= 1 && value <= 4 ? value : null);

export function writtenAnswerNoteOf(notes, id) {
  const item = notes?.items?.[id];
  if (!item || typeof item.note !== 'string' || !item.note.trim()) return null;
  const answer = choiceNumber(item.answer);
  return {
    note: item.note,
    answer,
    sheet: answer ? choiceNumber(item.sheet) : null,
    source: typeof item.source === 'string' && /^https:\/\//.test(item.source) ? item.source : '',
  };
}

export function applyWrittenAnswerNotes(bank, notes) {
  if (!Array.isArray(bank?.questions)) return bank;
  return {
    ...bank,
    questions: bank.questions.map((question) => {
      const fix = writtenAnswerNoteOf(notes, question.id);
      if (!fix?.answer) return question;
      const fixed = { ...question, answer: fix.answer };
      delete fixed.accept;
      return fixed;
    }),
  };
}

export function mayShowWrittenTheory({ mode, checked = false, completed = false } = {}) {
  return completed === true || (mode === 'practice' && checked === true);
}

export function writtenTheoryTopics(questionTopics, questionId) {
  const topics = questionTopics?.[questionId];
  if (!Array.isArray(topics)) return [];
  const seen = new Set();
  return topics.filter((topic) => {
    if (!topic || typeof topic.id !== 'string' || !topic.id.trim()
      || typeof topic.title !== 'string' || !topic.title.trim() || seen.has(topic.id)) return false;
    seen.add(topic.id);
    return true;
  });
}
