import { useEffect, useMemo, useRef, useState } from 'react';
import {
  WRITTEN_BANK_CACHE as BANK_CACHE, createWrittenState as fresh,
  readWrittenProgress as readProgress, writeWrittenProgress,
  writtenRouteAction, mayShowWrittenTheory, writtenTheoryTopics,
  writtenAcceptedAnswers, isWrittenCorrect, writtenAnswerLabel,
  writtenScopeOf, inWrittenScope, writtenScopeCounts,
  writtenAnswerNoteOf, applyWrittenAnswerNotes,
  writtenCourseRoute, writtenRoundTitle,
} from './integration.mjs';
import { displayWrittenTitle } from './display-title.mjs';
import SCOPE from './scope-2027.json';
import ANSWER_NOTES from './answer-notes.json';
import ONEDAY from '../../content/oneday-written.json';
import './styles.css';

const SUBJECTS = ['TCP/IP', '네트워크일반', 'NOS', '네트워크운용기기'];
const FILTERS = { year: 'all', exam: 'all', subject: 'all', status: 'all', scope: 'current', text: '' };
const SCOPE_LABEL = { exclude: '2027 기준 제외', mark: '2027 기준 확인' };
const SCOPE_TOTAL = writtenScopeCounts(SCOPE, Object.keys(SCOPE.items ?? {}));
const ANSWER_NOTE_COUNT = Object.keys(ANSWER_NOTES.items ?? {}).filter((id) => writtenAnswerNoteOf(ANSWER_NOTES, id)).length;
const NAV = [['home', '▦', '대시보드'], ['bank', '▤', '문제은행'], ['wrong', '↻', '오답 · 북마크'], ['stats', '◷', '학습 기록'], ['about', 'ⓘ', '자료 안내']];
const today = () => new Date().toLocaleDateString('sv-SE');
// 연도 탭·필터·안내 문구는 문제은행에 실린 회차에서 계산한다(연도를 추가해도 코드 수정 불필요).
const bankYears = (exams) => [...new Set(exams.map((exam) => Number(exam.year)).filter(Number.isFinite))].sort((a, b) => b - a);
const bankYearLabel = (exams) => { const years = bankYears(exams); return years.length > 1 ? `${years[years.length - 1]}–${years[0]}` : String(years[0] ?? ''); };
const selectedLabel = (exam) => exam?.partialSelection ? ' 선별 기출' : '';
const answerSheetLabel = (exam) => exam?.partialSelection ? '선별 문항 검수 답안' : '원본 답안표';
const formatTime = (n) => {
  const hours = Math.floor(n / 3600); const clock = `${String(Math.floor(n % 3600 / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`;
  return hours ? `${hours}:${clock}` : clock;
};

// 문제은행(약 30MB)은 처음 한 번만 내려받고 브라우저 Cache Storage에 보관한다.
// 파일이 바뀌면 빌드 때 계산한 __BANK_VERSION__이 달라져 새로 받는다.
async function loadBank(onProgress) {
  const url = new URL(`${import.meta.env.BASE_URL}data/bank.json?v=${__BANK_VERSION__}`, window.location.href).href;
  let cache = null;
  try { cache = await window.caches.open(BANK_CACHE); } catch { cache = null; }
  if (cache) {
    try { const hit = await cache.match(url); if (hit) return await hit.json(); } catch { await cache.delete(url).catch(() => {}); }
  }
  const response = await fetch(url);
  if (!response.ok) throw new Error('문제은행 파일을 찾을 수 없습니다.');
  let text;
  if (response.body && __BANK_BYTES__) {
    const reader = response.body.getReader(); const chunks = []; let received = 0;
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      chunks.push(value); received += value.length; onProgress(Math.min(99, Math.floor(received / __BANK_BYTES__ * 100)));
    }
    text = await new Blob(chunks).text();
  } else text = await response.text();
  const bank = JSON.parse(text);
  if (cache) {
    try {
      for (const request of await cache.keys()) if (request.url !== url) await cache.delete(request);
      await cache.put(url, new Response(text, { headers: { 'Content-Type': 'application/json' } }));
    } catch { /* 저장 공간이 부족하면 다음 접속 때 다시 내려받는다. */ }
  }
  onProgress(100);
  return bank;
}

