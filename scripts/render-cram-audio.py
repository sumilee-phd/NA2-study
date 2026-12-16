"""Windows Korean desktop voice + pywin32, numpy, Node and ffmpeg.
Run from NA2-study. Cache WAV under verification, publish only the three MP3s and index.
"""
from pathlib import Path
import hashlib
import json
import subprocess
import wave

import numpy as np
import win32com.client

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / "verification/cram-lock"
CACHE = WORK / "wav"
OUT = ROOT / "public/audio"
CACHE.mkdir(parents=True, exist_ok=True)
OUT.mkdir(parents=True, exist_ok=True)
JS = """
import { cards } from './src/cram/deck.mjs';
import { pronounce } from './src/cram/pronounce.mjs';
console.log(JSON.stringify(cards.map(c=>[c.track,pronounce(c.question),
  '정답은, '+pronounce(c.answer)+'.',pronounce(c.note)])));
"""
cards = json.loads(subprocess.check_output(["node", "--input-type=module", "-e", JS], cwd=ROOT))
written = sum(row[0] == "필기" for row in cards)
assert written and all(row[0] == "실기" for row in cards[written:])
voice = win32com.client.Dispatch("SAPI.SpVoice")
voice.Voice = next(v for v in voice.GetVoices() if "Heami" in v.GetDescription())
voice.Rate = 0
voice.Volume = 100
HZ = 22050
print(voice.Voice.GetDescription(), len(cards), flush=True)


def samples(text):
    name = hashlib.sha256(("Heami-v1:" + text).encode()).hexdigest()[:32]
    path = CACHE / (name + ".wav")
    if not path.exists():
        tmp = CACHE / (name + ".part.wav")
        stream = win32com.client.Dispatch("SAPI.SpFileStream")
        stream.Format.Type = 22  # SAFT22kHz16BitMono
        stream.Open(str(tmp), 3, False)
        voice.AudioOutputStream = stream
        try:
            voice.Speak(text, 16)  # SVSFIsNotXML
        finally:
            stream.Close()
        tmp.replace(path)
    with wave.open(str(path), "rb") as f:
        assert (f.getnchannels(),f.getsampwidth(),f.getframerate()) == (1,2,HZ)
        pcm = np.frombuffer(f.readframes(f.getnframes()), dtype="<i2")
    sound = np.flatnonzero(np.abs(pcm.astype(np.int32)) > 110)
    if not sound.size or sound[-1] - sound[0] < HZ * .12:
        raise ValueError("No voice for " + text)
    return pcm[max(0, sound[0] - HZ//14):sound[-1] + HZ//9].tobytes()


def write_track(name, title, rows):
    raw = WORK / (name + ".pcm")
    starts = []
    with raw.open("wb") as out:
        for idx, (_, q, a, n) in enumerate(rows):
            marks = []
            for line, gap in [(q,.7),(a,.48),(n,1.05)]:
                marks.append(round(out.tell()/2/HZ,3))
                out.write(b'\0\0' * int(.12*HZ))
                out.write(samples(line))
                out.write(b'\0\0' * int(gap*HZ))
            starts.append(marks)
            if not idx or (idx+1) % 25 == 0:
                print(name, idx+1, marks, flush=True)
    return raw, starts


def encode(name, title, parts, starts):
    # Encode each complete program as a single seekable file. No JS is needed between questions.
    mp3 = WORK / (name + ".mp3")
    # MPEG-2 Layer III, 24 kHz mono. Each independent frame is 24 ms / 144 bytes.
    # No ID3 or Xing header, so selected questions can be joined at silent boundaries.
    args = ["ffmpeg","-v","error","-y","-f","s16le","-ar",str(HZ),"-ac","1","-i","pipe:0",
            "-c:a","libmp3lame","-ar","24000","-b:a","48k","-reservoir","0",
            "-write_xing","0","-id3v2_version","0",str(mp3)]
    with subprocess.Popen(args, stdin=subprocess.PIPE) as proc:
        for part in parts:
            with part.open("rb") as src:
                while block := src.read(1048576):
                    proc.stdin.write(block)
        proc.stdin.close()
        if proc.wait():
            raise RuntimeError("MP3 encoding failed")
    dur = sum(p.stat().st_size for p in parts)/2/HZ
    duration = float(subprocess.check_output(["ffprobe","-v","error","-show_entries",
                                              "format=duration","-of","csv=p=0",str(mp3)]))
    assert abs(duration-dur) < .25
    frames = np.fromfile(mp3, dtype=np.uint8).reshape(-1,144)
    assert np.all(frames[:,0] == 255) and np.all(frames[:,1] == 243) and np.all(frames[:,4] == 0)
    filename = "na2-" + name + ".mp3"
    (OUT / filename).write_bytes(mp3.read_bytes())
    print(name, len(starts), round(duration,2), mp3.stat().st_size, flush=True)
    return {"file":filename,"duration":round(duration,3),"count":len(starts),
            "hash":hashlib.sha256(mp3.read_bytes()).hexdigest()}


lab, labs = write_track("practical","실기",cards[written:])
p = encode("practical","실기",[lab],labs)
theory, qs = write_track("written","필기",cards[:written])
w = encode("written","필기",[theory],qs)
a = encode("all","필기와 실기",[theory,lab],qs+labs)
manifest = {"programs":{"전체":a,"필기":w,"실기":p},"written":qs,"practical":labs,
            "source":hashlib.sha256(json.dumps(cards, ensure_ascii=False, separators=(',',':')).encode()).hexdigest()}
(ROOT / "src/cram/recordings.json").write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':'))+"\n",encoding="utf-8")
