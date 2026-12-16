import { useLayoutEffect, useRef, useState } from 'react';
import { atTime, clockText, joinParts } from './program.mjs';
import { phaseLabels } from './narration.mjs';
import { Icon } from './Icons.jsx';

function installSession(el, skip) {
  const session = navigator.mediaSession;
  const installed = [];
  let previous;
  function jump(time) {
    if (Number.isFinite(el.duration)) el.currentTime = Math.min(el.duration, Math.max(0,time));
  }
  try {
    if (navigator.audioSession) {
      previous = navigator.audioSession.type;
      navigator.audioSession.type = 'playback';
    }
  } catch { /* 오디오 세션 설정은 선택 기능 */ }
  const handlers = {
    play: () => el.play().catch(()=>{}), pause: () => el.pause(),
    previoustrack: () => skip(-1), nexttrack: () => skip(1),
    seekto: e => jump(e.seekTime),
    seekbackward: e => jump(el.currentTime - (e.seekOffset || 10)),
    seekforward: e => jump(el.currentTime + (e.seekOffset || 10)),
  };
  if (session) for (const [key,handler] of Object.entries(handlers)) {
    try { session.setActionHandler(key,handler); installed.push(key); } catch { /* 기기별 지원 범위 */ }
  }
  return () => {
    if (session) {
      for (const key of installed) session.setActionHandler(key,null);
      session.metadata = null;
    }
    if (previous) try { navigator.audioSession.type = previous; } catch { /* no-op */ }
  };
}

// React는 오디오의 현재 위치를 화면에 반영한다. 문항 전환은 오디오를 중단하지 않는다.
export default function RecordedAudio({ program, index, cycle, rate, run, setPaused, setPos, setPhase,
  phase, error, setError, select, standalone }) {
  const audio = useRef(null);
  const position = useRef(0);
  const [seconds, setSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [source, setSource] = useState(null);
  const root = standalone ? 'https://sumilee-phd.github.io/NA2-study/' : import.meta.env.BASE_URL;
  const url = root + 'audio/' + program.source.file + '?v=' + program.source.hash.slice(0,10);
  const src = program.parts ? source?.program === program && source.url : url;
  const load = run && !src;
  const failed = () => {
    setLoading(false); setPaused(true);
    setError('연결을 확인하거나 화면 꺼도 듣기를 해제해 기기 음성으로 들어 보세요.');
  };

  useLayoutEffect(() => {
    const el = audio.current;
    const reset = installSession(el, offset => select(atTime(program.times,el.currentTime).index+offset));
    setError(''); setPhase('');
    return () => {
      reset(); el.pause(); el.removeAttribute('src'); el.load();
    };
  }, [program,select]);

  useLayoutEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    setLoading(true); setError('');
    fetch(url,{signal:controller.signal}).then(response=>{
      if (!response.ok) throw Error('audio');
      return response.blob();
    }).then(blob=>{
      if (controller.signal.aborted) return;
      const joined = joinParts(program,blob);
      setSource({program, url:URL.createObjectURL(joined)});
    }).catch(()=>{ if (!controller.signal.aborted) failed(); });
    return () => { controller.abort(); setLoading(false); };
  }, [load,program,url]);

  useLayoutEffect(() => {
    if (source && source.program !== program) setSource(null);
  }, [program,source]);
  useLayoutEffect(() => () => { if (source) URL.revokeObjectURL(source.url); }, [source]);

  useLayoutEffect(() => {
    if (src) audio.current.src = src;
  }, [program,src]);
  useLayoutEffect(() => {
    const el = audio.current;
    position.current = program.times[index][0];
    setSeconds(Math.floor(position.current));
    setPhase('');
    if (el.readyState > 0) {
      el.currentTime = position.current;
      position.current = null;
    }
    // 사용자가 문항을 옮길 때만 탐색한다. timeupdate로 바뀐 index는 재탐색하지 않는다.
  }, [program,cycle]);
  useLayoutEffect(() => {
    const el = audio.current;
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
  }, [src,rate]);
  useLayoutEffect(() => {
    if (!src) return;
    const el = audio.current;
    if (!run) { el.pause(); setLoading(false); return; }
    setError('');
    let current = true;
    if (el.error) el.load();
    if (el.paused) {
      setLoading(true);
      el.play().catch(err => {
        if (!current) return;
        if (err.name !== 'NotAllowedError') { failed(); return; }
        setLoading(false); setPaused(true);
        setError('오디오 준비가 끝났습니다. 다시 시도를 눌러 주세요.');
      });
    }
    return () => { current = false; };
  }, [run,program,src]);

  useLayoutEffect(() => {
    if (!navigator.mediaSession || !window.MediaMetadata) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: program.area + ' · ' + (index+1) + ' / ' + program.times.length + '문항',
      artist:'네트워크관리사 2급', album:'하루완성 필실기 뽀개기',
    });
  }, [index,program]);

  function sync() {
    const el = audio.current;
    if (!el || el.seeking || el.readyState < 1 || position.current !== null) return;
    const point = atTime(program.times,el.currentTime);
    setSeconds(Math.floor(el.currentTime));
    setPos(point.index); setPhase(point.phase);
  }
  useLayoutEffect(() => {
    const restore = () => { if (!document.hidden) sync(); };
    document.addEventListener('visibilitychange',restore);
    return () => document.removeEventListener('visibilitychange',restore);
  },[program]);
  return <div className="cr-audio-row">
    <audio ref={audio} preload="none" loop onLoadedMetadata={e=>{
      const el = e.currentTarget;
      if (position.current !== null && position.current > 0) el.currentTime = position.current;
      position.current = null; el.playbackRate = rate;
    }} onTimeUpdate={sync} onSeeked={sync} onWaiting={()=>setLoading(true)}
      onPlaying={()=>{setLoading(false);setError('');setPaused(false);}}
      onPause={e=>{if (run && e.currentTarget.paused && e.currentTarget.readyState > 0) setPaused(true);}}
      onError={e=>{if (e.currentTarget.hasAttribute('src') && e.currentTarget.error) failed();}}/>
    <div className={'cr-voice-status'+(error?' warn':'')} role="status"><Icon name="voice" size={17}/>
      {error || (loading ? '오디오 준비 중…' : !run ? '화면을 꺼도 이어 듣는 연속 오디오' : phaseLabels[phase] || '연속 재생 중')}
    </div>
    <span className="cr-clock">{clockText(seconds)} / {clockText(program.duration)}</span>
    {src && <a className="cr-download" href={src} download={program.parts?'na2-selection.mp3':program.source.file}
      aria-label="현재 목록 MP3 다운로드" title="현재 목록 MP3 다운로드">MP3 <Icon name="download" size={16}/></a>}
  </div>;
}