export default function WrittenApp({ onTheory, questionTopics = {}, route = '/written', onAssessmentState }) {
  const [bank, setBank] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loadPercent, setLoadPercent] = useState(0);
  const [state, setState] = useState(readProgress);
  const [view, setView] = useState('home');
  const [year, setYear] = useState('all');
  const [filters, setFilters] = useState(FILTERS);
  const [review, setReview] = useState('wrong');
  const [page, setPage] = useState(1);
  const [toast, setToast] = useState('');
  const [dialog, setDialog] = useState(null);
  const [result, setResult] = useState(null);
  const [remaining, setRemaining] = useState(0);
  const completedSessionId = useRef(null);
  const handledRoute = useRef(null);
  const assessmentActive = state.session?.mode === 'exam';

  useEffect(() => {
    if (typeof onAssessmentState === 'function') onAssessmentState(assessmentActive);
  }, [assessmentActive, onAssessmentState]);
  useEffect(() => {
    loadBank(setLoadPercent).then((loaded) => setBank(applyWrittenAnswerNotes(loaded, ANSWER_NOTES))).catch((error) => setLoadError(error.message));
  }, []);
  useEffect(() => { try { writeWrittenProgress(localStorage, state); } catch { setToast('저장 공간이 부족합니다. 기록 메뉴에서 백업하세요.'); } }, [state]);
  useEffect(() => { if (!toast) return undefined; const id = setTimeout(() => setToast(''), 3200); return () => clearTimeout(id); }, [toast]);

  const exams = bank?.exams ?? [];
  const questions = bank?.questions ?? [];
  const examsById = useMemo(() => new Map(exams.map((exam) => [exam.id, exam])), [exams]);
  const questionsById = useMemo(() => new Map(questions.map((question) => [question.id, question])), [questions]);
  // 답을 고른 적이 있는 문항만 오답으로 센다(이전 버전에서 미응답으로 기록된 항목 제외).
  const wrongIds = questions.filter((question) => state.progress[question.id]?.attempts && state.progress[question.id].lastCorrect === false).map((question) => question.id);
  const attempts = Object.values(state.progress).reduce((sum, item) => sum + item.attempts, 0);
  const correct = Object.values(state.progress).reduce((sum, item) => sum + item.correct, 0);
  const accuracy = attempts ? Math.round(correct / attempts * 100) : 0;

  function navigate(next) { setView(next); setPage(1); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  function confirm(title, message, action) { setDialog({ title, message, action }); }
  // 제한시간은 실전 시험에만 둔다. 연습은 시간 제한 없이 이어 풀 수 있다.
  function start(ids, mode, title, seconds = 0) {
    if (!ids.length) { setToast('학습할 문제가 없습니다.'); return; }
    const begin = () => {
      const started = Date.now(); setResult(null); const timed = mode === 'exam';
      setState((current) => ({ ...current, session: { id: `s${started}`, ids, mode, title, index: 0, answers: {}, checked: [], flags: [], started, deadline: timed ? started + seconds * 1000 : null, duration: timed ? seconds : null } }));
      navigate('quiz');
    };
    if (state.session) confirm('새 학습 시작 확인', '진행 중인 세션의 미채점 답안은 버려집니다.', begin); else begin();
  }
  // 2027 기준 밖 문항(exclude)은 회차 연습·실전·추천 학습에서 모두 뺀다. 실전 제한시간은 문항당 1분.
  function startExam(id, mode = 'practice') {
    const exam = examsById.get(id); if (!exam) return;
    const ids = questions.filter((question) => question.exam === id && inWrittenScope(SCOPE, question.id)).map((question) => question.id);
    start(ids, mode, writtenRoundTitle(exam, mode), ids.length * 60);
  }
  function daily() {
    const pool = questions.filter((question) => inWrittenScope(SCOPE, question.id));
    const unseen = pool.filter((question) => !state.progress[question.id]?.attempts);
    const seen = pool.filter((question) => state.progress[question.id]?.attempts);
    const shuffle = (items) => [...items].sort(() => Math.random() - 0.5);
    start([...shuffle(unseen), ...shuffle(seen)].slice(0, 10).map((question) => question.id), 'practice', '미풀이 우선 10문항');
  }
  // 하루 완성 코스 링크(writtenCourseRoute). 같은 제목의 학습이 진행 중이면 새로 시작하지 않고 이어 푼다.
  function openCourse(course) {
    if (course.kind === 'review') { setReview('wrong'); navigate('wrong'); return; }
    if (course.kind === 'round') {
      const exam = examsById.get(course.exam);
      if (!exam) { setToast('문제은행에 없는 회차입니다.'); return; }
      if (state.session?.title === writtenRoundTitle(exam, course.mode)) { resume(); return; }
      startExam(exam.id, course.mode);
      return;
    }
    const set = ONEDAY.sets?.[course.set];
    if (!set) { setToast('하루 완성 코스에 없는 문항 세트입니다.'); return; }
    const ids = set.ids.filter((id) => questionsById.has(id) && inWrittenScope(SCOPE, id));
    const title = `${set.title} · ${ids.length}문항`;
    if (state.session?.title === title) { resume(); return; }
    start(ids, 'practice', title);
  }
  function record(id, choice) {
    const right = isWrittenCorrect(questionsById.get(id), choice);
    setState((current) => {
      const previous = current.progress[id] ?? { attempts: 0, correct: 0 };
      return { ...current, progress: { ...current.progress, [id]: { attempts: previous.attempts + (choice ? 1 : 0), correct: previous.correct + (right ? 1 : 0), lastCorrect: right, lastChoice: choice || null } }, days: choice && !current.days.includes(today()) ? [...current.days, today()] : current.days };
    });
  }
  function choose(number) {
    setState((current) => {
      const session = current.session; if (!session || session.checked.includes(session.ids[session.index])) return current;
      return { ...current, session: { ...session, answers: { ...session.answers, [session.ids[session.index]]: number } } };
    });
  }
  function checkAnswer() {
    const session = state.session; if (!session || session.mode !== 'practice') return;
    const id = session.ids[session.index]; if (!session.answers[id] || session.checked.includes(id)) return;
    record(id, session.answers[id]);
    setState((current) => ({ ...current, session: { ...current.session, checked: [...current.session.checked, id] } }));
  }
  function finish(expired = false) {
    const session = state.session; if (!session || completedSessionId.current === session.id) return;
    completedSessionId.current = session.id;
    setDialog(null);
    const score = session.ids.reduce((sum, id) => sum + (isWrittenCorrect(questionsById.get(id), session.answers[id]) ? 1 : 0), 0);
    const unanswered = session.ids.filter((id) => !session.answers[id]).length;
    const elapsed = Math.max(0, Math.round((Date.now() - session.started) / 1000));
    const completed = { ...session, correct: score, unanswered, seconds: session.mode === 'exam' && session.duration ? Math.min(session.duration, elapsed) : elapsed, expired };
    setResult(completed);
    setState((current) => {
      const progress = { ...current.progress };
      // 풀지 않은 문항은 기록하지 않아 미풀이로 남긴다(오답 목록에 넣지 않음).
      session.ids.filter((id) => !session.checked.includes(id) && session.answers[id]).forEach((id) => {
        const previous = progress[id] ?? { attempts: 0, correct: 0 }; const choice = session.answers[id]; const right = isWrittenCorrect(questionsById.get(id), choice);
        progress[id] = { attempts: previous.attempts + 1, correct: previous.correct + (right ? 1 : 0), lastCorrect: right, lastChoice: choice };
      });
      const history = [{ id: session.id, title: session.title, date: new Date().toISOString(), total: session.ids.length, correct: score, unanswered, seconds: completed.seconds }, ...current.history.filter((item) => item.id !== session.id)].slice(0, 200);
      return { ...current, progress, history, days: Object.keys(session.answers).length && !current.days.includes(today()) ? [...current.days, today()] : current.days, session: null };
    });
    navigate('result');
  }
  function toggleBookmark(id) { setState((current) => ({ ...current, bookmarks: current.bookmarks.includes(id) ? current.bookmarks.filter((item) => item !== id) : [...current.bookmarks, id] })); }
  function resume() { if (!state.session) return; if (state.session.mode === 'exam' && Date.now() >= state.session.deadline) finish(true); else navigate('quiz'); }
  function filteredQuestions() {
    const status = view === 'wrong' ? review : filters.status; const query = filters.text.trim().toLowerCase().replace(/\s/g, '');
    return questions.filter((question) => {
      const exam = examsById.get(question.exam); const progress = state.progress[question.id];
      return (filters.year === 'all' || exam?.year === Number(filters.year)) && (filters.exam === 'all' || question.exam === filters.exam) && (filters.subject === 'all' || question.subject === filters.subject)
        && (status === 'all' || (status === 'wrong' && progress?.attempts && progress.lastCorrect === false) || (status === 'bookmark' && state.bookmarks.includes(question.id)) || (status === 'unseen' && !progress?.attempts) || (status === 'correct' && progress?.lastCorrect === true))
        && inWrittenScope(SCOPE, question.id, filters.scope)
        && (!query || question.text.toLowerCase().replace(/\s/g, '').includes(query) || question.id.toLowerCase().includes(query));
    });
  }
  function exportBackup() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })); const link = document.createElement('a'); link.href = url; link.download = `NA2-Study_필기_${today()}.json`; link.click(); URL.revokeObjectURL(url);
  }
  async function importBackup(event) {
    const file = event.target.files?.[0]; event.target.value = ''; if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error('백업 파일은 5MB 이하만 가져올 수 있습니다.');
      const value = JSON.parse(await file.text()); if (!value.progress || !Array.isArray(value.bookmarks) || !Array.isArray(value.history)) throw new Error('지원하지 않는 백업 형식입니다.');
      confirm('학습 기록 복원 확인', '현재 학습 기록을 백업 파일의 기록으로 대체합니다.', () => { setState({ ...fresh(), ...value, session: null }); setToast('백업 기록을 복원했습니다.'); });
    } catch (error) { setToast(error.message || '백업 파일을 읽지 못했습니다.'); }
  }

  useEffect(() => {
    if (!bank || state.session?.mode !== 'exam') return undefined;
    const tick = () => { const left = Math.max(0, Math.ceil((state.session.deadline - Date.now()) / 1000)); setRemaining(left); if (!left) finish(true); };
    tick(); const timer = window.setInterval(tick, 1000); return () => window.clearInterval(timer);
  }, [bank, state.session]);

  useEffect(() => {
    if (!bank || handledRoute.current === route) return;
    handledRoute.current = route;
    const course = writtenCourseRoute(route);
    if (course) {
      openCourse(course);
      // 학습센터로 이미 이동했다면 주소를 바꾸지 않는다(문제은행을 처음 내려받는 동안 이동한 경우).
      if (window.location.hash.replace(/^#/, '').split('?')[0].replace(/\/$/, '') === route) window.location.replace('#/written');
      return;
    }
    const action = writtenRouteAction(route, state.session, questionsById);
    if (action.kind === 'preserve') return;
    if (action.kind === 'missing') {
      setToast('문제은행에 없는 문항입니다. 현재 학습은 그대로 유지됩니다.');
      return;
    }
    if (action.kind === 'resume') {
      setState((current) => ({ ...current, session: { ...current.session, index: action.index } }));
      navigate('quiz');
      return;
    }
    // start() keeps an existing session intact until its confirmation is accepted.
    start([action.id], 'practice', `${action.id} · 개별 학습`);
  }, [route, bank, questionsById, state.session]);

  const studyDate = today();
  const session = state.session; const question = session ? questionsById.get(session.ids[session.index]) : null;
  const titles = { home: '학습 대시보드', bank: '전체 문제은행', wrong: '오답 · 북마크', stats: '학습 기록', about: '자료 · 이용 안내', quiz: '기출문제 풀이', result: '학습 결과' };
  if (loadError) return <div className="written-module"><main className="load-error"><h1>문제은행 로딩 실패</h1><p>{loadError}</p><p>네트워크 연결을 확인한 뒤 다시 열어 주세요. 다른 학습 메뉴는 계속 이용할 수 있습니다.</p></main></div>;
  if (!bank) return <div className="written-module"><main className="loading"><section className="load-card" aria-live="polite"><span className="year-tag">공지사항</span><h1>문제은행 로딩</h1><div className="progress" role="progressbar" aria-label="문제은행 내려받기" aria-valuemin={0} aria-valuemax={100} aria-valuenow={loadPercent}><span style={{ width: `${loadPercent}%` }} /></div><strong className="load-percent">{loadPercent}%</strong><ul className="load-notes"><li>처음 접속할 때만 문제 데이터(약 30MB)를 내려받음. 와이파이 환경에서 접속할 것</li><li>통신 상태에 따라 20~30초 걸릴 수 있음. 창을 닫지 말고 기다릴 것</li><li>한 번 받은 뒤에는 기기에 저장된 데이터로 바로 열림</li><li>학습 기록은 접속한 기기의 브라우저에만 저장됨. 카카오톡 안에서 열지 말고 크롬·사파리로 열어 같은 브라우저에서 계속 풀 것</li><li>연습 모드는 시간 제한 없음. 실전 시험만 문항당 1분 제한(50문항이면 50분)</li></ul></section></main></div>;

  return <div className="written-module"><div className="shell">
    <aside className="sidebar"><div className="brand"><span className="brand-mark">N</span>NA2 Study</div><p className="aside-sub">네트워크관리사 2급 · 기출문제은행</p><nav aria-label="필기 메뉴">{NAV.map(([id, icon, label]) => <button key={id} className={`nav-button ${view === id ? 'active' : ''}`} onClick={() => { if (id === 'wrong') setReview('wrong'); navigate(id); }}><span>{icon}</span>{label}</button>)}</nav><a className="series-link" href="#/cabling" title="통합 앱에서 실기 케이블링 열기"><span>실기 케이블링 바로가기</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4 10 14M10 4H4v16h16v-6" /></svg></a><div className="sidebar-note"><strong>기출문제·답안</strong><p>{bankYearLabel(exams)} · {exams.length}회 · {questions.length.toLocaleString()}문항<br />원문·재구성 문제와 답안 내장<br />학습 기록은 자동 저장돼요.</p></div></aside>
    <main className="main-content"><header className="page-header"><div><div className="eyebrow">NETWORK ADMINISTRATOR / LEVEL 2</div><h1>{titles[view]}</h1></div><span className="streak-pill">{state.days.includes(studyDate) ? `${studyDate} 채점 기록 있음` : `${studyDate} 채점 기록 없음`}</span></header>
      {session && view !== 'quiz' && <div className="session-banner"><div><strong>진행 중 학습</strong><span>{displayWrittenTitle(session.title)} · {session.index + 1}/{session.ids.length}번{session.mode === 'exam' ? ' · 타이머 진행 중' : ''}</span></div><button onClick={resume}>이어 풀기 →</button></div>}
      {view === 'home' && <Home exams={exams} questions={questions} state={state} year={year} setYear={setYear} accuracy={accuracy} wrongCount={wrongIds.length} onDaily={daily} onExam={startExam} />}
      {(view === 'bank' || view === 'wrong') && <QuestionBank view={view} questions={filteredQuestions()} filters={filters} setFilters={setFilters} exams={exams} state={state} page={page} setPage={setPage} review={review} setReview={setReview} wrongCount={wrongIds.length} onStart={(ids, count) => start(ids, 'practice', `조건별 학습 · ${count}문항`)} onBookmark={toggleBookmark} onSingle={(id) => start([id], 'practice', `${id} · 개별 학습`)} />}
      {view === 'quiz' && session && question && <Quiz questionTopics={questionTopics} onTheory={onTheory} session={session} question={question} exam={examsById.get(question.exam)} remaining={remaining} bookmarked={state.bookmarks.includes(question.id)} onBookmark={() => toggleBookmark(question.id)} onChoose={choose} onCheck={checkAnswer} onJump={(index) => setState((current) => ({ ...current, session: { ...current.session, index } }))} onFlag={() => setState((current) => ({ ...current, session: { ...current.session, flags: current.session.flags.includes(question.id) ? current.session.flags.filter((id) => id !== question.id) : [...current.session.flags, question.id] } }))} onFinish={() => confirm('학습 답안 제출 확인', '미응답 문항은 0점으로 반영합니다.', () => finish(false))} onHome={() => navigate('home')} />}
      {view === 'result' && result && <Result questionTopics={questionTopics} onTheory={onTheory} result={result} questionById={questionsById} examById={examsById} onHome={() => navigate('home')} onRetry={() => { const ids = result.ids.filter((id) => !isWrittenCorrect(questionsById.get(id), result.answers[id])); start(ids, 'practice', `오답·미응답 복습 · ${ids.length}문항`); }} />}
      {view === 'stats' && <Stats questions={questions} state={state} attempts={attempts} correct={correct} onExport={exportBackup} onImport={importBackup} onReset={() => confirm('학습 기록 초기화 확인', '오답, 북마크, 학습 이력과 진행 중인 세션을 삭제합니다.', () => { setState(fresh()); setResult(null); })} />}
      {view === 'about' && <About exams={exams} total={questions.length} />}
      <footer className="footer">NA2 Study · 필기 · 제공된 PDF·협회 공개 문서의 문제와 가채점 답안표 기준(2026년 3회는 CBT 공개 문항 재구성, 2021년은 검수를 통과한 문항만 선별 수록) · 원문의 표기와 문항 번호를 보존합니다.</footer>
    </main>
    {toast && <div className="toast" role="status">{toast}</div>}
    {dialog && <div className="dialog-backdrop"><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="written-dialog-title"><h2 id="written-dialog-title">{displayWrittenTitle(dialog.title)}</h2><p>{dialog.message}</p><div className="dialog-actions"><button onClick={() => setDialog(null)}>취소</button><button className="primary" onClick={() => { const action = dialog.action; setDialog(null); action(); }}>확인</button></div></section></div>}
  </div></div>;
}

function RelatedTheory({ questionId, questionTopics, onTheory, available }) {
  if (!available || typeof onTheory !== 'function') return null;
  const topics = writtenTheoryTopics(questionTopics, questionId);
  if (!topics.length) return null;
  return <section className="related-theory" aria-label="관련 이론"><h3>관련 이론</h3><div>{topics.map(topic => <button key={topic.id} onClick={() => onTheory(topic.id)}>{topic.title} <span aria-hidden="true">→</span></button>)}</div><small>이론을 확인하고 돌아와도 현재 학습 화면은 유지됩니다.</small></section>;
}

function Metric({ label, value, suffix = '' }) { return <div className="metric"><small>{label}</small><strong>{Number(value).toLocaleString()}<small>{suffix}</small></strong></div>; }

function Home({ exams, questions, state, year, setYear, accuracy, wrongCount, onDaily, onExam }) {
  const excluded = writtenScopeCounts(SCOPE, questions.map((question) => question.id)).exclude;
  const studyTotal = questions.length - excluded;
  return <section className="stack"><div className="hero"><div><span className="eyebrow">필기 기출문제</span><h2>네트워크관리사 2급 필기</h2><p>기출문제를 풀고, 채점 뒤 답안과 해설을 확인하세요.<br />미풀이 문제부터 10문항을 골라드립니다.{excluded ? <><br />이전 출제 기준(Windows Server 2016 등) {excluded}문항은 학습에서 제외합니다.</> : null}</p><button className="primary" onClick={onDaily}>미풀이 우선 10문항 시작 <span>→</span></button></div><div className="hero-count">{studyTotal.toLocaleString()}<small>{exams.length}회 기출문제 · 2027 기준 문항</small></div></div><div className="metrics"><Metric label="풀이 문항 수(중복 제외)" value={Object.values(state.progress).filter((item) => item.attempts).length} suffix={`/ ${studyTotal.toLocaleString()}`} /><Metric label="누적 정답률" value={accuracy} suffix="%" /><Metric label="오답 문항" value={wrongCount} suffix="문항" /><Metric label="북마크 문항" value={state.bookmarks.length} suffix="문항" /></div><div className="section-heading"><div><h2>연도·회차별 기출</h2><p>연습은 즉시 채점 · 실전은 문항당 1분 제한 후 일괄 채점</p></div><div className="tabs">{['all', ...bankYears(exams)].map((item) => <button key={item} className={String(year) === String(item) ? 'selected' : ''} onClick={() => setYear(item)}>{item === 'all' ? '전체' : item}</button>)}</div></div><div className="exam-grid">{[...exams].reverse().filter((exam) => year === 'all' || exam.year === Number(year)).map((exam) => { const examIds = questions.filter((question) => question.exam === exam.id).map((question) => question.id); const scope = writtenScopeCounts(SCOPE, examIds); const studyIds = examIds.filter((id) => inWrittenScope(SCOPE, id)); const solved = studyIds.filter((id) => state.progress[id]?.attempts).length; return <article className="exam-card" key={exam.id}><span className="year-tag">{exam.year}년</span><h3>제 {exam.round}회 {exam.partialSelection ? '선별 기출' : '기출문제'}</h3><p>{exam.date} · {studyIds.length}문항 · {exam.startPage ? `PDF ${exam.startPage}–${exam.endPage}쪽` : exam.sourceLabel}</p>{exam.partialSelection ? <p className="scope-count">원본 {exam.originalQuestionCount ?? 50}문항 중 {exam.selectedCount ?? examIds.length}문항 선별 수록</p> : null}{scope.exclude || scope.mark ? <p className="scope-count">{[scope.exclude ? `이전 기준 ${scope.exclude}문항 제외` : '', scope.mark ? `기준 확인 ${scope.mark}문항` : ''].filter(Boolean).join(' · ')}</p> : null}<div className="progress"><span style={{ width: `${studyIds.length ? solved / studyIds.length * 100 : 0}%` }} /></div><small>{solved}/{studyIds.length}문항 학습</small><div className="exam-actions"><button onClick={() => onExam(exam.id)}>회차 연습</button><button className="primary" onClick={() => onExam(exam.id, 'exam')}>실전 시험</button></div></article>; })}</div></section>;
}

function QuestionBank({ view, questions, filters, setFilters, exams, state, page, setPage, review, setReview, wrongCount, onStart, onBookmark, onSingle }) {
  const [studyCount, setStudyCount] = useState('10');
  const pages = Math.max(1, Math.ceil(questions.length / 20)); const visible = questions.slice((page - 1) * 20, page * 20);
  const change = (key, value) => { setFilters((current) => ({ ...current, [key]: value, ...(key === 'year' ? { exam: 'all' } : {}) })); setPage(1); };
  const yearExams = exams.filter((exam) => filters.year === 'all' || exam.year === Number(filters.year));
  return <section className="stack">{view === 'wrong' && <div className="tabs"><button className={review === 'wrong' ? 'selected' : ''} onClick={() => { setReview('wrong'); setPage(1); }}>오답 {wrongCount}</button><button className={review === 'bookmark' ? 'selected' : ''} onClick={() => { setReview('bookmark'); setPage(1); }}>북마크 {state.bookmarks.length}</button></div>}<div className="filter-panel"><label>검색어<input value={filters.text} placeholder="예: DNS, 서브넷, Linux" onChange={(event) => change('text', event.target.value)} /></label><label>연도<select value={filters.year} onChange={(event) => change('year', event.target.value)}><option value="all">모든 연도</option>{bankYears(exams).map((item) => <option key={item}>{item}</option>)}</select></label><label>회차<select value={filters.exam} onChange={(event) => change('exam', event.target.value)}><option value="all">모든 회차</option>{yearExams.map((exam) => <option key={exam.id} value={exam.id}>{exam.year}년 {exam.round}회{exam.partialSelection ? ' · 선별 기출' : ''}</option>)}</select></label><label>과목<select value={filters.subject} onChange={(event) => change('subject', event.target.value)}><option value="all">모든 과목</option>{SUBJECTS.map((subject) => <option key={subject}>{subject}</option>)}</select></label>{view === 'bank' && <label>학습 상태<select value={filters.status} onChange={(event) => change('status', event.target.value)}><option value="all">모든 상태</option><option value="unseen">미풀이</option><option value="wrong">오답</option><option value="bookmark">북마크</option><option value="correct">최근 정답</option></select></label>}<label>2027 기준<select value={filters.scope} onChange={(event) => change('scope', event.target.value)}><option value="current">{SCOPE_TOTAL.exclude ? '기준 밖 문항 숨김' : '모든 문항'}</option>{SCOPE_TOTAL.exclude ? <option value="all">모든 문항</option> : null}<option value="mark">기준 확인 문항만</option>{SCOPE_TOTAL.exclude ? <option value="exclude">기준 제외 문항만</option> : null}</select></label><button className="text-button clear-filter" onClick={() => { setFilters(FILTERS); setPage(1); }}>필터 초기화</button></div><div className="bank-toolbar"><strong>{questions.length.toLocaleString()}문항</strong><div><select value={studyCount} onChange={event => setStudyCount(event.target.value)} aria-label="학습 문항 수"><option value="10">10문항</option><option value="20">20문항</option><option value="50">50문항</option><option value="all">전체</option></select><button className="primary" disabled={!questions.length} onClick={() => { const value = studyCount; const count = value === 'all' ? questions.length : Math.min(Number(value), questions.length); const shuffled = [...questions].sort(() => Math.random() - 0.5); onStart(shuffled.slice(0, count).map((question) => question.id), count); }}>조건별 학습 시작</button></div></div>{visible.length ? <div className="question-list">{visible.map((question) => { const exam = exams.find((item) => item.id === question.exam); const progress = state.progress[question.id]; const title = question.title || question.text; const scope = writtenScopeOf(SCOPE, question.id); return <article className="question-row" key={question.id}><div><small>{exam?.year}년 제{exam?.round}회{exam?.partialSelection ? ' 선별 기출' : ''} · {question.subject} · {question.number}번</small>{scope && <span className={`scope-badge ${scope.status}`}>{SCOPE_LABEL[scope.status]}</span>}<p>{title}</p><small>{progress?.attempts ? `최근 ${progress.lastCorrect ? '정답' : '오답'} · ${progress.attempts}회 풀이` : '미풀이'}{state.bookmarks.includes(question.id) ? ' · 북마크' : ''}</small></div><div className="row-actions"><button aria-label="북마크" aria-pressed={state.bookmarks.includes(question.id)} onClick={() => onBookmark(question.id)}>{state.bookmarks.includes(question.id) ? '★' : '☆'}</button><button className="primary" onClick={() => onSingle(question.id)}>풀기</button></div></article>; })}</div> : <div className="empty">조건에 맞는 문제가 없습니다.</div>}<div className="pagination"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>이전</button><span>{page} / {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)}>다음</button></div></section>;
}

