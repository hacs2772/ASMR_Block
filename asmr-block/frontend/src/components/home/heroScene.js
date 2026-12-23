/**
 * 첫 화면 장면: 밤 협탁 위 유리 블록 넷. 빛 여섯 개(달빛·스탠드·블록 넷)를 따로따로 찍어 두고 브라우저가 더해서 그림
 * → 스탠드를 끄고 켜기, 블록 하나씩 켜기, 소리에 맞춰 흔들리기가 사진 그대로의 빛으로 됨.
 * WebGL이 안 되거나 "동작 줄이기"면 불 꺼진 밤 사진 한 장. (그림 만드는 법: asmr-block/design/README.md)
 */
import dMoon from '../../assets/hero/d_moon.webp';
import dLamp from '../../assets/hero/d_lamp.webp';
import dB0 from '../../assets/hero/d_b0.webp';
import dB1 from '../../assets/hero/d_b1.webp';
import dB2 from '../../assets/hero/d_b2.webp';
import dB3 from '../../assets/hero/d_b3.webp';
import mMoon from '../../assets/hero/m_moon.webp';
import mLamp from '../../assets/hero/m_lamp.webp';
import mB0 from '../../assets/hero/m_b0.webp';
import mB1 from '../../assets/hero/m_b1.webp';
import mB2 from '../../assets/hero/m_b2.webp';
import mB3 from '../../assets/hero/m_b3.webp';

export const KEYS = ['wave', 'fire', 'rain', 'keyboard'];
const LAYERS = { wide: [dMoon, dLamp, dB0, dB1, dB2, dB3], tall: [mMoon, mLamp, mB0, mB1, mB2, mB3] };
/** 화면이 이보다 홀쭉하면 세로로 찍은 장면 */
const TALL_BELOW = 0.98;

/** 장면 속 물건 자리 (그림 너비·높이에 대한 비율) → 누를 수 있는 네모 */
const SPOTS = {
  wide: { lamp: [0.835, 0.0887, 1, 0.2813], wave: [0.356, 0.6072, 0.7096, 0.8253], fire: [0.6778, 0.5921, 0.9035, 0.7882], rain: [0.4808, 0.4664, 0.7509, 0.6633], keyboard: [0.717, 0.4575, 0.9059, 0.6416] },
  tall: { lamp: [0.5462, 0.5466, 0.9247, 0.6227], wave: [0.1341, 0.7483, 0.5627, 0.8316], fire: [0.5369, 0.7429, 0.8079, 0.8189], rain: [0.2886, 0.6938, 0.613, 0.7696], keyboard: [0.5851, 0.6905, 0.8085, 0.762] },
};

const VERTEX = 'attribute vec2 a;varying vec2 v;uniform vec4 c;void main(){v=c.xy+(a*.5+.5)*c.zw;gl_Position=vec4(a,0.,1.);}';
// 로그로 담은 빛을 풀어서 더하고, 필름처럼 밝기를 눌러(AgX) 화면 색으로
const FRAGMENT = `precision highp float;varying vec2 v;uniform sampler2D s0,s1,s2,s3,s4,s5;uniform float w[6];
vec3 d(sampler2D s){return(exp2(texture2D(s,vec2(v.x,1.-v.y)).rgb*13.0005)-1.)/2048.;}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec3 c=d(s0)*w[0]+d(s1)*w[1]+d(s2)*w[2]+d(s3)*w[3]+d(s4)*w[4]+d(s5)*w[5];
c=max(mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.0880),vec3(.0433,.0113,.8956))*c*1.15,0.);
c=mat3(vec3(.856627153,.137318973,.111898213),vec3(.095121241,.761241991,.076799419),vec3(.048251606,.101439036,.811302368))*c;
c=clamp((log2(max(c,1e-10))+12.47393)/16.499999,0.,1.);vec3 x=c*c,y=x*x;
c=15.5*y*x-40.14*y*c+31.96*y-6.868*x*c+.4298*x+.1191*c-.00232;c=pow(max(c,0.),vec3(1.25));
float l=dot(c,vec3(.2126,.7152,.0722));c=l+(c-l)*1.25;
c=mat3(vec3(1.127100582,-.141329763,-.141329763),vec3(-.110606643,1.157823702,-.110606643),vec3(-.016493939,-.016493939,1.251936407))*c;
c=pow(max(c,0.),vec3(2.2));c=clamp(mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187))*c,0.,1.);
c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)*.012,1.);}`;

/** 화면 크기 → 그림을 어디까지 잘라 보일지 (object-fit: cover와 같음) */
export function fitScene(width, height) {
  const tall = width / height < TALL_BELOW;
  const aspect = tall ? 0.5625 : 16 / 9;
  const w = Math.max(width, height * aspect);
  const h = w / aspect;
  return { tall, w, h, x: (w - width) * (tall ? 0.62 : 0.72), y: (h - height) * (tall ? 0.9 : 0.5), width, height };
}

