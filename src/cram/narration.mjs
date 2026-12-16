import { pronounce } from './pronounce.mjs';

export const phaseLabels = {
  question: '문제 읽는 중', wait: '생각할 시간', answer: '정답 읽는 중',
  note: '해설 읽는 중', done: '다음 문제 준비 중',
};

function message(code) {
  switch (code) {
    case 'unsupported': return '이 브라우저에서 음성을 사용할 수 없습니다. Chrome이나 Safari에서 다시 열어 주세요.';
    case 'voice-unavailable':
    case 'language-unavailable': return '기기에서 한국어 음성을 찾지 못했습니다. 음성 설정에서 한국어를 설치하고 다시 시도해 주세요.';
    case 'not-allowed': return '브라우저가 음성 재생을 차단했습니다. 음성 시작을 직접 눌러 주세요.';
    case 'network': return '음성 서비스에 연결하지 못했습니다. 연결 상태를 확인하고 다시 시도해 주세요.';
    default: return '음성을 재생할 수 없습니다. 기기의 한국어 음성 설정을 확인하고 다시 시도해 주세요.';
  }
}

// 한 번에 한 문장만 보낸다. 취소 뒤 뒤늦게 도착하는 end/error 이벤트는 무시한다.
export function narrate({ card, rate, think, includeNote, from, onPhase, onDone, onError }, env = window) {
  const synth = env.speechSynthesis;
  let active = true, utterance, timer;
  function stop() {
    if (!active) return;
    active = false;
    clearTimeout(timer);
    if (utterance) {
      utterance.onstart = utterance.onend = utterance.onerror = null;
      synth.cancel();
    }
  }
  function fail(code) {
    if (!active) return;
    stop();
    onError(message(code));
  }
  function after(ms, action) {
    clearTimeout(timer);
    timer = setTimeout(() => { if (active) action(); }, ms);
  }
  function complete() {
    onPhase('done');
    after(950, onDone);
  }
  function ended(phase) {
    if (phase === 'question') {
      onPhase('wait');
      after(think ? 3000 : 600, () => speak('answer'));
    } else if (phase === 'answer' && includeNote) {
      after(450, () => speak('note'));
    } else complete();
  }
  function speak(phase) {
    if (!active) return;
    onPhase(phase);
    try {
      const voices = synth.getVoices();
      const korean = voices.filter(v => /^ko(?:[-_]|$)/i.test(v.lang));
      const voice = korean.find(v => v.localService) || korean[0];
      // 일부 모바일 기기는 첫 호출 전까지 음성 목록을 제공하지 않는다.
      if (!voice && voices.length) return fail('voice-unavailable');
      const content = pronounce(card[phase]);
      const text = phase === 'answer' ? '정답은, ' + content + '.' : content;
      const line = new env.SpeechSynthesisUtterance(text);
      if (voice) line.voice = voice;
      line.lang = 'ko-KR';
      line.rate = rate;
      utterance = line;
      line.onstart = () => {
        if (active && line === utterance) after(60000, () => fail('timeout'));
      };
      line.onerror = event => {
        if (!active || line !== utterance) return;
        utterance = null;
        fail(event.error);
      };
      line.onend = () => {
        if (!active || line !== utterance) return;
        utterance = null;
        clearTimeout(timer);
        ended(phase);
      };
      after(12000, () => fail('timeout'));
      synth.speak(line);
    } catch { fail('synthesis-failed'); }
  }

  if (!synth || !env.SpeechSynthesisUtterance) fail('unsupported');
  else if (from === 'done' || (from === 'note' && !includeNote)) complete();
  else if (from === 'wait') ended('question');
  else speak(from || 'question');
  return stop;
}