function Quiz({ session, question, exam, remaining, bookmarked, onBookmark, onChoose, onCheck, onJump, onFlag, onFinish, onHome, questionTopics, onTheory }) {
  const answer = session.answers[question.id]; const checked = session.mode === 'practice' && session.checked.includes(question.id); const correct = isWrittenCorrect(question, answer);
  const accepted = writtenAcceptedAnswers(question); const label = writtenAnswerLabel(question); const multiple = accepted.length > 1 ? ' (복수 정답)' : '';
  return <section className="stack"><div className="quiz-heading"><div><h2>{displayWrittenTitle(session.title)}</h2><p>{session.mode === 'exam' ? `실전 모드 · 제출 전까지 정답 비공개 · 제한시간 ${Math.round((session.duration ?? 3000) / 60)}분` : '연습 모드 · 문항별 정답 확인 · 시간 제한 없음'}</p></div><div className="quiz-tools">{session.mode === 'exam' && <strong className="timer">{formatTime(remaining)}</strong>}<button onClick={onHome}>저장 후 홈</button></div></div><div className="quiz-layout"><article className="question-panel"><div className="panel-top"><span className="year-tag">{session.index + 1} / {session.ids.length} · {question.subject}</span><button aria-pressed={bookmarked} onClick={onBookmark}>{bookmarked ? '★ 북마크' : '☆ 북마크'}</button></div><h2>{exam?.year}년 제{exam?.round}회{selectedLabel(exam)} · {question.number}번</h2><div className="source-meta">{sourceMetaOf(question, exam)}</div><ScopeNote id={question.id} reveal={checked} /><div className="source-paper">{question.images.map((image, index) => <img key={index} src={image} alt={`${question.exam} ${question.number}번 문제 이미지 ${index + 1}`} />)}</div><div className="choices">{[1, 2, 3, 4].map((number) => <button key={number} className={`choice ${answer === number ? 'selected' : ''} ${checked && accepted.includes(number) ? 'correct' : ''} ${checked && answer === number && !correct ? 'incorrect' : ''}`} disabled={checked} aria-pressed={answer === number} onClick={() => onChoose(number)}>{['①', '②', '③', '④'][number - 1]}</button>)}</div>{checked ? <div className={correct ? 'feedback' : 'feedback bad'}><strong>{correct ? `정답 · ${label}번${multiple}` : `오답 · 정답 ${label}번${multiple}`}</strong><p>내 답안 {answer}번 · {answerBasis(question, exam)}</p><AnswerNote id={question.id} /><QuestionExplanation question={question} reveal={checked} /><AnswerSheet exam={exam} /><RelatedTheory questionId={question.id} questionTopics={questionTopics} onTheory={onTheory} available={mayShowWrittenTheory({ mode: session.mode, checked })} /></div> : session.mode === 'practice' ? <button className="primary full-button" disabled={!answer} onClick={onCheck}>정답 확인</button> : <p className="notice">{answer ? `${answer}번 답안이 저장되었습니다.` : '보기를 읽고 답안을 선택하세요.'}</p>}<div className="quiz-bottom"><button onClick={onFlag}>{session.flags.includes(question.id) ? '검토 표시 해제' : '나중에 검토 표시'}</button><div><button disabled={session.index === 0} onClick={() => onJump(session.index - 1)}>이전</button><button disabled={session.index === session.ids.length - 1} onClick={() => onJump(session.index + 1)}>다음</button></div></div></article><aside className="navigator"><strong>문항 이동</strong><div className="question-nav">{session.ids.map((id, index) => <button key={id} className={`${index === session.index ? 'current ' : ''}${session.answers[id] ? 'answered ' : ''}${session.flags.includes(id) ? 'flagged' : ''}`} onClick={() => onJump(index)}>{index + 1}</button>)}</div><button className="primary full-button" onClick={onFinish}>제출하고 채점</button></aside></div></section>;
}

