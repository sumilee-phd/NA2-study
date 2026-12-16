export const PRACTICAL_NAV = [
  { id: 'home', path: '/practical', label: '실기 홈' },
  { id: 'work', path: '/practical/work', label: '작업형' },
  { id: 'lab', path: '/practical/lab', label: '실습형' },
  { id: 'questions', path: '/practical/questions', label: '단답형/객관식' },
];

export const PRACTICAL_AREAS = [
  { id: 'work', number: '01', title: '작업형', subtitle: '케이블 제작·결선', path: '/practical/work', status: '케이블링 연습 가능',
    description: '핀 배열을 익힌 뒤, 실제 케이블에 커넥터를 연결하고 다이렉트·크로스 결선을 확인합니다.',
    subjects: ['T568A·T568B', '다이렉트·크로스', '제작·점검'], action: '작업형 학습 안내' },
  { id: 'lab', number: '02', title: '실습형', subtitle: '라우터·Windows Server', path: '/practical/lab', status: '8개 과제 · 설정값 점검',
    description: '문제에 제시된 조건을 읽고 라우터와 Windows Server의 설정을 직접 수행하는 영역입니다.',
    subjects: ['IPv4·DHCP·DNS', '라우터 설정·저장'], action: '실습 자료 열기' },
  { id: 'questions', number: '03', title: '단답형/객관식', subtitle: '용어 입력·조건에 맞는 보기 선택', path: '/practical/questions', status: '24문항 연습·오답 복습·타자 연습기',
    description: '설명에 해당하는 용어를 짧게 쓰거나, 주어진 조건에 맞는 보기를 하나 또는 여러 개 고릅니다.',
    subjects: ['단답형', '단일 선택', '복수 선택'], action: '문제풀이 시작' },
];

export const PRACTICAL_SOURCES = {
  examStandard: { title: 'ICQA 출제기준 변경 안내', url: 'https://www.icqa.or.kr/cn/board/notice/463', checkedAt: '2026-10-23' },
  mock64: { title: 'ICQA 모의고사 예제 64bit 안내', url: 'https://www.icqa.or.kr/cn/board/dataroom/20', checkedAt: '2026-10-23' },
  router: { title: 'ICQA Router Emulator 안내', url: 'https://www.icqa.or.kr/cn/board/dataroom/21', checkedAt: '2026-10-23' },
  windows64: { title: 'ICQA 실습용 에뮬레이터 64bit 안내', url: 'https://www.icqa.or.kr/cn/board/dataroom/18', checkedAt: '2026-10-23' },
  downloads: { title: 'ICQA 네트워크관리사 자료실', url: 'https://www.icqa.or.kr/cn/board/dataroom?sca=%EB%84%A4%ED%8A%B8%EC%9B%8C%ED%81%AC%EA%B4%80%EB%A6%AC%EC%82%AC', checkedAt: '2026-10-23' },
};

export const PRACTICE_APPS = [
  { id: 'winsrv', group: 'windows', title: 'Windows 서버 설정 연습기', url: 'https://sumilee-phd.github.io/NA2-winsrv/',
    description: '서버 창을 직접 클릭해 네트워크 속성·로컬 보안 정책·DHCP·DNS·IIS·FTP·로컬 사용자 및 그룹·서비스를 설정하고 최종 설정값을 채점합니다.',
    facts: ['Windows Server 2022 기준', '8개 유형 · 과제 45개', '40분 실전 세트'] },
  { id: 'router', group: 'router', title: '라우터 명령 타자 연습', url: 'https://sumilee-phd.github.io/NA2-router/',
    description: '프롬프트를 보며 라우터 명령을 직접 입력하고, 실행 중인 설정과 저장된 설정을 나눠 채점합니다.',
    facts: ['시험 프로그램 명령 기준', '과제 26개', '20분 실전 세트'] },
];

/* 단답형 따라 치기: 단답형 타자 연습의 「1 따라 치기」를 범주별로 바로 연다(?view=type&cat=…).
   문제풀이(단답형/객관식 24문항)와 기록이 섞이지 않도록 연습기 쪽 기록에만 남는다. 범주 값과 문항 수는 그 연습기의 js/bank.js와 같게 둔다. */
