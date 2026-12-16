// 화면과 입력 판정에는 원문을 유지하고 한국어 음성 합성에 넘길 문장만 변환한다.
const letters = '에이 비 씨 디 이 에프 지 에이치 아이 제이 케이 엘 엠 엔 오 피 큐 알 에스 티 유 브이 더블유 엑스 와이 제트'.split(' ');
const digits = '영일이삼사오육칠팔구';
const spell = value => Array.from(value.toUpperCase(), c => letters[c.charCodeAt(0) - 65] ?? digits[c] ?? c).join(' ');

// 주소는 옥텟별로 읽고, IPv6의 16진수와 권한 비트는 자릿수를 보존한다.
function number(value) {
  const n = Number(value);
  if (n < 10) return digits[n];
  const h = Math.floor(n / 100), t = Math.floor(n / 10) % 10, u = n % 10;
  return (h ? (h === 1 ? '' : digits[h]) + '백' : '') +
    (t ? (t === 1 ? '' : digits[t]) + '십' : '') + (u ? digits[u] : '');
}

const words = {
  Adaptive: '어댑티브', SYN: '에스와이엔', ACK: '에이씨케이', FIN: '에프아이엔', RECEIVED: '리시브드',
  ESTABLISHED: '이스태블리시드', LISTENING: '리스닝', LISTEN: '리슨',
  TCP: '티씨피', UDP: '유디피', IP: '아이피', ip: '아이피', OSI: '오에스아이',
  IPv4: '아이피브이포', IPv6: '아이피브이식스', ICMPv4: '아이씨엠피 버전 사',
  ICMPv6: '아이씨엠피 버전 육', RIPv2: '립 버전 이', IPsec: '아이피섹',
  QoS: '큐오에스', IEEE: '아이트리플이', T568B: '티 오 육 팔 비', Mbps: '메가비피에스', ms: '밀리초',
  L2: '엘 투', L3: '엘 쓰리', POP3: '팝 쓰리', VLAN: '브이랜', LAN: '랜',
  ARP: '에이알피', RARP: '알에이알피', MAC: '맥', NAT: '나트', RIP: '립',
  RAID: '레이드', RAM: '램', NVRAM: '엔브이램', RHEL: '렐', GRUB: '그럽',
  Linux: '리눅스', Windows: '윈도우', UNIX: '유닉스', Server: '서버', Shell: '셸',
  Router: '라우터', config: '컨피그', configure: '컨피겨', terminal: '터미널',
  enable: '이네이블', copy: '카피', show: '쇼', route: '라우트', address: '어드레스',
  users: '유저스', version: '버전', pool: '풀', OFFICE: '대문자 오피스', network: '네트워크',
  secondary: '세컨더리', no: '노', shutdown: '셧다운', if: '아이에프',
  chmod: '씨에이치 모드', chown: '씨에이치 오운', chage: '씨에이치 에이지',
  netstat: '넷스탯', crontab: '크론탭', ipconfig: '아이피 컨피그', pathping: '패스핑',
  tracert: '트레이스 알 티', traceroute: '트레이스 라우트', ping: '핑', lastb: '라스트 비',
  ls: '엘에스', ps: '피에스', df: '디에프', du: '디유', cd: '씨디', pwd: '피더블유디',
  vi: '브이아이', ss: '에스에스', dd: '디디', dw: '디더블유', ssh: '에스에스에이치',
  top: '탑', man: '맨', cat: '캣', more: '모어', free: '프리', file: '파일', sample: '샘플',
  nohup: '노헙', pstree: '피에스 트리', find: '파인드', etc: '이티씨', shadow: '섀도',
  passwd: '패스 더블유 디', proc: '프록', home: '홈', var: '바', usr: '유에스알',
  hosts: '호스츠', httpd: '에이치티티피 디', conf: '컨프', www: '더블유 더블유 더블유',
  upload: '업로드', fstab: '에프에스탭', log: '로그', sh: '에스에이치', txt: '티엑스티',
  dmesg: '디 엠 이 에스 지', btmp: '비 티 엠 피', output: '아웃풋', check: '체크',
  Redirect: '리다이렉트', Hop: '홉', Limit: '리밋', Unicast: '유니캐스트', Broadcast: '브로드캐스트',
  Sink: '싱크', Fast: '패스트', Ethernet: '이더넷', Star: '스타', Tunneling: '터널링',
  Sliding: '슬라이딩', Window: '윈도우', Dijkstra: '다익스트라', Attenuation: '어테뉴에이션',
  Multiplexing: '멀티플렉싱', Source: '소스', Port: '포트', Checksum: '체크섬',
  Round: '라운드', Robin: '로빈', Passive: '패시브', Mode: '모드', SWAP: '스왑',
  LimitRequestBody: '리밋 리퀘스트 바디', Hub: '허브', Docker: '도커', Repeater: '리피터',
  True: '트루', Echo: '에코', Request: '리퀘스트', Helper: '헬퍼', manager: '매니저',
  lab: '랩', exam: '이그잼', old: '올드', new: '뉴', running: '러닝', startup: '스타트업',
  default: '디폴트', allow: '얼라우', query: '쿼리', listen: '리슨', on: '온',
  dhcp: '디에이치씨피', eBGP: '이 비지피', Teredo: '테레도', Reply: '리플라이',
  Enter: '엔터', System32: '시스템 삼십이', drivers: '드라이버스', index: '인덱스',
  htm: '에이치티엠', html: '에이치티엠엘', mail: '메일', example: '이그잼플',
  Presentation: '프레젠테이션', Layer: '레이어', Selective: '셀렉티브', Repeat: '리피트',
  Stop: '스톱', and: '앤드', Wait: '웨이트', net: '넷', tools: '툴즈', Reverse: '리버스',
  Time: '타임', To: '투', Live: '리브', Network: '네트워크', Address: '어드레스',
  Translation: '트랜슬레이션', Apache: '아파치', Active: '액티브', Directory: '디렉터리',
  Print: '프린트', Working: '워킹', Bash: '배시', Zsh: '지 셸', Collision: '컬리전',
  Detection: '디텍션', ZigBee: '지그비', rlogin: '알 로그인', BitLocker: '비트로커',
  available: '어베일러블', Warning: '워닝', GRand: '그랜드', Unified: '유니파이드',
  Bootloader: '부트로더', Virtual: '버추얼', Web: '웹', Application: '애플리케이션', Firewall: '파이어월',
  Class: '클래스', ClientHello: '클라이언트 헬로', ServerHello: '서버 헬로', Finished: '피니시드',
  Syntax: '신택스', Semantics: '시맨틱스', Functions: '펑션스', Virtualization: '버추얼라이제이션',
  Management: '매니지먼트', Orchestration: '오케스트레이션', PaaS: '파스', IaaS: '이아스', SaaS: '사스',
  Platform: '플랫폼', as: '애즈', Service: '서비스', Infrastructure: '인프라스트럭처', Software: '소프트웨어',
  Fibre: '파이버', Channel: '채널', iSCSI: '아이스카시', Storage: '스토리지', Area: '에어리어',
  Attached: '어태치드', Encrypting: '인크립팅', File: '파일', System: '시스템', ReFS: '알이에프에스',
  Resilient: '리질리언트', Listen: '리슨', DocumentRoot: '도큐먼트 루트', KeepAlive: '킵 얼라이브',
  StartServers: '스타트 서버스', WinRM: '윈 알엠', Remote: '리모트', Users: '유저스', Security: '시큐리티',
  Account: '어카운트', Manager: '매니저', SystemRoot: '시스템 루트', Config: '컨피그', backup: '백업',
  rm: '알엠', rmdir: '알엠 디아이알', mv: '엠브이', mkdir: '엠케이 디아이알', perfmon: '퍼프몬',
  resmon: '레스몬', eventvwr: '이벤트 브이더블유알', taskmgr: '태스크 매니저', addr: '에이디디알',
  telnet: '텔넷', Telnet: '텔넷', nc: '엔씨', curl: '컬', lsattr: '엘에스 에이티티알', chattr: '씨에이치 에이티티알',
  root: '루트', Least: '리스트', Connections: '커넥션스', fdisk: '에프 디스크', gdisk: '지 디스크',
  mkfs: '엠케이 에프에스', mount: '마운트', findmnt: '파인드 엠엔티', Agent: '에이전트',
  Information: '인포메이션', Base: '베이스', Defined: '디파인드', Networking: '네트워킹',
  inetpub: '아이넷 펍', wwwroot: '더블유 더블유 더블유 루트', PowerShell: '파워셸', dir: '디아이알',
  sshd: '에스에스에이치 디', systemctl: '시스템 씨티엘', start: '스타트', status: '스테이터스',
  Checkpoint: '체크포인트', Containers: '컨테이너스', wq: '더블유 큐', Mail: '메일', Exchanger: '익스체인저',
  all: '올', arp: '에이알피', Maximum: '맥시멈', Client: '클라이언트', Lead: '리드', Pre: '프리', boot: '부트',
  eXecution: '엑시큐션', Environment: '인바이런먼트', PoE: '피오이', Start: '스타트', of: '오브',
  Authority: '오소리티', multi: '멀티', tenant: '테넌트', server: '서버', client: '클라이언트',
  transparent: '트랜스페어런트', interface: '인터페이스', John: '존', renew: '리뉴', release: '릴리스',
  Resource: '리소스', Monitor: '모니터', useradd: '유저 애드', yum: '염', vsftpd: '브이에스 에프티피 디',
  install: '인스톨', dnf: '디엔에프', dig: '디그', nslookup: '엔에스 룩업', ifcfg: '아이에프 씨에프지',
  static: '스태틱', hop: '홉', count: '카운트', cost: '코스트', icmp: '아이씨엠피', echo: '에코',
  ignore: '이그노어', Authentication: '어센티케이션', Header: '헤더', Encapsulating: '인캡슐레이팅',
  Payload: '페이로드', Private: '프라이빗', Segment: '세그먼트', Packet: '패킷', Frame: '프레임', Bit: '비트',
};