// 채점 전에는 표시 종류만, 채점 뒤에는 차이와 근거 문서까지 보여 준다(안내 문구가 정답을 드러낼 수 있음).
function ScopeNote({ id, reveal }) {
  const scope = writtenScopeOf(SCOPE, id);
  if (!scope) return null;
  return <div className={`scope-note ${scope.status}`}><strong>{SCOPE_LABEL[scope.status]} 문항</strong>{reveal ? <p>{scope.note}{scope.source ? <> <a href={scope.source} target="_blank" rel="noreferrer">근거 문서</a></> : null}</p> : <p>{scope.status === 'exclude' ? '2027 출제 기준과 맞지 않는 문항입니다.' : '옛 버전 기준 표기나 옛 도구가 나오는 문항입니다.'} 채점 뒤 달라진 점을 안내합니다.</p>}</div>;
}

// 답안 보정·해설은 채점 뒤에만 보여 준다(채점 전에 보이면 정답을 짐작할 수 있음).
function answerBasis(question, exam) {
  const fix = writtenAnswerNoteOf(ANSWER_NOTES, question?.id);
  if (fix?.answer) return `${fix.sheet ? `답안표는 ${fix.sheet}번, ` : ''}근거 문서에 따라 ${fix.answer}번으로 채점`;
  return exam?.answerBasis ?? '가채점 답안표 기준';
}

