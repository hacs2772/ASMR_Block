/**
 * 초대 링크(/i/{code})로 온 사람: 로그인하기 전까지 코드를 이 브라우저에 맡겨 두었다가
 * 로그인(가입·베타 손님 포함)하면 InviteRedeemer가 한 번 넣어 줌. 7일 지나면 버림
 */
const KEY = 'asmr.invite';
const KEEP_MS = 7 * 24 * 60 * 60 * 1000;

export function savePendingInvite(code) {
  try { localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() })); } catch { /* 저장 못 해도 괜찮음 */ }
}

export function pendingInvite(now = Date.now()) {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!saved?.code || !(now - saved.at < KEEP_MS)) return null;
    return saved.code;
  } catch {
    return null;
  }
}

export function clearPendingInvite() {
  try { localStorage.removeItem(KEY); } catch { /* 괜찮음 */ }
}
