// 필기·실기 하루 완성 코스의 단계. 권장 시간은 계획 값이다.
// 필기 세트 데이터(oneday-written.json)는 scripts/build-oneday-sets.mjs가 만든다.
// 실기 Windows·라우터 단계는 실습형 하루 완성 코스(practical.mjs의 ONE_DAY_COURSE)를 그대로 가져온다.
import { ONE_DAY_COURSE, SHORT_TYPING, shortTypingUrl } from './practical.mjs';

export const ONEDAY_TRACKS = [
  { id: 'written', label: '필기 하루 코스', path: '/learn/oneday' },
  { id: 'practical', label: '실기 하루 코스', path: '/learn/oneday?track=practical' },
];

export const WRITTEN_SUBJECTS = ['네트워크일반', 'TCP/IP', 'NOS', '네트워크운용기기'];
// 실기 단답형/객관식 학생용 문항 수(src/content/practical-questions.json). 시험에서 같은 값인지 확인한다.
export const PRACTICAL_QUESTION_COUNT = 24;

const examLabel = (exam) => `${exam.year}년 ${exam.round}회`;
const internal = (label, href) => ({ label, href, external: false });

export function writtenCourse(data, topics) {
  const theory = topics.filter((topic) => WRITTEN_SUBJECTS.includes(topic.subject));
  const { repeat3, repeat2 } = data.sets;
  const [last, previous] = data.finalExams;
  const steps = [
    { id: 'theory', time: '약 1시간', title: `4과목 핵심 이론 ${theory.length}개 주제`,
      text: '과목별 주제의 설명과 예제를 읽고 주제마다 개념 확인 문항을 풉니다. 다 읽은 주제는 「읽음으로 표시」 버튼으로 기록합니다.',
      links: theory.map((topic) => internal(topic.title, `#/learn/theory/${topic.id}?from=${encodeURIComponent('/learn/oneday')}`)),
      progress: { kind: 'theory', ids: theory.map((topic) => topic.id) } },
    { id: 'repeat3', time: '약 2시간', title: `${repeat3.title} ${repeat3.ids.length}문항`,
      text: '수록 회차 중 3개 이상 회차에 같은 문제가 나온 문항입니다. 연습 모드로 한 문항씩 정답을 확인하고 해설을 읽습니다. 중간에 나가도 같은 링크나 「이어 풀기」로 멈춘 위치부터 계속합니다.',
      subjects: repeat3.subjects, links: [internal('세트 풀기', '#/written/set/repeat3')], progress: { kind: 'set', set: 'repeat3' } },
    { id: 'repeat2', time: '약 2시간', title: `${repeat2.title} ${repeat2.ids.length}문항`,
      text: '2개 회차에 같은 문제가 나온 문항입니다. 3회 이상 세트와 같은 방법으로 풉니다.',
      subjects: repeat2.subjects, links: [internal('세트 풀기', '#/written/set/repeat2')], progress: { kind: 'set', set: 'repeat2' } },
    { id: 'review', time: '약 1시간', title: '오답 다시 풀기',
      text: '오답 목록에서 문항 수를 고르고 「조건별 학습 시작」으로 다시 풉니다. 다시 맞힌 문항은 오답 목록에서 빠집니다.',
      links: [internal('오답 목록 열기', '#/written/review')], progress: { kind: 'wrong' } },
    { id: 'final', time: '약 1시간', title: `마무리 실전 ${examLabel(last)}`,
      text: `${last.count}문항을 제한시간 ${last.count}분 안에 풉니다. 제출 전까지 정답을 표시하지 않으며, 채점 뒤 「오답·미응답 다시 풀기」로 틀린 문항을 확인합니다. 링크를 누르면 타이머가 바로 시작됩니다.`,
      links: [internal(`실전 시험 시작(${last.count}분)`, `#/written/round/${last.id}/exam`)], progress: { kind: 'exam', exam: last } },
  ];
  const extra = previous ? { id: 'extra', time: '약 1시간', title: `시간이 남으면 ${examLabel(previous)} 실전`,
    text: `같은 방식으로 ${previous.count}문항을 ${previous.count}분 안에 풉니다. 이 회차와 ${examLabel(last)} 문항은 반복 출제 세트에 넣지 않았습니다.`,
    links: [internal(`실전 시험 시작(${previous.count}분)`, `#/written/round/${previous.id}/exam`)], progress: { kind: 'exam', exam: previous } } : null;
  return { steps, extra };
}

const fromLabCourse = (id, extra = {}) => {
  const step = ONE_DAY_COURSE.find((item) => item.id === id);
  if (!step) throw new Error(`실습형 하루 완성 코스에 ${id} 단계가 없습니다.`);
  return { id: step.id, time: step.time, title: step.title, text: step.text,
    links: step.links.map((link) => ({ label: link.label, href: link.url, title: link.title, external: true })), ...extra };
};

export function practicalCourse() {
  const steps = [
    { id: 'cabling', time: '약 1시간', title: '작업형 케이블 제작',
      text: 'T568A·T568B 배열과 다이렉트·크로스 결선을 확인합니다. 틀린 핀은 핀별 복습과 배열 교정에서 다시 맞춥니다.',
      links: [internal('작업형 안내', '#/practical/work'), internal('케이블링 연습', '#/cabling'), internal('핀별 복습', '#/cabling/pins'), internal('배열 교정', '#/cabling/correction')] },
    { id: 'short-type', time: '약 30분', title: '단답형 따라 치기',
      text: `정답 표기를 보면서 그대로 입력합니다. 범주를 하나씩 열어 프로토콜·포트 번호·명령 표기를 손에 익힙니다(8개 범주 · ${SHORT_TYPING.count}문항). 글자마다 맞고 틀림이 색으로 표시되며 ${SHORT_TYPING.title}이 새 탭에서 열립니다.`,
      links: SHORT_TYPING.categories.map((category) => ({ label: category.label, href: shortTypingUrl(category.id), external: true })) },
    { id: 'questions', time: '약 30분', title: `단답형/객관식 ${PRACTICAL_QUESTION_COUNT}문항 문제풀이`,
      text: '용어 입력·단일 선택·복수 선택 문항을 풀고 「오답 복습」으로 틀린 문항을 다시 풉니다.',
      links: [internal('문제풀이 시작', '#/practical/questions')] },
    fromLabCourse('win-guide'),
    fromLabCourse('win-alone'),
    fromLabCourse('router'),
    fromLabCourse('final'),
  ];
  const rest = fromLabCourse('win-rest');
  return { steps, extra: { ...rest, id: 'extra', title: `시간이 남으면 ${rest.title}` } };
}