function AnswerNote({ id }) {
  const fix = writtenAnswerNoteOf(ANSWER_NOTES, id);
  if (!fix) return null;
  return <div className={`answer-note${fix.answer ? ' fixed' : ''}`}><strong>{fix.answer ? '정답 보정' : '해설'}</strong><p>{fix.note}{fix.source ? <> <a href={fix.source} target="_blank" rel="noreferrer">근거 문서</a></> : null}</p></div>;
}

// 문항별 해설(2021년 선별 기출)도 정답 단서가 있으므로 채점 또는 제출 뒤에만 보여 준다.
function QuestionExplanation({ question, reveal }) {
  if (!reveal) return null;
  const explanation = typeof question?.explanation === 'string' ? question.explanation.trim() : '';
  const notes = Array.isArray(question?.learningNotes) ? question.learningNotes.filter((note) => typeof note === 'string' && note.trim()) : [];
  if (!explanation && !notes.length) return null;
  return <div className="answer-note explanation"><strong>해설</strong>{explanation ? <p>{explanation}</p> : null}{notes.length ? <><strong className="answer-note-sub">참고</strong><ul>{notes.map((note, index) => <li key={index}>{note}</li>)}</ul></> : null}</div>;
}

function AnswerSheet({ exam }) {
  if (!exam?.answerImage) return null;
  const label = answerSheetLabel(exam);
  return <details><summary>{label} 보기</summary><img className="answer-image" src={exam.answerImage} alt={`${exam.year}년 ${exam.round}회 ${label}`} /></details>;
}

