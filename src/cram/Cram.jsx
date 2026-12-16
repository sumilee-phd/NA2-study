import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, useMemo } from 'react';
import { written, repeated, recentCards, labs, sections, subjectOptions, selectedCards, checkInput, wrap } from './deck.mjs';
import { narrate, phaseLabels } from './narration.mjs';
import RecordedAudio from './RecordedAudio.jsx';
import { programFor } from './program.mjs';
import { Icon, Circuit } from './Icons.jsx';
import './cram.css';

const savedKey = 'na2_cram_marks_v1';
const readMarks = () => {
  try {
    const ids = JSON.parse(localStorage.getItem(savedKey) || '[]');
    if (Array.isArray(ids) && ids.every(id => typeof id === 'string')) return new Set(ids);
  } catch { /* 파일로 열 때 저장소가 차단될 수 있습니다. */ }
  return null;
};
const number = n => String(n).padStart(2,'0');

function Sources({ card, close }) {
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} className="cr-info" aria-labelledby="cr-info-title" onClose={close}
    onClick={e => { if (e.target === dialog.current) dialog.current.close(); }}>
    <div><header><h2 id="cr-info-title">출제 빈도 기준</h2><button aria-label="닫기" onClick={() => dialog.current.close()}><Icon name="close"/></button></header>
      {card && <section><strong>{card.track} · {card.topic || card.subject}</strong>
        {card.refs ? <ul>{card.refs.map(id => {
          const [year, round, q] = id.split('-');
          return <li key={id}>{year}년 {+round}회 {+q.slice(1)}번</li>;
        })}</ul> : <p>{card.topic === '기타 주제' ? '응시자 복원 19회분에서 1~2개 회차에만 등장한 주제를 모았습니다.' : `응시자 복원 19회분 중 이 유형이 ${card.times}개 회차에 등장했습니다.`}</p>}
      </section>}
      <h3>필기 · 동일 문항의 출제 회차 수</h3>
      <p>학습센터의 2021~2026년 기출 24회분에서 학습 제외 문항을 뺀 뒤 문제, 보기 구성, 정답이 같은 문항을 묶었습니다. 2021년은 선별 수록분입니다. 원문을 짧은 문답으로 바꿔 2회 이상 나온 {repeated.length}문항을 실었습니다.</p>
      <h3>필기 · 2026년 회차의 새 주제</h3>
      <p>2026년 4회는 지문과 보기가 새로 쓰여 이전 회차와 같은 문항이 거의 없습니다. 그래서 2026년 1~4회에 한 번만 나온 문항의 주제를 사실 문답 {recentCards.length}문항으로 다시 써서 반복 출제 문항 뒤에 붙였습니다. 틀린 보기는 맞는 사실로 바꿔 넣었습니다.</p>
      <h3>실기 · 복원 자료의 유형별 회차 수</h3>
      <p>제93~111회 응시자 복원 자료로 만든 학습용 예시 {labs.length}개입니다. 같은 회차에 같은 유형이 여러 번 나와도 한 번만 셉니다. 유형별 횟수는 개별 문항의 출제 횟수나 공식 통계와 다릅니다.</p>
      <p>전체는 필기 다음 실기 순으로 반복합니다. 두 영역은 집계 기준이 달라 각각 빈도가 높은 순서로 정렬했습니다.</p>
    </div>
  </dialog>;
}

function Typing({ card, advance, initialFocus }) {
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');
  const [composing, setComposing] = useState(false);
  const input = useRef(null);
  const state = checkInput(value, card.answer);
  const match = !composing && state === 'match';
  const retry = !composing && state === 'retry';
  const next = useRef(advance);
  next.current = advance;
  useEffect(() => {
    if (initialFocus || window.matchMedia('(pointer:fine)').matches) input.current.focus({ preventScroll: true });
  }, [initialFocus]);
  useEffect(() => {
    if (!match) return;
    const timer = setTimeout(() => next.current(), 750);
    return () => clearTimeout(timer);
  }, [match]);
  return <form className="cr-typing" onSubmit={e => {
    e.preventDefault();
    if (composing) return;
    if (match) { advance(); return; }
    setMessage(value.trim() ? '끝까지 입력해 주세요.' : '위에 보이는 정답을 입력해 주세요.');
    input.current.focus();
  }}>
    <div className={'cr-field ' + (match ? 'correct' : retry ? 'incorrect' : '')}>
      <Icon name={match ? 'check':'keys'} size={23}/>
      <input ref={input} aria-label="정답 따라 치기" value={value} placeholder="위의 정답을 그대로 입력하세요"
        autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} enterKeyHint="next"
        onCompositionStart={() => setComposing(true)} onCompositionEnd={() => setComposing(false)}
        onChange={e => { setValue(e.target.value); setMessage(''); }}
        onKeyDown={e => { if (e.key === 'Enter' && (e.nativeEvent.isComposing || e.keyCode === 229)) e.stopPropagation(); }}/>
      <button className="cr-primary" type="submit">확인 <Icon name="enter" size={17}/></button>
    </div>
    <div role="status" className={'cr-feedback ' + (match ? 'ok' : retry || message ? 'warn' : '')}>
      {match ? '맞았습니다. 다음 문제로 넘어갑니다.' : composing && state === 'match' ? 'Enter를 눌러 한글 입력을 마치세요.' : retry ? '입력한 글자와 정답이 달라요. 대소문자와 띄어쓰기를 확인하세요.' :
        message || '정답과 일치하면 자동으로 다음 문제로 넘어갑니다.'}
    </div>
  </form>;
}