export const SHORT_TYPING = {
  title: '단답형 타자 연습', url: 'https://sumilee-phd.github.io/NA2-short/', count: 87,
  description: '실기 10~15번 단답형·선택형의 용어·명령·서브넷 계산을 타자 연습처럼 직접 입력하고 채점합니다. 따라 치기 → 보고 떠올리기 → 계산 연습 → 실전 세트 → 오답 노트 순서로 진행합니다.',
  facts: ['8개 범주 · 93문항', '서브넷 계산 8개 유형', '6문항 · 15분 실전 세트', '암기 카드'],
  categories: [
    { id: 'proto', label: '프로토콜·기술 용어' },
    { id: 'sec', label: '보안·가상 사설망' },
    { id: 'layer', label: '계층·PDU' },
    { id: 'port', label: '포트 번호' },
    { id: 'route', label: '라우팅 프로토콜' },
    { id: 'addr', label: 'IP 주소 체계' },
    { id: 'tcp', label: 'TCP·UDP·ICMP' },
    { id: 'cmd', label: '리눅스·윈도우 명령' },
  ],
};
export const shortTypingUrl = cat => `${SHORT_TYPING.url}?view=type${cat ? `&cat=${cat}` : ''}`;

const WINSRV_URL = PRACTICE_APPS.find(app => app.id === 'winsrv').url;
const ROUTER_URL = PRACTICE_APPS.find(app => app.id === 'router').url;

/* 하루 완성 코스: Windows는 유형마다 첫 과제를 따라 하기(?guide=1)로 연 뒤 같은 과제를 혼자 풀고, 라우터는 연습기의 단계 순서를 따른다. 권장 시간은 계획 값이다. */
export const ONE_DAY_TASKS = [
  { id: 'net-1', type: '네트워크 속성', title: '고정 IP 주소와 DNS 서버 지정' },
  { id: 'sec-1', type: '로컬 보안 정책', title: '암호 길이 · 기억 개수 · 복잡성' },
  { id: 'dhcp-1', type: 'DHCP', title: '새 범위 · 제외 범위 · 임대 기간' },
  { id: 'dns-1', type: 'DNS', title: '새 주 영역과 호스트(A) 레코드' },
  { id: 'web-1', type: '웹(IIS)', title: '웹 사이트 추가와 바인딩' },
  { id: 'ftp-1', type: 'FTP', title: 'FTP 사이트 추가(SSL 없음)' },
  { id: 'user-1', type: '로컬 사용자 및 그룹', title: '새 사용자와 암호 옵션' },
  { id: 'svc-1', type: '서비스', title: 'IPv6 전환 기술 서비스 끄기' },
];
const taskLink = (task, guide) => ({ label: task.type, title: task.title, url: `${WINSRV_URL}?task=${task.id}${guide ? '&guide=1' : ''}` });
export const ONE_DAY_COURSE = [
  { id: 'win-guide', time: '약 1시간', title: 'Windows 따라 하기',
    text: '유형마다 첫 과제를 따라 하기로 엽니다. 주황 테두리를 친 곳을 누르고 표시된 값을 넣으면 다음 단계로 넘어갑니다. 서브넷 마스크·SOA 단위처럼 계산이 필요한 값은 근거도 함께 나옵니다.',
    links: ONE_DAY_TASKS.map(task => taskLink(task, true)) },
  { id: 'win-alone', time: '약 1시간', title: 'Windows 혼자 하기',
    text: '같은 8개 과제를 안내 없이 풀고 채점합니다. 통과하지 못하면 「처음부터」로 다시 풉니다.',
    links: ONE_DAY_TASKS.map(task => taskLink(task, false)) },
  { id: 'win-rest', time: '약 2시간 30분', title: 'Windows 나머지 과제 37개',
    text: '과제 목록에서 유형별 남은 과제를 혼자 풉니다. 막히는 과제만 「따라 하기」로 확인한 뒤 다시 혼자 풉니다.',
    links: [{ label: '과제 목록 열기', url: WINSRV_URL }] },
  { id: 'router', time: '약 1시간 30분', title: '라우터 따라 치기 → 유형 과제',
    text: '1단계 「따라 치기」로 명령을 손에 익히고, 2단계 「프롬프트 읽기」를 거쳐 3단계 「유형 과제」 26개를 지시문만 보고 저장까지 입력합니다.',
    links: [{ label: '라우터 연습기 열기', url: ROUTER_URL }] },
  { id: 'final', time: '약 1시간 30분', title: '실전 세트와 오답 다시 풀기',
    text: 'Windows 실전 세트(8문항 · 40분)와 라우터 실전 세트(3문항 · 20분)를 풉니다. 틀린 Windows 유형은 과제 목록에서, 라우터는 5단계 「오답 노트」에서 다시 풉니다.',
    links: [{ label: 'Windows 실전 세트', url: WINSRV_URL }, { label: '라우터 실전 세트', url: ROUTER_URL }] },
];

export function practicalSection(path) {
  if (path === '/cabling' || path.startsWith('/cabling/')) return 'work';
  if (path === '/practical/lab' || path.startsWith('/practical/lab/')) return 'lab';
  return PRACTICAL_NAV.find(item => item.path === path)?.id || null;
}