function sourceMetaOf(question, exam) {
  return question?.sourceMeta ?? (question?.pages?.length ? `PDF ${question.pages.join(', ')}쪽 · 원문 이미지` : exam?.sourceMeta);
}

function Result({ result, questionById, examById, onHome, onRetry, questionTopics, onTheory }) {
  const missed = result.ids.filter((id) => !isWrittenCorrect(questionById.get(id), result.answers[id]));
  const inScope = result.ids.filter((id) => inWrittenScope(SCOPE, id));
  const outCount = result.ids.length - inScope.length;
  const inScopeCorrect = inScope.filter((id) => isWrittenCorrect(questionById.get(id), result.answers[id])).length;
  return <section className="stack"><div className="result-panel"><div><span className="year-tag">{result.expired ? '시간 종료 · 자동 제출' : '학습 완료'}</span><h2>{displayWrittenTitle(result.title)}</h2><div className="result-score">{Math.round(result.correct / result.ids.length * 100)}<small>점</small></div></div><div className="result-meta"><p>정답 <strong>{result.correct}</strong> / {result.ids.length}문항</p><p>오답 {result.ids.length - result.correct - result.unanswered} · 미응답 {result.unanswered}</p><p>소요 시간 {formatTime(result.seconds)}</p>{outCount > 0 && inScope.length > 0 ? <p>2027 기준 제외 {outCount}문항을 빼면 {inScopeCorrect} / {inScope.length}문항 · {Math.round(inScopeCorrect / inScope.length * 100)}점</p> : null}</div><div className="result-actions"><button onClick={onHome}>대시보드로</button><button className="primary" disabled={!missed.length} onClick={onRetry}>오답·미응답 {missed.length}문항 다시 풀기</button></div></div><div className="review-panel"><h2>문항별 채점</h2>{result.ids.map((id, index) => { const question = questionById.get(id); const exam = examById.get(question?.exam); const answer = result.answers[id]; const scope = writtenScopeOf(SCOPE, id); const fix = writtenAnswerNoteOf(ANSWER_NOTES, id); return <details className="review-item" key={id}><summary>{index + 1}. {question?.exam} · {question?.number}번 · {isWrittenCorrect(question, answer) ? '정답' : answer ? '오답' : '미응답'} <span>내 답 {answer || '—'} / 정답 {writtenAnswerLabel(question)}</span>{scope ? <em className={`scope-badge ${scope.status}`}>{SCOPE_LABEL[scope.status]}</em> : null}{fix ? <em className={`note-badge${fix.answer ? ' fixed' : ''}`}>{fix.answer ? '정답 보정' : '해설'}</em> : null}</summary><ScopeNote id={id} reveal /><AnswerNote id={id} /><div className="source-meta">{sourceMetaOf(question, exam)}</div><div className="source-paper">{question?.images.map((image, imageIndex) => <img key={imageIndex} src={image} alt={`${id} 문제 이미지 ${imageIndex + 1}`} />)}</div><QuestionExplanation question={question} reveal /><img className="answer-image" src={exam?.answerImage} alt={`${exam?.year}년 ${exam?.round}회 ${answerSheetLabel(exam)}`} /><RelatedTheory questionId={id} questionTopics={questionTopics} onTheory={onTheory} available={mayShowWrittenTheory({ completed: true })} /></details>; })}</div></section>;
}