function useScreenLock(active) {
  useEffect(() => {
    if (!active || !navigator.wakeLock) return;
    let lock, ended = false;
    const request = async () => {
      if (document.hidden || (lock && !lock.released)) return;
      try {
        const handle = await navigator.wakeLock.request('screen');
        if (ended) await handle.release(); else lock = handle;
      } catch { /* 지원하지 않는 환경에서는 일반 재생을 유지한다. */ }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => { ended = true; lock?.release().catch(() => {}); document.removeEventListener('visibilitychange', request); };
  }, [active]);
}

const Queue = memo(function Queue({ track, filter, rows, index, saved, change, go, delayed }) {
  const list = useRef(null);
  useEffect(() => {
    const box = list.current;
    const row = box?.querySelector('[aria-current]');
    if (!row) return;
    const top = row.offsetTop;
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight)
      box.scrollTop = Math.max(0, top - row.offsetHeight);
  }, [index, rows]);
  return <aside className="cr-queue" aria-label="학습 순서">
    <header><h2><Icon name="list" size={21}/>학습 목록</h2><span>총 {rows.length}문항</span></header>
    <div className="cr-tracks" role="group" aria-label="학습 범위">
      {[...Object.keys(sections),'저장'].map(name =>
        <button key={name} aria-pressed={name === track} onClick={() => change(name,'')}>
          {name === '저장' && <Icon name="save" size={15}/>}{name}{name === '저장' && saved.size > 0 && ' ' + saved.size}
        </button>)}
    </div>
    <div className="cr-filter"><div><Icon name="chart" size={16}/>빈도 높은 순</div>
      <label><select aria-label="과목 또는 빈도 선택" value={filter} onChange={e => change(track,e.target.value)}>
        <option value="">전체 범위</option>
        {track === '필기' && <optgroup label="반복 출제"><option>4회 이상</option><option>3회 이상</option></optgroup>}
        {track === '필기' && <optgroup label="새 주제"><option>2026년 4회</option><option>2026년 1~3회</option></optgroup>}
        {Object.entries(subjectOptions).filter(([area]) => !sections[track] || track === '전체' || track === area)
          .map(([area, items]) => <optgroup label={area} key={area}>{items.map(item => <option key={item}>{item}</option>)}</optgroup>)}
      </select><Icon name="down" size={15}/></label>
    </div>
    <div ref={list} className="cr-items">
      {rows.map((item,i) => <button key={item.id} aria-current={i === index ? 'step' : undefined} onClick={() => go(i)}>
        <span className="cr-num">{number(i+1)}</span>
        <span className="cr-row"><b>{delayed ? item.question : item.answer}</b>
          <small>{item.track} · {item.subject}{saved.has(item.id) && <Icon name="save" solid size={13}/>}</small></span>
        <span className="cr-freq">{item.times}회</span>
      </button>)}
    </div>
  </aside>;
});

const pinColor = { 주:'#f38b38', 초:'#5cc77c', 파:'#5eacff', 갈:'#af795d' };
function Wiring({ answer }) {
  return <div className="cr-pins" aria-label="T568B 핀별 색상">{answer.split(' ').map((name, i) =>
    <span key={name} style={{'--wire': pinColor[name.at(-1)]}}>
      <i aria-hidden="true"/>{i+1} {name}
    </span>)}</div>;
}

