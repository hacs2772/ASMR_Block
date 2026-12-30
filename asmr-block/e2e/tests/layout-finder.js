// @ts-check
/**
 * 화면에서 눈에 거슬리는 배치를 찾아 글로 돌려줌 (브라우저 안에서 돎: page.evaluate(findLayoutProblems)). 없으면 빈 목록.
 *   넘침 화면이 옆으로 밀림 · 붙음 나란한 버튼 글자 사이가 3px도 안 됨("30분1시간") · 겹침 글자 위에 글자
 *   끊김 낱말 중간에서 줄이 바뀜("Scratchi / ng") · 잘림 버튼이 상자 끝에 걸리거나 예시 글(placeholder)이 칸보다 김
 * 숨은 글(sr-only·접힌 펼침)과 옆으로 넘기는 줄에서 화면 밖에 있는 것은 빼고 봄. 창이 열려 있으면 그 창 안만 봄.
 */
function findLayoutProblems() {
  const root = document.documentElement;
  const scope = [...document.querySelectorAll('[role=dialog]')].pop() || document.body;
  const found = new Set();
  const quote = (text) => `"${text.trim().replace(/\s+/g, ' ').slice(0, 26)}"`;
  const style = (el) => getComputedStyle(el);
  const parents = (el) => { const list = []; for (let e = el; e && e !== root; e = e.parentElement) list.push(e); return list; };

  const shown = (el) => {
    if (el.closest('details:not([open])') && !el.closest('summary')) return false;
    return parents(el).every((e) => {
      const s = style(e);
      const r = e.getBoundingClientRect();
      const screenReaderOnly = r.width <= 1.5 && r.height <= 1.5 && s.overflow !== 'visible';
      return s.display !== 'none' && s.visibility !== 'hidden' && Number(s.opacity) >= 0.05 && !screenReaderOnly;
    });
  };

  // 보이는 글자 조각: 줄마다 하나, 자르는 칸 안에서 실제로 보이는 만큼만
  const pieces = [];
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = /** @type {Text} */ (walker.currentNode);
    const el = node.parentElement;
    if (!node.data.trim() || !el || ['SCRIPT', 'STYLE', 'OPTION'].includes(el.tagName) || !shown(el)) continue;
    const box = { left: -1e9, right: 1e9, top: -1e9, bottom: 1e9 };
    for (const e of parents(el)) {
      if (e === document.body) break;
      const s = style(e);
      const r = e.getBoundingClientRect();
      if (s.overflowX !== 'visible') { box.left = Math.max(box.left, r.left); box.right = Math.min(box.right, r.right); }
      if (s.overflowY !== 'visible') { box.top = Math.max(box.top, r.top); box.bottom = Math.min(box.bottom, r.bottom); }
      if (s.position === 'fixed') break;
    }
    const range = document.createRange();
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      const p = { node, el, left: Math.max(r.left, box.left), right: Math.min(r.right, box.right), top: Math.max(r.top, box.top), bottom: Math.min(r.bottom, box.bottom) };
      if (p.right - p.left > 2 && p.bottom - p.top > 4) pieces.push(p);
    }
  }

  // 붙음 · 겹침
  const control = (el) => el.closest('button,a,[role=button],[role=link],[role=radio],[role=tab],[role=switch]');
  // 떠 있는 띠(비치는 머리글·아래 탭·작은 플레이어) 뒤로 내용이 지나가는 것은 괜찮음. 앱 미리보기에서는 position이 absolute라 이름으로
  const floating = (el) => parents(el).some((e) => ['fixed', 'sticky'].includes(style(e).position) || ['bottom-bars', 'tab-header'].includes(e.dataset.testid || ''));
  pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => {
    const tall = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    const small = Math.min(a.bottom - a.top, b.bottom - b.top);
    if (a.node === b.node || tall < small * 0.35 || floating(a.el) !== floating(b.el)) return;
    const gap = Math.max(a.left, b.left) - Math.min(a.right, b.right);
    if (gap < -3) {
      if (!a.el.contains(b.el) && !b.el.contains(a.el)) found.add(`겹침 ${quote(a.node.data)} × ${quote(b.node.data)}`);
      return;
    }
    if (gap >= 3 || tall < small * 0.6) return;
    const [one, two] = [control(a.el), control(b.el)];
    if (!one || !two || one.contains(two) || two.contains(one)) return;
    // 문장 속에 나란히 있는 글자 링크("이용약관·개인정보 처리방침")는 괜찮음
    if (style(one).display !== 'inline' || style(two).display !== 'inline') found.add(`붙음 ${quote(a.node.data)} | ${quote(b.node.data)}`);
  }));

  // 끊김 (20자 넘는 낱말은 끊을 수밖에 없으니 빼고 봄)
  const letter = /[A-Za-z0-9가-힣]/;
  for (const node of new Set(pieces.map((p) => p.node))) {
    const text = node.data;
    const range = document.createRange();
    range.selectNodeContents(node);
    if (text.length > 300 || range.getClientRects().length < 2) continue;
    let before = null;
    for (let i = 0; i < text.length; i += 1) {
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getBoundingClientRect();
      if (/\s/.test(text[i]) || !r.height) continue;
      if (before && r.top > before.top + before.height * 0.6 && letter.test(text[i]) && letter.test(text[i - 1])) {
        const word = (text.slice(0, i).match(/\S+$/) || [''])[0] + '/' + (text.slice(i).match(/^\S+/) || [''])[0];
        if (word.length <= 21) found.add(`끊김 "${word}"`);
      }
      before = r;
    }
  }

  // 잘림: 상자(overflow) 끝에 걸린 버튼·칸. 옆으로 넘기는 줄은 괜찮음
  for (const el of scope.querySelectorAll('button,a,input,textarea,[role=button],[role=switch]')) {
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4 || !shown(el)) continue;
    const box = parents(el.parentElement).find((e) => e !== document.body && style(e).overflowX !== 'visible');
    if (!box || (/auto|scroll/.test(style(box).overflowX) && box.scrollWidth > box.clientWidth + 1)) continue;
    const b = box.getBoundingClientRect();
    if (r.right > b.right + 1.5 || r.left < b.left - 1.5) found.add(`잘림 ${quote(el.getAttribute('aria-label') || el.textContent || el.tagName)}`);
  }
  const pen = document.createElement('canvas').getContext('2d');
  for (const el of scope.querySelectorAll('input')) {
    if (!pen || !el.placeholder || el.value || !shown(el)) continue;
    const s = style(el);
    pen.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    pen.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
    const room = el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    if (room > 0 && pen.measureText(el.placeholder).width > room + 1) found.add(`잘림 예시 글 ${quote(el.placeholder)}`);
  }

  if (root.scrollWidth > root.clientWidth + 1) found.add(`넘침 옆으로 ${root.scrollWidth - root.clientWidth}px`);
  return [...found];
}

module.exports = findLayoutProblems;