function Stats({ questions, state, attempts, correct, onExport, onImport, onReset }) {
  const solved = Object.values(state.progress).filter((item) => item.attempts).length;
  return <section className="stack"><div className="metrics"><Metric label="풀이 문항 수(중복 제외)" value={solved} /><Metric label="총 응답 횟수" value={attempts} /><Metric label="누적 정답률" value={attempts ? Math.round(correct / attempts * 100) : 0} suffix="%" /><Metric label="학습 일수" value={state.days.length} suffix="일" /></div><div className="content-panel"><h2>과목별 정답률</h2>{SUBJECTS.map((subject) => { const items = questions.filter((question) => question.subject === subject).map((question) => state.progress[question.id]).filter(Boolean); const total = items.reduce((sum, item) => sum + item.attempts, 0); const wins = items.reduce((sum, item) => sum + item.correct, 0); return <div className="stats-row" key={subject}><span>{subject}</span><div className="progress"><span style={{ width: `${total ? wins / total * 100 : 0}%` }} /></div><small>{total ? Math.round(wins / total * 100) : 0}% ({wins}/{total})</small></div>; })}</div><div className="content-panel"><div className="section-heading"><h2>최근 학습 이력</h2><small>최대 200개 세션</small></div>{state.history.length ? state.history.map((item) => <div className="history-row" key={item.id}><div><strong>{displayWrittenTitle(item.title)}</strong><small>{new Date(item.date).toLocaleString('ko-KR')} · {formatTime(item.seconds)}</small></div><strong>{Math.round(item.correct / item.total * 100)}점 <small>{item.correct}/{item.total}</small></strong></div>) : <p className="empty">학습을 마치면 이곳에 결과가 쌓입니다.</p>}</div><div className="content-panel"><h2>학습 기록 백업</h2><p>기록은 이 브라우저에 자동 저장됩니다. 다른 기기에서 이어가려면 백업을 내보내고 가져오세요.</p><div className="backup-actions"><button onClick={onExport}>백업 내보내기</button><label className="button-label">백업 가져오기<input type="file" accept="application/json,.json" onChange={onImport} /></label><button className="danger" onClick={onReset}>기록 초기화</button></div></div></section>;
}