function Board({ card, saved, mark, explain, reveal, practice }) {
  const width = Array.from(card.answer).reduce((n,c) => n + (c.charCodeAt(0) > 255 ? 1 : .62), 0);
  return <div className="cr-board" style={{'--answer-units': Math.max(width, 1)}}>
    <Circuit/><Circuit/>
    <div className="cr-meta">
      <button className="cr-count" onClick={explain} title="출제 빈도와 근거 보기">
        <Icon name="chart" size={16}/>{card.refs ? card.times + '회 출제' : card.topic === '기타 주제' ? '유형 1~2회' : '유형 ' + card.times + '회'}<Icon name="info" size={14}/>
      </button>
      <span>{card.track} <i/> {card.subject}</span>
      <button className="cr-mark" aria-label={saved ? '저장 해제' : '문항 저장'} title={saved ? '저장 해제' : '문항 저장'} aria-pressed={saved} onClick={mark}><Icon name="save" solid={saved} size={23}/></button>
    </div>
    <div className="cr-prompt" aria-live={practice ? 'polite':'off'}>
      <h2>{card.question}</h2>
      {reveal ? <>
        <div className="cr-answer" lang={/[가-힣]/.test(card.answer) ? 'ko' : 'en'}>{card.answer}</div>
        {card.subject === '케이블' && card.answer.includes('흰주') && <Wiring answer={card.answer}/>}
        <p><Icon name="bulb" size={20}/><span>{card.note}</span></p>
      </> : <div className="cr-wait">정답을 떠올려 보세요</div>}
    </div>
  </div>;
}

