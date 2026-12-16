import { useMemo } from 'react';
import ONEDAY from './content/oneday-written.json';
import { ONEDAY_TRACKS, WRITTEN_SUBJECTS, PRACTICAL_QUESTION_COUNT, writtenCourse, practicalCourse } from './content/oneday.mjs';
import { readWrittenProgress, writtenRoundTitle } from './modules/written/integration.mjs';
import { minutesOf, durationText, setProgress, wrongCount, latestRecord } from './oneday-model.mjs';
import './oneday.css';

const number = (value) => Number(value).toLocaleString('ko-KR');

function progressText(progress, written, learning) {
  if (!progress) return '';
  if (progress.kind === 'theory') return `읽음 ${progress.ids.filter((id) => learning.read[id]).length} / ${progress.ids.length}`;
  if (progress.kind === 'set') {
    const { solved, correct, total } = setProgress(written, ONEDAY.sets[progress.set].ids);
    return `풀이 ${number(solved)} / ${number(total)} · 최근 정답 ${number(correct)}`;
  }
  if (progress.kind === 'wrong') return `현재 오답 ${number(wrongCount(written))}문항`;
  if (progress.kind === 'exam') {
    const record = latestRecord(written, writtenRoundTitle(progress.exam, 'exam'));
    return record ? `최근 기록 ${record.correct} / ${record.total} · ${new Date(record.date).toLocaleDateString('ko-KR')}` : '실전 기록 없음';
  }
  return '';
}

function Step({ step, written, learning, extra = false }) {
  const status = progressText(step.progress, written, learning);
  return <li className={extra ? 'oneday-step is-extra' : 'oneday-step'}>
    <div className="oneday-step-head"><h3>{step.title}</h3><span className="oneday-time">{step.time}</span></div>
    <p>{step.text}</p>
    {step.subjects && <p className="oneday-subjects">{WRITTEN_SUBJECTS.map((subject) => `${subject} ${step.subjects[subject] ?? 0}`).join(' · ')}</p>}
    {status && <p className="oneday-status">{status}</p>}
    <div className="oneday-links">{step.links.map((link) => link.external
      ? <a key={link.href + link.label} href={link.href} target="_blank" rel="noopener noreferrer" title={link.title}>{link.label}<span aria-hidden="true"> ↗</span><span className="hub-sr-only"> (새 탭)</span></a>
      : <a key={link.href + link.label} href={link.href}>{link.label}</a>)}</div>
  </li>;
}

export default function OneDay({ track, topics, learning }) {
  const current = track === 'practical' ? 'practical' : 'written';
  // 필기 기록은 읽기만 한다. 페이지에 들어올 때마다 다시 읽는다.
  const written = useMemo(() => readWrittenProgress(), []);
  const course = useMemo(() => current === 'practical' ? practicalCourse() : writtenCourse(ONEDAY, topics), [current, topics]);
  const total = durationText(course.steps.reduce((sum, step) => sum + minutesOf(step.time), 0));
  const studyTotal = ONEDAY.source.questions - ONEDAY.source.excluded;
  const finals = ONEDAY.finalExams.map((exam) => `${exam.year}년 ${exam.round}회`).join(', ');
  return <>
    <header className="hub-page-title"><span className="hub-eyebrow">ONE-DAY COURSE</span><h1>필기·실기 하루 완성 코스</h1><p>시험 전날 하루 동안 필기 또는 실기 범위를 순서대로 정리하는 학습 계획입니다. 권장 시간은 계획 값입니다.</p></header>
    <nav className="oneday-tracks" aria-label="하루 완성 코스 선택">{ONEDAY_TRACKS.map((item) => <a key={item.id} href={`#${item.path}`} className={current === item.id ? 'is-current' : ''} aria-current={current === item.id ? 'page' : undefined}>{item.label}</a>)}
      <a href={`#/learn/cram?track=${current}`}>필실기 뽀개기 · 빈도순 따라 치기</a>
      <a href={`#/learn/cram?track=${current}&mode=play`}>자동 재생</a>
      <a href={`#/learn/cram?track=${current}&mode=voice`}>음성 재생</a>
    </nav>
    {current === 'written'
      ? <section className="oneday-intro" aria-label="필기 하루 코스 안내"><div className="oneday-facts"><div><span>2027 기준 학습 문항</span><b>{number(studyTotal)}</b></div><div><span>반복 출제 3회 이상</span><b>{ONEDAY.sets.repeat3.ids.length}</b></div><div><span>반복 출제 2회</span><b>{ONEDAY.sets.repeat2.ids.length}</b></div><div><span>합계 권장 시간</span><b className="is-text">{total}</b></div></div><p>반복 출제 세트는 수록 {ONEDAY.source.exams}회 기출 중 문제·보기·정답이 모두 같은 문항이 여러 회차에 나온 경우를 나온 회차 수로 나눈 것입니다. 같은 문제는 가장 최근 회차의 문항 하나만 넣고, 2027 기준 제외 문항과 마무리 실전 회차({finals}) 문항은 제외합니다. 진행 기록은 이 브라우저의 필기 문제풀이 기록에서 계산합니다.</p></section>
      : <section className="oneday-intro" aria-label="실기 하루 코스 안내"><div className="oneday-facts"><div><span>작업형</span><b className="is-text">케이블</b></div><div><span>단답형/객관식</span><b>{PRACTICAL_QUESTION_COUNT}</b></div><div><span>실습형</span><b className="is-text">Windows·라우터</b></div><div><span>합계 권장 시간</span><b className="is-text">{total}</b></div></div><p>작업형과 단답형/객관식을 먼저 정리한 뒤, 두 연습기로 실습형 Windows Server 8개 유형과 라우터 명령을 한 번씩 연습합니다. 3번 단계부터의 연습기 링크는 새 탭에서 열리며, 진행 기록은 각 연습기에 저장됩니다.</p></section>}
    <ol className="oneday-steps">{course.steps.map((step) => <Step key={step.id} step={step} written={written} learning={learning}/>)}</ol>
    {course.extra && <ol className="oneday-steps oneday-extra" aria-label="추가 단계"><Step step={course.extra} written={written} learning={learning} extra/></ol>}
  </>;
}