function About({ exams, total }) {
  const scope = SCOPE_TOTAL;
  const selected = exams.filter((exam) => exam.partialSelection);
  const selectedYears = [...new Set(selected.map((exam) => exam.year))].join('·');
  return <section className="stack"><div className="content-panel"><span className="year-tag">PDF·협회 문서 기반 자료 안내</span><h2>기출문제 {total.toLocaleString()}문항과 답안표</h2><p>제공된 네트워크관리사 2급 필기 과년도 문제 PDF와 협회 공개 문서를 기준으로 구성했습니다.</p><ul><li>{bankYearLabel(exams)}년 총 {exams.length}회 {total.toLocaleString()}문항. 2022–2026년은 회차마다 50문항 전부를 실었습니다.</li>{selected.length ? <li>{selectedYears}년 {selected.length}개 회차는 선별 기출입니다. 원본 50문항 가운데 문항·답안 검수를 통과한 문항만 실었습니다({selected.map((exam) => `${exam.round}회 ${exam.selectedCount ?? '?'}문항`).join(' · ')}). 문항 번호는 원본 번호를 그대로 써서 중간 번호가 비어 있습니다.</li> : null}<li>2022년 1회~2026년 2회는 PDF에서, 2026년 4회는 협회 자료실 공개 문서에서 분리한 원본 이미지입니다.</li><li>2026년 3회는 협회 원본 문서를 확보하지 못해 CBT 공개 문항의 글자를 같은 양식으로 다시 그린 이미지입니다. 원본과 줄바꿈·글꼴이 다를 수 있습니다.</li>{selected.length ? <li>{selectedYears}년 선별 기출도 공개 재게시 문서와 대조해 같은 양식으로 다시 그린 이미지이며, 문제 이미지에 정답 표시는 없습니다.</li> : null}<li>정답은 각 회차의 가채점 답안표를 기준으로 합니다.{selected.length ? ` ${selectedYears}년 선별 기출은 재게시 답안을 문항별 풀이와 기술 문서로 다시 대조한 검수 답안을 기준으로 합니다.` : ''} 2026년 3회는 CBT 공개 정답 기준이며 23번(①·③)과 46번(②·③)은 복수 정답으로 채점합니다.</li><li>2026년 3회 32번은 ④로 채점합니다. 일부 정리 자료에는 ①로 적혀 있으나, CBT 공개 정답과 Windows Server DHCP 임대 기간 설정 단위(일·시간·분)를 근거로 ④를 택했습니다.</li><li>2023년 4회 40번은 ④로 채점합니다. 답안표는 ①이나, BIND 공식 문서에서 listen-on은 서버가 질의를 받을 주소이고 질의를 허용할 클라이언트는 allow-query로 정하므로 옳은 설명은 ④뿐입니다.</li>{selected.length ? <li>{selectedYears}년 선별 기출은 문항마다 채점 뒤 해설을 표시합니다.</li> : null}<li>그 밖의 회차는 제공 자료에 별도 해설이 없습니다. 답안표나 지문에 의문이 있는 {ANSWER_NOTE_COUNT}문항(보기 오기, 운영체제별 옵션 차이 등)만 채점 뒤 짧은 해설과 근거 문서를 표시합니다.</li><li>과년도 PDF는 응시자 안내 노션 페이지에서 받을 수 있습니다.</li></ul></div><div className="content-panel"><h2>학습 방식</h2><ul><li><strong>회차 연습:</strong> 문항별 정답을 확인합니다. 시간 제한이 없습니다.</li><li><strong>실전 시험:</strong> 문항당 1분 제한(50문항이면 50분), 제출 전 정답 비공개입니다. 중간에 나가도 제한시간은 계속 흐릅니다.</li><li><strong>미풀이 우선 10문항:</strong> 미풀이 문항을 우선해 10개를 선택합니다. 시간 제한이 없습니다.</li><li><strong>학습 재개:</strong> 답안과 위치를 자동 저장합니다.</li><li><strong>오답 목록:</strong> 답을 고른 문항만 채점해 담습니다. 풀지 않은 문항은 미풀이로 남습니다.</li></ul><p className="notice">협회 확정 답안을 확인한 자료는 아닙니다. 채점 기준은 각 회차의 가채점 답안표(2026년 3회는 CBT 공개 정답{selected.length ? `, ${selectedYears}년 선별 기출은 검수 답안` : ''})이며, 2023년 4회 40번만 공식 문서에 따라 보정했습니다.</p></div><div className="content-panel"><h2>2027 출제 기준 표시</h2><p>협회 공지(2025-01-13)에 따라 2025년 8월 1일부터 Windows 문항은 Windows Server 2022 기준입니다(이전 Windows Server 2016). {SCOPE.basis.checked} 현재 2026·2027년 출제 기준 변경 공지는 없습니다. <a href={SCOPE.basis.notice} target="_blank" rel="noreferrer">협회 공지</a></p><ul><li><strong>검토 범위:</strong> 기준이 바뀌기 전 회차({bankYears(exams).at(-1)}년 1회~2025년 2회)의 NOS 과목 전 문항과, 다른 과목·회차에서 옛 버전이나 옛 기술 용어가 나오는 문항을 Windows Server 2022와 현재 Linux(RHEL 9 계열) 기준으로 대조했습니다.</li>{scope.exclude ? <li><strong>2027 기준 제외 {scope.exclude}문항:</strong> 지문이 이전 출제 기준(Windows Server 2016)이거나, RHEL 9에서 쓰지 않는 옛 방식(init 6, yum, iptables, ifconfig 등)을 다루는 문항입니다. 보기에 운영체제별 옵션이 섞였거나 답안표 정답의 근거가 약한 3문항(2022년 3회 33번, 2023년 3회 32번, 2025년 3회 38번)도 함께 뺐습니다. 회차 연습·실전 시험·미풀이 우선 10문항·문제은행·오답 목록에서 모두 뺐습니다. 문제은행의 「2027 기준」 필터에서 「기준 제외 문항만」을 고르면 따로 볼 수 있습니다.</li> : <li><strong>2027 기준 제외 문항:</strong> 없습니다.</li>}{scope.mark ? <li><strong>2027 기준 확인 {scope.mark}문항:</strong> 지문에 옛 버전 표기가 있으나 정답은 그대로인 문항입니다. 채점 뒤 달라진 점을 안내합니다.</li> : null}<li>같은 내용이 2025년 3회 이후 회차에도 같은 정답으로 나온 문항(netstat, /var/log/dmesg, UID 500 예시 등)은 빼지 않았습니다.</li>{scope.exclude ? <li>이전 회차는 제외 문항만큼 문항 수가 줄어듭니다. 실전 시험 제한시간도 문항 수에 맞춰 문항당 1분으로 줄어듭니다.</li> : null}<li>협회는 Linux 배포판을 밝히지 않습니다. 최근 회차에 나온 RHEL 9 계열 동작(systemd, GRUB 2, dnf 등)을 기준으로 판단했습니다.</li><li>판단 근거는 협회 공지와 Microsoft·Red Hat 공식 문서이며, 제외 문항을 풀면 채점 뒤 근거 문서 링크를 함께 표시합니다.</li></ul></div></section>;
}