export default function Cram({ standalone=false, initialTrack, initialMode }) {
  const [track, setTrack] = useState(initialTrack === 'practical' ? '실기' : initialTrack === 'written' ? '필기' : '전체');
  const [filter, setFilter] = useState('');
  const [marks, setMarks] = useState(readMarks);
  const [localOnly, setLocalOnly] = useState(marks === null);
  const saved = useMemo(() => marks ?? new Set(), [marks]);
  const savedRows = track === '저장' ? saved : null;
  const rows = useMemo(() => selectedCards(track,filter,savedRows),[track,filter,savedRows]);
  const [pos, setPos] = useState(0);
  const index = Math.min(pos, Math.max(0, rows.length-1));
  const card = rows[index];
  const [cycle, setCycle] = useState(0);
  const [playback, setPlayback] = useState(['play','voice'].includes(initialMode) ? initialMode : 'type');
  const typing = playback === 'type';
  const voice = playback === 'voice';
  const [focusNext, setFocusNext] = useState(false);
  // 링크로 들어온 경우 음성은 사용자가 시작 버튼을 눌러야 재생한다.
  const [paused, setPaused] = useState(initialMode === 'voice');
  const [rate, setRate] = useState(1);
  const [includeNote, setIncludeNote] = useState(true);
  const [think, setThink] = useState(false);
  const [continuous, setContinuous] = useState(!standalone || navigator.onLine);
  const recorded = voice && continuous;
  const program = useMemo(() => recorded ? programFor(rows,think,includeNote) : null,[rows,recorded,think,includeNote]);
  const [phase, setPhase] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const position = useRef({});
  const [speed, setSpeed] = useState(10);
  const [elapsed, setElapsed] = useState(0);
  const [delay, setDelay] = useState(false);
  const [info, setInfo] = useState(false);
  const [full, setFull] = useState(false);
  const page = useRef(null);
  const run = !!card && !typing && !paused && !info;
  useScreenLock(run && !recorded);
  const select = useCallback((i, focus=false) => {
    setPos(wrap(i,rows.length)); setFocusNext(focus);
    setElapsed(0); setCycle(n => n+1);
  },[rows.length]);
  const go = useCallback(i => {
    select(i);
    if (window.innerWidth < 900) page.current.scrollIntoView();
  },[select]);
  const scope = useCallback((name, value) => {
    setTrack(name); setFilter(value); select(0);
  },[select]);
  function mode(type) {
    if (type === playback) {
      if (typing) page.current.querySelector('.cr-field input')?.focus();
      else setPaused(false);
      return;
    }
    setPlayback(type); setFocusNext(type === 'type'); setPaused(false); setElapsed(0);
    setVoiceError(''); setPhase(''); position.current = {};
  }
  function mark() {
    const updated = new Set(saved);
    if (saved.has(card.id)) updated.delete(card.id); else updated.add(card.id);
    setMarks(updated);
    if (track === '저장') { setPos(Math.max(0, Math.min(index, rows.length-2))); setElapsed(0); }
    if (!localOnly) {
      try {
        const before = readMarks();
        if (!before) throw Error();
        if (updated.has(card.id)) before.add(card.id); else before.delete(card.id);
        localStorage.setItem(savedKey, JSON.stringify([...before]));
        setMarks(before);
      } catch { setLocalOnly(true); }
    }
  }
  async function toggleScreen() {
    if (full) {
      setFull(false);
      if (document.fullscreenElement === page.current) await document.exitFullscreen().catch(() => {});
    } else {
      setFull(true);
      try { await page.current.requestFullscreen(); } catch { /* 모바일에서는 화면 안에서 확대한다. */ }
    }
  }
  useEffect(() => {
    const change = () => setFull(document.fullscreenElement === page.current);
    document.addEventListener('fullscreenchange',change);
    return () => document.removeEventListener('fullscreenchange', change);
  }, []);
  useEffect(() => {
    window.speechSynthesis?.getVoices();
    const stop = () => { if (voice && !recorded) setPaused(true); };
    window.addEventListener('pagehide', stop);
    return () => window.removeEventListener('pagehide', stop);
  }, [voice,recorded]);
  // 탭, 문항, 학습 범위가 바뀔 때 이전 음성을 먼저 정리한다.
  useLayoutEffect(() => {
    if (!voice || recorded) return;
    if (position.current.cycle !== cycle || position.current.id !== card?.id) {
      position.current = { id:card?.id, cycle };
      setPhase(''); setVoiceError('');
    }
    if (!run) return;
    setVoiceError('');
    return narrate({
      card, rate, includeNote, think, from:position.current.phase,
      onPhase(value) { position.current.phase = value; setPhase(value); },
      onDone() { select(index+1); },
      onError(message) { setPaused(true); setVoiceError(message); },
    });
  }, [voice, recorded, run, card, cycle, rate, includeNote, think, index, select]);
  useEffect(() => {
    if (!run || voice) return;
    const tick = setInterval(() => setElapsed(t => t+1),1000);
    return () => clearInterval(tick);
  },[run, voice, cycle, speed]);
  useEffect(() => {
    if (run && !voice && elapsed >= speed) select(index+1);
  },[elapsed,run,voice,speed,index,select]);
  useEffect(() => {
    function keys(e) {
      if (info || !card || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape' && full && !document.fullscreenElement) setFull(false);
      if (e.target.matches('select,input,textarea')) return;
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault(); select(index + (e.key === 'ArrowRight' ? 1 : -1));
      }
      if (e.code === 'Space' && !typing && !e.target.matches('button,a')) {
        e.preventDefault(); setPaused(p => !p);
      }
    }
    window.addEventListener('keydown',keys);
    return () => window.removeEventListener('keydown',keys);
  });
  const center = standalone ? 'https://sumilee-phd.github.io/NA2-study/#/learn' : '#/learn';
  const delayed = voice ? think : !typing && delay;
  const reveal = !delayed || (voice ? ['answer','note','done'].includes(phase) : elapsed >= 3);
  const voiceButton = !paused ? '일시정지' : voiceError ? '다시 시도' : phase ? '계속 듣기' : '음성 시작';
  return <div className={'cr-page' + (full ? ' cr-full':'')} ref={page}>
    <header className="cr-header"><div>
      <a className="cr-logo" href={center}><span>N<sub>2</sub></span>NA2 Study</a>
      <span className="cr-sublogo">네트워크관리사 2급</span>
      <button onClick={() => setInfo(true)}><Icon name="info" size={17}/>집계 기준</button>
      <a className="cr-home" href={center}><Icon name="exit" size={17}/>학습센터</a>
    </div></header>
    <div className="cr-wrap">
      <div className="cr-title"><h1><span>하루완성</span> 필실기 뽀개기</h1>
        <div className="cr-actions">
          <div className="cr-modes" role="group" aria-label="학습 방법">
            <button aria-pressed={typing} onClick={() => mode('type')}><Icon name="keys" size={20}/>따라 치기</button>
            <button aria-pressed={playback === 'play'} onClick={() => mode('play')}><Icon name="play" size={15}/>자동 재생</button>
            <button aria-pressed={voice} onClick={() => mode('voice')}><Icon name="voice" size={19}/>음성 재생</button>
          </div>
          <button className="cr-full-btn" aria-pressed={full} onClick={toggleScreen} title={full ? '전체화면 종료' : '전체화면'} aria-label={full ? '전체화면 종료':'전체화면'}><Icon name={full ? 'shrink' : 'full'} size={22}/></button>
        </div>
      </div>
      <div className="cr-layout">
        {card ? <section className="cr-stage" aria-label="문답 연습">
          <Board card={card} explain={() => setInfo(true)} mark={mark} saved={saved.has(card.id)} reveal={reveal} practice={typing}/>
          <div className="cr-tools">
            {typing ? <Typing key={card.id + cycle} card={card} advance={() => select(index+1,true)} initialFocus={focusNext}/>
              : voice ? <div className="cr-speech">
                <div className="cr-voice-controls">
                  <button className="cr-primary" onClick={() => setPaused(p => !p)}><Icon name={paused?'play':'pause'} size={16}/>{voiceButton}</button>
                  <button className="cr-replay" title="이 문제 다시 듣기" aria-label="이 문제 다시 듣기" onClick={() => { select(index); setPaused(false); }}><Icon name="replay" size={20}/></button>
                  <label className="cr-rate">속도<select aria-label="음성 속도" value={rate} onChange={e => setRate(+e.target.value)}>
                    {[0.8,1,1.2,1.5].map(r => <option value={r} key={r}>{r}배</option>)}
                  </select></label>
                  <div className="cr-voice-options">
                    <label><input type="checkbox" checked={continuous} onChange={e=>{
                      setContinuous(e.target.checked); setPhase(''); setVoiceError(''); position.current={};
                    }}/>화면 꺼도 듣기</label>
                    <label><input type="checkbox" checked={think} onChange={e => setThink(e.target.checked)}/>3초 생각하기</label>
                    <label><input type="checkbox" checked={includeNote} onChange={e => setIncludeNote(e.target.checked)}/>해설 듣기</label>
                  </div>
                </div>
                {recorded ? <RecordedAudio program={program} index={index} cycle={cycle} rate={rate} run={run}
                  setPaused={setPaused} setPos={setPos} setPhase={setPhase} phase={phase} error={voiceError}
                  setError={setVoiceError} select={select} standalone={standalone}/>
                : <div role="status" className={'cr-voice-status'+(voiceError ? ' warn' : '')}><Icon name="voice" size={17}/>
                  {voiceError || (paused ? (phase ? '일시정지 · 현재 문장부터 다시 듣습니다.' : '음성 시작을 누르면 문제와 정답을 이어서 읽습니다.') :
                    phase === 'wait' && !think ? '정답 준비 중' : phaseLabels[phase])}
                </div>}
              </div>
              : <div className="cr-player">
                <button className="cr-primary" aria-label={paused ? '계속 재생':'일시정지'} onClick={() => setPaused(p => !p)}><Icon name={paused?'play':'pause'} size={16}/>{paused?'계속 재생':'일시정지'}</button>
                <label className="cr-speed"><Icon name="time" size={18}/><select aria-label="문제당 재생 시간" value={speed} onChange={e => { setSpeed(+e.target.value); setElapsed(0); }}>
                  {[5,8,10,15,20,30,60].map(s => <option value={s} key={s}>{s}초</option>)}
                </select></label>
                <label className="cr-delay"><input type="checkbox" checked={delay} onChange={e => { setDelay(e.target.checked); setElapsed(0); }}/>3초 뒤 정답 표시</label>
                <span className="cr-counter"><Icon name="repeat" size={18}/>{paused ? '일시정지' : Math.max(speed-elapsed,0)+'초 후 다음'}</span>
                <progress aria-label="재생 시간" max={speed} value={elapsed}/>
              </div>}
            <div className="cr-steps">
              <button aria-label="이전 문제" onClick={() => select(index-1)}><Icon name="back" size={17}/>이전</button>
              <span><b>{number(index+1)}</b> / {rows.length}</span>
              <input type="range" min="1" max={rows.length} value={index+1} aria-label="문제 위치" onChange={e => select(+e.target.value-1)} style={{'--pos': (rows.length < 2 ? 100 : index/(rows.length-1)*100)+'%'}}/>
              <button aria-label="다음 문제" onClick={() => select(index+1)}>다음<Icon name="next" size={17}/></button>
            </div>
          </div>
        </section> : <section className="cr-empty"><Icon name="save" size={34}/><h2>표시할 문항이 없습니다</h2><p>문항 오른쪽 위의 책갈피를 누르면 여기에 모입니다.</p><button className="cr-primary" onClick={() => scope('전체','')}>전체 문항 보기</button></section>}
        {!full && <Queue track={track} filter={filter} rows={rows} index={index} saved={saved} change={scope} delayed={delayed} go={go}/>}
      </div>
      {localOnly && saved.size > 0 && <p className="cr-notice" role="status">저장소를 사용할 수 없어 책갈피는 현재 창에서만 유지됩니다.</p>}
    </div>
    {info && <Sources card={card} close={() => setInfo(false)}/>}
  </div>;
}
