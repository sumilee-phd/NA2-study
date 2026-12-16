import data from './recordings.json' with { type: 'json' };
import { written, labs } from './deck.mjs';

const frame = 0.024;
const bytes = 144;
const idx = new Map([...written, ...labs].map((card, i) => [card.id,i]));
const split = data.programs['전체'].duration - data.programs['실기'].duration;
const allTimes = [...data.written, ...data.practical.map(times => times.map(t => t + split))];
const frameAt = t => Math.round(t / frame);

// 기본 목록은 원격 MP3를 그대로 재생한다. 맞춤 목록은 무음 구간에서만 프레임을 잇는다.
// 재생 중에는 화면 갱신이나 자바스크립트 타이머가 멈추더라도 다음 문제가 파일에 이어진다.
export function programFor(rows, think, includeNote) {
  if (!rows.length) return null;
  const area = rows.every(row=>row.track === rows[0].track) ? rows[0].track : '전체';
  const file = data.programs[area];
  const base = area === '실기' ? written.length : 0;
  const times = area === '전체' ? allTimes : area === '필기' ? data.written : data.practical;
  if (!think && includeNote && rows.length === file.count) return {area,source:file,times,duration:file.duration};
  const parts = [], cues = [];
  let frames = 0;
  function add(start,end) {
    parts.push([start * bytes, end * bytes]);
    frames += end - start;
  }
  // 마지막 문장 뒤에 있는 무음 약 0.58초를 네 번 더해 정답 전 여유를 약 3초로 늘린다.
  const silentEnd = frameAt(file.duration)-6;
  for (const card of rows) {
    const i = idx.get(card.id) - base;
    const [q,a,n] = times[i].map(frameAt);
    const end = frameAt(times[i+1]?.[0] ?? file.duration);
    const cue = [frames * frame];
    add(q,a);
    if (think) for (let k=0;k<4;k++) add(silentEnd-24,silentEnd);
    cue.push(frames * frame);
    add(a,n);
    if (includeNote) {
      cue.push(frames * frame);
      add(n,end);
    } else add(silentEnd-24,silentEnd);
    cues.push(cue);
  }
  return {area,source:file,times:cues,duration:frames * frame,parts};
}

export function joinParts(program,blob) {
  if (blob.size !== frameAt(program.source.duration)*bytes) throw Error('Incomplete audio');
  return new Blob(program.parts.map(([start,end])=>blob.slice(start,end)), {type:'audio/mpeg'});
}

export function atTime(times, time) {
  let lo = 0, hi = times.length;
  while (hi-lo>1) {
    const mid = Math.floor((lo+hi)/2);
    if (times[mid][0] <= time) lo = mid;
    else hi = mid;
  }
  const [,answer,note] = times[lo];
  return {index:lo,phase:time < answer ? 'question' : time >= note ? 'note' : 'answer'};
}

export function clockText(seconds) {
  const s = Math.floor(Math.max(0,seconds));
  const pad = n => String(n).padStart(2,'0');
  return (s >= 3600 ? Math.floor(s/3600)+':' : '')+pad(Math.floor(s/60)%60)+':'+pad(s%60);
}