/** 누를 수 있는 자리들: { lamp: {left, top, width, height}, wave: … } (px, 화면 밖은 자름) */
export function spotsIn(fit) {
  const box = SPOTS[fit.tall ? 'tall' : 'wide'];
  return Object.fromEntries(Object.entries(box).map(([k, [x0, y0, x1, y1]]) => {
    const left = Math.max(0, x0 * fit.w - fit.x);
    const right = Math.min(fit.width, x1 * fit.w - fit.x);
    const top = Math.max(0, y0 * fit.h - fit.y);
    return [k, { left, top, width: Math.max(0, right - left), height: y1 * fit.h - fit.y - top }];
  }));
}

/**
 * 장면을 canvas에 그림. level(key) = 그 소리의 지금 크기(0~1), onReady = 첫 장이 그려짐, onNight = 스탠드가 저절로 꺼짐.
 * 돌려주는 것 = { play(key|null), lamp(on), hover(key|null), resize(), destroy() }. 안 되면 null
 */
export function createHeroScene(canvas, { level, onReady, onNight, onFail }) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const shader = (type, source) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  let weightsAt;
  let cropAt;
  const setup = () => {
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(a);
    gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    weightsAt = gl.getUniformLocation(program, 'w');
    cropAt = gl.getUniformLocation(program, 'c');
    for (let i = 0; i < 6; i += 1) gl.uniform1i(gl.getUniformLocation(program, `s${i}`), i);
  };
  try { setup(); } catch { return null; }

  const textures = {};
  const load = (kind) => {
    textures[kind] = textures[kind] || Promise.all(LAYERS[kind].map(async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE7);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      return tex;
    }));
    return textures[kind];
  };

  // 빛 여섯 개의 세기: 지금(w)이 바라는 값(want)을 따라감
  let w = [0.2, 0.85, 0, 0, 0, 0];
  let want = [...w];
  let night = false;
  let lampOn = false;
  let playing = null;
  let hovered = null;
  let began = 0;
  let kind = null;
  let ready = false;
  let raf = 0;
  let timer = 0;
  let dead = false;

  const fit = () => fitScene(canvas.clientWidth, canvas.clientHeight);
  const draw = () => {
    const f = fit();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(f.width * ratio);
    const H = Math.round(f.height * ratio);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H);
    gl.uniform4f(cropAt, f.x / f.w, 1 - (f.y + f.height) / f.h, f.width / f.w, f.height / f.h);
    gl.uniform1fv(weightsAt, w);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const aim = () => {
    if (!night) { want = [0.2, 0.85, 0, 0, 0, 0]; return; }
    want = [lampOn ? 0.25 : 0.9, lampOn ? 0.8 : 0, ...KEYS.map((k, i) => (playing ? (k === playing ? 1.25 : 0.05) : lampOn ? 0.12 : [0.72, 0.95, 0.85, 0.66][i]))];
    if (hovered && hovered !== 'lamp' && hovered !== playing) {
      const i = 2 + KEYS.indexOf(hovered);
      want[i] = Math.max(want[i] * 1.35, 0.5);
    }
  };
  // 움직이는 동안만 그림 (가만히 있으면 배터리를 안 씀)
  const step = () => {
    raf = 0;
    if (!ready || dead) return;
    let moving = false;
    const since = performance.now() - began;
    for (let i = 0; i < 6; i += 1) {
      let goal = want[i];
      if (playing && i > 1 && KEYS[i - 2] === playing) goal = 0.95 + 0.75 * level(playing);
      // 스탠드가 꺼지면 블록에 하나씩 차례로 불이 켜짐
      if (i > 1 && !playing && began && since < 2600 && since < 380 + (i - 2) * 430) { goal = 0; moving = true; }
      const ease = i === 1 ? 0.13 : goal > w[i] ? 0.14 : 0.08;
      w[i] += (goal - w[i]) * ease;
      if (Math.abs(goal - w[i]) < 0.002) w[i] = goal; else moving = true;
    }
    if (moving || playing) { draw(); wake(); }
  };
  function wake() { if (!raf && !dead) raf = requestAnimationFrame(step); }

  const use = async () => {
    const now = fit().tall ? 'tall' : 'wide';
    if (kind === now) { if (ready) draw(); return; }
    kind = now;
    const list = await load(now);
    if (dead || kind !== now) return;
    list.forEach((tex, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex); });
    const first = !ready;
    ready = true;
    draw();
    if (!first) return;
    onReady();
    timer = setTimeout(() => {
      night = true;
      began = performance.now();
      aim();
      wake();
      onNight();
    }, 1100);
  };
  const fail = () => { if (!dead) { api.destroy(); onFail(); } };
  const onLost = (e) => { e.preventDefault(); fail(); };
  canvas.addEventListener('webglcontextlost', onLost);

  const api = {
    play(key) { playing = key; if (key) night = true; aim(); wake(); },
    lamp(on) { lampOn = on; aim(); wake(); },
    hover(key) { hovered = key; aim(); wake(); },
    resize() { use().catch(fail); },
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      canvas.removeEventListener('webglcontextlost', onLost);
    },
  };
  api.resize();
  return api;
}