const punctuation = {
  '/':'슬래시', '\\':'역슬래시', '_':'언더스코어', '-':'하이픈', '+':'플러스', '#':'샵',
  '>':'크다 기호', '|':'파이프', '*':'별표', '=':'등호', '~':'물결표', ':':'콜론',
};

export function pronounce(text) {
  return String(text ?? '')
    .replace(/\b(syn|ack|fin)\b|\b(syn|ack|fin)(?=_)/gi, flag => flag.toUpperCase())
    .replace(/\bipv([46])\b/gi, 'IPv$1')
    .replaceAll('흰주 주 흰초 파 흰파 초 흰갈 갈', '흰 주황, 주황, 흰 초록, 파랑, 흰 파랑, 초록, 흰 갈색, 갈색')
    .replaceAll('Go-Back-N', '고 백 엔').replaceAll('3-way handshake', '쓰리 웨이 핸드셰이크')
    .replaceAll("Don't Fragment", '돈트 프래그먼트').replaceAll('1000BASE-', '천 베이스 ')
    .replaceAll(':q!', '콜론 큐 느낌표').replaceAll(':wq', '콜론 더블유 큐')
    .replaceAll('100BASE-T', '백 베이스 티').replaceAll('10GBASE-', '텐 기가 베이스 ')
    .replaceAll('Hyper-V', '하이퍼 브이').replaceAll('Router>', '라우터 오른쪽 꺾쇠')
    .replaceAll('/flushdns', '슬래시 플러시 디엔에스').replaceAll('/displaydns', '슬래시 디스플레이 디엔에스')
    .replaceAll(':10,20s/old/new/g', '콜론 십 쉼표 이십 에스 슬래시 올드 슬래시 뉴 슬래시 지')
    .replaceAll('하이픈(-)', '하이픈').replaceAll('TTL=', '티티엘 값이 ')
    .replaceAll('6to4', '식스 투 포').replaceAll('3xx', '삼 엑스 엑스')
    .replaceAll('10.0.0.1~126에서 .1~.10을 빼면', '10.0.0.1부터 10.0.0.126까지에서, 마지막 옥텟이 일부터 십까지인 주소를 제외하면')
    .replaceAll('파이프 기호 |는', '파이프 기호는').replaceAll('-는 제거', '마이너스는 제거')
    .replaceAll(' − ', ' 빼기 ').replace(/(\d)~(?=\.?\d)/g, '$1에서 ')
    .replace(/((?:\d{1,3}\.){3}\d{1,3}) (?=\d{1,3}\.)/g, '$1, ')
    .replace(/\b(?:[\da-fA-F]{1,4}:){1,}:[\da-fA-F:]*|\b(?:[\da-fA-F]{1,4}:){7}[\da-fA-F]{1,4}\b/g,
      value => value.split(/(::?)/).map(part => part === '::' ? ' 이중 콜론 ' : part === ':' ? ' 콜론 ' : spell(part)).join(''))
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, value => value.split('.').map(number).join(' 쩜 '))
    .replace(/\b802\.(11|3|1Q)/g, (_, spec) => '팔공이 쩜 ' + (spec === '1Q' ? '일 큐' : number(spec)))
    .replace(/\b(\d)\.(\d{3})\b/g, (_, n, part) => digits[n] + ' 쩜 ' + spell(part))
    .replace(/\/(\d{1,2})\b/g, (_, n) => ' 슬래시 ' + number(n))
    .replace(/^0 10 \* \* 1 /, '영, 십, 별표, 별표, 일, ')
    .replace(/^(\d{1,2}) (\d{1,2})$/, (_, a, b) => number(a) + ', ' + number(b))
    .replace(/\b(?:644|754|755|774|0000|1110|11101011)\b/g, spell)
    .replace(/(?<![\w-])(?=[rwx-]*[rwx])(?:[r-][w-][x-]){1,3}(?![\w-])/g, value => spell(value))
    .replace(/(?:-rwxr-x--x|rwxr-xr-x|r-x)\b/g, value => spell(value))
    .replace(/(^|\s)-([a-zA-Z]+)\b/g, (_, space, option) =>
      space + '하이픈 ' + (option === 'exec' ? '이그젝' : (/[A-Z]/.test(option) ? '대문자 ' : '') + spell(option)))
    .replace(/\.(?=[a-zA-Z0-9])/g, ' 쩜 ')
    .replace(/[\/\\_+#>|*=:~-]/g, sign => ' ' + punctuation[sign] + ' ')
    .replace(/[a-zA-Z][a-zA-Z0-9]*/g, token =>
      Object.hasOwn(words, token) ? words[token] : /^(?:[a-z]|[A-Z0-9]+)$/.test(token) ? spell(token).replaceAll(' ', '') : token)
    .replaceAll('에스알와', '에스알과').replaceAll('샵 ', '샵')
    .replace(/(플러스|등호|물결표|크다 기호) (는|를)/g, '$1$2')
    .replace(/\s+/g, ' ').trim();
}
