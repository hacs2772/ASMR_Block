/**
 * 소리 크기에 맞춰 블록 불빛이 흔들리게: 소리는 <audio>로 그대로 틀고, 앞부분만 따로 받아 크기만 재 둠.
 * (틀고 있는 소리를 웹 오디오로 돌리면 아이폰에서 화면이 꺼질 때 끊겨서 건드리지 않음)
 * 못 재면 숨 쉬듯 아주 느린 흔들림.
 */
const FPS = 25;
const HEAD_BYTES = 700_000;   // 앞 30~60초면 충분 (휴대폰 데이터를 아낌)
const cache = new Map();

/** 소리 조각(한 채널) → 0~1 크기 목록. 가장 큰 소리에 맞춰 조용한 녹음도 잘 보이게 */
export function envelopeOf(samples, sampleRate, fps = FPS) {
  const step = Math.max(1, Math.floor(sampleRate / fps));
  const out = new Float32Array(Math.floor(samples.length / step));
  let max = 0;
  for (let i = 0; i < out.length; i += 1) {
    let sum = 0;
    for (let j = i * step; j < (i + 1) * step; j += 1) sum += samples[j] * samples[j];
    out[i] = Math.sqrt(sum / step);
    if (out[i] > max) max = out[i];
  }
  if (max > 0) for (let i = 0; i < out.length; i += 1) out[i] /= max;
  return out;
}

/** 이 주소의 소리 크기 목록 (한 번만 받음). 못 하면 null */
export function loadEnvelope(url) {
  if (!url) return Promise.resolve(null);
  if (!cache.has(url)) {
    cache.set(url, (async () => {
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      if (!Offline) return null;
      const res = await fetch(url, { headers: { Range: `bytes=0-${HEAD_BYTES - 1}` } });
      if (!res.ok) return null;
      // 구간 받기를 모르는 서버가 큰 파일을 통째로 주면 그만둠
      if (res.status !== 206 && Number(res.headers.get('content-length') || 0) > HEAD_BYTES * 3) { res.body?.cancel?.(); return null; }
      const sound = await new Offline(1, 1, 22050).decodeAudioData(await res.arrayBuffer());
      return envelopeOf(sound.getChannelData(0), sound.sampleRate);
    })().catch(() => null));
  }
  return cache.get(url);
}

/** 느린 숨 (크기를 모를 때): 0~1 */
export const breath = (t) => 0.55 + 0.22 * Math.sin(t * 0.9) + 0.12 * Math.sin(t * 2.3 + 1) + 0.06 * Math.sin(t * 5.1 + 2);

/** t초의 크기 0~1. 재 둔 길이를 넘으면 처음부터 되풀이 */
export function levelAt(envelope, t, fps = FPS) {
  if (!envelope?.length) return breath(t);
  return envelope[Math.floor(Math.max(0, t) * fps) % envelope.length];
}

/** 켜진 블록의 밝기: 바탕 밝기 + 소리 크기만큼 (0~1) */
export const lightAt = (level) => Math.min(1, 0.72 + 0.4 * level);
