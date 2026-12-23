/**
 * 첫 화면 장면의 소리 (파도·모닥불·비·키보드): 짧은 진짜 녹음을 이음새 없이 되풀이하고, 지금 크기를 재서 블록 불빛을 흔듦.
 * 웹 오디오를 쓰는 곳은 여기뿐 (조합 듣기는 화면이 꺼져도 이어져야 해서 <audio>로 틂)
 */
let ac = null;
let out = null;
const files = {};
const voices = {};
const frame = new Float32Array(1024);

function context() {
  if (!ac) {
    // 아이폰: 무음 스위치가 켜져 있어도 들리게 (지원하는 브라우저만)
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 괜찮음 */ }
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createDynamicsCompressor();
    out.connect(ac.destination);
  }
  ac.resume?.().catch(() => {});
  return ac;
}
function ramp(gain, value, seconds) {
  const t = ac.currentTime;
  gain.gain.cancelScheduledValues(t);
  gain.gain.setValueAtTime(gain.gain.value, t);
  gain.gain.linearRampToValueAtTime(value, t + seconds);
}

/** 켜기 (서서히). url = 녹음 파일, loop = 되풀이할 길이(초, mp3 앞뒤 빈 곳을 뺀 값) */
export async function turnOn(key, url, loop) {
  const a = context();
  let v = voices[key];
  if (v) {
    v.want = true;
    ramp(v.gain, 1, 0.5);
    return;
  }
  v = { want: true, gain: a.createGain(), meter: a.createAnalyser(), level: 0, peak: 0.02 };
  voices[key] = v;
  v.gain.gain.value = 0;
  v.meter.fftSize = 1024;
  v.meter.connect(v.gain);
  v.gain.connect(out);
  try {
    files[key] = files[key] || fetch(url)
      .then((r) => { if (!r.ok) throw new Error(`소리 ${r.status}`); return r.arrayBuffer(); }) // i18n-ok
      .then((data) => a.decodeAudioData(data));
    const buffer = await files[key];
    if (!v.want) return;
    const source = a.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    if (buffer.duration - loop > 0.02) { source.loopStart = 0.025; source.loopEnd = 0.025 + loop; }
    source.connect(v.meter);
    source.start(0, source.loopStart);
    v.source = source;
    ramp(v.gain, 1, 0.7);
  } catch (e) {
    delete files[key];
    if (voices[key] === v) delete voices[key];
    throw e;
  }
}

/** 끄기 (서서히) */
export function turnOff(key, seconds = 0.8) {
  const v = voices[key];
  if (!v?.want) return;
  v.want = false;
  ramp(v.gain, 0, seconds);
  setTimeout(() => {
    if (v.want) return;
    try { v.source?.stop(); } catch { /* 이미 멈춤 */ }
    v.gain.disconnect();
    if (voices[key] === v) delete voices[key];
  }, seconds * 1000 + 60);
}

/** 지금 들리는 크기 0~1 (녹음마다 가장 큰 소리에 맞춤) */
export function levelOf(key) {
  const v = voices[key];
  if (!v?.source) return 0;
  v.meter.getFloatTimeDomainData(frame);
  let sum = 0;
  for (let i = 0; i < frame.length; i += 1) sum += frame[i] * frame[i];
  const now = Math.sqrt(sum / frame.length);
  v.peak = Math.max(now, v.peak * 0.9992, 0.004);
  const q = now / v.peak;
  v.level += (q - v.level) * (q > v.level ? 0.45 : 0.1);
  return v.level;
}

/** 블록을 끼울 때 나는 작은 딸깍 */
export function click() {
  let a;
  try { a = context(); } catch { return; }
  const t = a.currentTime;
  const tone = a.createOscillator();
  const g = a.createGain();
  tone.frequency.setValueAtTime(420, t);
  tone.frequency.exponentialRampToValueAtTime(110, t + 0.05);
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  tone.connect(g);
  g.connect(a.destination);
  tone.start(t);
  tone.stop(t + 0.1);
  const buffer = a.createBuffer(1, 1200, a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 5;
  const noise = a.createBufferSource();
  const h = a.createGain();
  h.gain.value = 0.2;
  noise.buffer = buffer;
  noise.connect(h);
  h.connect(a.destination);
  noise.start(t);
}
