// Threshold: the dithered field. A smooth scalar field is computed per cell and cut into a
// five-colour ramp by an 8x8 Bayer matrix. WebGL when it's there, the same maths on a 2D canvas
// when it isn't. One fragment per cell; the canvas is scaled up with image-rendering: pixelated.

export const CELL = 3; // CSS px per dither cell, before rounding to device pixels

export const C = {
  void: '#0B0918', ink: '#15122B', line: '#2A2550', indigo: '#2B1F6B', violet: '#8A70FF',
  lime: '#B4F13C', ember: '#FF8A3D', bloom: '#FF5FA8', ice: '#5EE6DA', bone: '#F2EEE3', mute: '#A49FC4',
};

export const RAMPS = {
  slick: ['#0B0918', '#2B1F6B', '#8A70FF', '#B4F13C', '#FF8A3D'],
  aurora: ['#0B0918', '#2B1F6B', '#8A70FF', '#B4F13C', '#EEFFC2'],
  ember: ['#0B0918', '#3A1552', '#FF5FA8', '#FF8A3D', '#FFE08A'],
  ice: ['#0B0918', '#141F66', '#4A6BFF', '#5EE6DA', '#EAFFF7'],
  bloom: ['#0B0918', '#2B1F6B', '#8A70FF', '#FF5FA8', '#FFD9C2'],
  // Flat accent grounds for the reveals: the accent is the ground and the shapes go dark.
  bloomFlat: ['#FF5FA8', '#E0408F', '#9B2D86', '#2B1F6B', '#0B0918'],
  emberFlat: ['#FF8A3D', '#F0602E', '#B8324A', '#3A1552', '#0B0918'],
  limeFlat: ['#B4F13C', '#7FD63A', '#2AA89A', '#2B1F6B', '#0B0918'],
  iceFlat: ['#5EE6DA', '#3FB4E0', '#4A6BFF', '#141F66', '#0B0918'],
};
export const ACCENT = { slick: C.lime, aurora: C.lime, ember: C.ember, ice: C.ice, bloom: C.bloom };

const MODES = { void: 0, contour: 1, ripple: 2, rays: 3, swirl: 4, blob: 5, moon: 6, bars: 7, rain: 8, stairs: 9, door: 10 };

// The size of one cell in CSS px on this screen: a whole number of device pixels.
let fixedCell = 0;
export function cellCss() {
  if (fixedCell) return fixedCell;
  const dpr = window.devicePixelRatio || 1;
  return Math.max(1, Math.round(CELL * dpr)) / dpr;
}
// Runs fn with every cell exactly `cell` CSS px, whatever the screen. Saved pictures are laid out
// on this fixed grid so they come out the same on every device.
export function withCell(cell, fn) {
  const was = fixedCell;
  fixedCell = cell;
  try { return fn(); } finally { fixedCell = was; }
}

export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
// 0xAABBGGRR, for writing through a Uint32Array on little-endian machines.
export function abgr(hex, alpha = 255) {
  const [r, g, b] = rgb(hex);
  return ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0;
}

const fract = (x) => x - Math.floor(x);
function b2(x, y) { x &= 1; y &= 1; return fract(x / 2 + y * y * 0.75); }
function b4(x, y) { return b2(x >> 1, y >> 1) * 0.25 + b2(x, y); }
export const BAYER = new Float32Array(64);
for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) BAYER[y * 8 + x] = b4(x >> 1, y >> 1) * 0.25 + b2(x, y) + 1 / 128;
export const bayer = (x, y) => BAYER[(y & 7) * 8 + (x & 7)];

export function scene(mode, ramp, opts = {}) {
  return { mode, ramp, c: [0.5, 0.5], a: [1, 1, 1, 1], gain: 1, speed: 1, seed: 0, quiet: null, soft: 0.07, floor: 0, top: -1, ...opts };
}

const VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const FRAG = `
precision highp float;
uniform vec2 uRes; uniform vec4 uStage; uniform float uT; uniform int uMode;
uniform vec3 uP0,uP1,uP2,uP3,uP4; uniform vec2 uC; uniform vec4 uA; uniform float uGain; uniform vec4 uQuiet; uniform float uSeed; uniform float uTop;
float bayer2(vec2 a){a=floor(mod(a,2.0));return fract(a.x/2.0+a.y*a.y*0.75);}
float bayer4(vec2 a){return bayer2(0.5*a)*0.25+bayer2(a);}
float bayer8(vec2 a){return bayer4(0.5*a)*0.25+bayer2(a);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){return 0.6*vnoise(p)+0.3*vnoise(p*2.03+7.1)+0.1*vnoise(p*4.01+3.3);}
vec3 pal(float i){if(i<0.5)return uP0;if(i<1.5)return uP1;if(i<2.5)return uP2;if(i<3.5)return uP3;return uP4;}
float field(vec2 q,vec2 st,vec2 fc,vec2 c,float t,float asp){
  float d=length(q-c); float a=atan(q.y-c.y,q.x-c.x);
  if(uMode==1){float n=fbm(q*uA.x+vec2(t*0.045,-t*0.03)*uA.z+uSeed);return abs(fract(n*uA.y)-0.5)*2.0;}
  if(uMode==2){return (0.5+0.5*sin(d*uA.x-t*uA.y))*(1.0-smoothstep(0.0,uA.z,d));}
  if(uMode==3){float r=pow(0.5+0.5*sin(a*uA.x+t*uA.y),2.0);return r*(0.74+0.26*sin(d*14.0-t*3.0))*smoothstep(uA.z,uA.w,d);}
  if(uMode==4){return (0.5+0.5*sin(a*uA.x+d*uA.y-t*uA.w))*(1.0-smoothstep(uA.z*0.25,uA.z,d));}
  if(uMode==5){float v=0.0;for(int i=0;i<4;i++){float k=float(i);
    vec2 o=c+uA.y*vec2(cos(t*uA.z*(0.31+0.07*k)+k*2.1),sin(t*uA.z*(0.27+0.05*k)+k*1.3));vec2 e=q-o;v+=exp(-dot(e,e)/(uA.x*uA.x));}return v;}
  if(uMode==6){float R=uA.x;float disc=1.0-smoothstep(R-0.004,R+0.004,d);
    vec2 m=(q-c)/R;float xt=cos(3.14159*uA.y)*sqrt(max(1.0-m.y*m.y,0.0));float sh=smoothstep(-0.1,0.1,m.x-xt);
    float lit=disc*mix(0.2,1.0,sh)*(0.8+0.2*vnoise(q*22.0+3.0));float halo=(1.0-disc)*exp(-max(d-R,0.0)*uA.z)*0.42;
    vec2 sg=floor(fc/2.0);float star=step(0.9965,hash(sg))*(0.5+0.5*sin(t*1.7+hash(sg+3.1)*40.0))*(1.0-disc);
    return max(lit+halo,star*0.9);}
  if(uMode==7){float x=q.x/asp+0.5;float col=floor(x*uA.x);float gap=step(0.14,fract(x*uA.x));
    float h=uA.y*(0.25+0.75*vnoise(vec2(col*0.73+uSeed,t*0.18*uA.z)));float yb=uA.w>0.5?q.y+0.5:0.5-q.y;
    return gap*step(yb,h)*(0.3+0.7*yb/max(h,0.001));}
  if(uMode==8){vec2 g=uA.w>0.5?vec2(fc.y,st.x):vec2(fc.x,st.y);float col=floor(g.x/uA.x);
    float on=step(0.5,hash(vec2(col,1.7+uSeed)));float sp=0.25+0.75*hash(vec2(col,9.1));
    float y=g.y*uA.y-t*sp*uA.z+hash(vec2(col,4.3))*7.0;return on*pow(fract(y),2.5);}
  if(uMode==9){vec2 g=floor(q*uA.x);float v=fract((g.x+g.y)/uA.y+t*0.03*uA.z);return abs(v-0.5)*2.0;}
  if(uMode==10){vec2 e=abs(q-c)-vec2(uA.x,uA.y);float db=length(max(e,0.0))+min(max(e.x,e.y),0.0);
    if(db<0.0)return 0.82+0.18*sin(q.y*30.0-t*2.0);return exp(-db*uA.z)*(0.55+0.45*sin(db*uA.w-t*2.4));}
  return 0.0;
}
void main(){
  vec2 fc=vec2(gl_FragCoord.x-0.5,uRes.y-gl_FragCoord.y-0.5);
  vec2 st=(fc+0.5-uStage.xy)/uStage.zw;
  bool inside=st.x>=0.0&&st.x<=1.0&&st.y>=0.0&&st.y<=1.0;
  vec2 cc=fc;
  if(!inside){cc=floor(fc/2.0)*2.0+0.5;st=(cc+0.5-uStage.xy)/uStage.zw;}
  float asp=uStage.z/uStage.w;
  vec2 q=vec2((st.x-0.5)*asp,st.y-0.5);
  vec2 c=vec2((uC.x-0.5)*asp,uC.y-0.5);
  float v=clamp(field(q,st,cc,c,uT,asp)*uGain,0.0,1.0);
  float th;
  if(inside){
    float m=smoothstep(uQuiet.x-uQuiet.z,uQuiet.x,st.y)*(1.0-smoothstep(uQuiet.y,uQuiet.y+uQuiet.z,st.y));
    v*=mix(1.0,uQuiet.w,m)*smoothstep(uTop,uTop+0.05,st.y); th=bayer8(fc);
  }else{ v*=0.24; th=bayer8(floor(fc/2.0)); }
  float s=v*4.0; float i=min(floor(s),3.0); float f=s-i;
  gl_FragColor=vec4(pal(i+step(th+0.0078125,f)),1.0);
}`;

// ---- The same field on the CPU -------------------------------------------------------------

const smooth = (e0, e1, x) => { let t = (x - e0) / (e1 - e0); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
function hash(x, y) {
  let px = fract(x * 123.34), py = fract(y * 456.21);
  const dt = px * (px + 45.32) + py * (py + 45.32);
  px += dt; py += dt;
  return fract(px * py);
}
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
const fbm = (x, y) => 0.6 * vnoise(x, y) + 0.3 * vnoise(x * 2.03 + 7.1, y * 2.03 + 7.1) + 0.1 * vnoise(x * 4.01 + 3.3, y * 4.01 + 3.3);

function fieldAt(sc, qx, qy, stx, sty, fx, fy, cx, cy, t, asp) {
  const A = sc.a, dx = qx - cx, dy = qy - cy, d = Math.hypot(dx, dy);
  switch (MODES[sc.mode]) {
    case 1: { const n = fbm(qx * A[0] + t * 0.045 * A[2] + sc.seed, qy * A[0] - t * 0.03 * A[2] + sc.seed); return Math.abs(fract(n * A[1]) - 0.5) * 2; }
    case 2: return (0.5 + 0.5 * Math.sin(d * A[0] - t * A[1])) * (1 - smooth(0, A[2], d));
    case 3: { const r = (0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * A[0] + t * A[1])) ** 2; return r * (0.74 + 0.26 * Math.sin(d * 14 - t * 3)) * smooth(A[2], A[3], d); }
    case 4: return (0.5 + 0.5 * Math.sin(Math.atan2(dy, dx) * A[0] + d * A[1] - t * A[3])) * (1 - smooth(A[2] * 0.25, A[2], d));
    case 5: { let v = 0; for (let k = 0; k < 4; k++) { const ex = qx - (cx + A[1] * Math.cos(t * A[2] * (0.31 + 0.07 * k) + k * 2.1)); const ey = qy - (cy + A[1] * Math.sin(t * A[2] * (0.27 + 0.05 * k) + k * 1.3)); v += Math.exp(-(ex * ex + ey * ey) / (A[0] * A[0])); } return v; }
    case 6: {
      const R = A[0], disc = 1 - smooth(R - 0.004, R + 0.004, d);
      const mx = dx / R, my = dy / R, xt = Math.cos(Math.PI * A[1]) * Math.sqrt(Math.max(1 - my * my, 0));
      const sh = smooth(-0.1, 0.1, mx - xt);
      const lit = disc * (0.2 + 0.8 * sh) * (0.8 + 0.2 * vnoise(qx * 22 + 3, qy * 22 + 3));
      const halo = (1 - disc) * Math.exp(-Math.max(d - R, 0) * A[2]) * 0.42;
      const gx = Math.floor(fx / 2), gy = Math.floor(fy / 2);
      const star = (hash(gx, gy) >= 0.9965 ? 1 : 0) * (0.5 + 0.5 * Math.sin(t * 1.7 + hash(gx + 3.1, gy + 3.1) * 40)) * (1 - disc);
      return Math.max(lit + halo, star * 0.9);
    }
    case 7: { const x = qx / asp + 0.5, col = Math.floor(x * A[0]); const gap = fract(x * A[0]) >= 0.14 ? 1 : 0; const h = A[1] * (0.25 + 0.75 * vnoise(col * 0.73 + sc.seed, t * 0.18 * A[2])); const yb = A[3] > 0.5 ? qy + 0.5 : 0.5 - qy; return gap * (yb <= h ? 1 : 0) * (0.3 + (0.7 * yb) / Math.max(h, 0.001)); }
    case 8: { const gx = A[3] > 0.5 ? fy : fx, gy = A[3] > 0.5 ? stx : sty; const col = Math.floor(gx / A[0]); const on = hash(col, 1.7 + sc.seed) >= 0.5 ? 1 : 0; const sp = 0.25 + 0.75 * hash(col, 9.1); return on * fract(gy * A[1] - t * sp * A[2] + hash(col, 4.3) * 7) ** 2.5; }
    case 9: { const v = fract((Math.floor(qx * A[0]) + Math.floor(qy * A[0])) / A[1] + t * 0.03 * A[2]); return Math.abs(v - 0.5) * 2; }
    case 10: { const ex = Math.abs(dx) - A[0], ey = Math.abs(dy) - A[1]; const db = Math.hypot(Math.max(ex, 0), Math.max(ey, 0)) + Math.min(Math.max(ex, ey), 0); if (db < 0) return 0.82 + 0.18 * Math.sin(qy * 30 - t * 2); return Math.exp(-db * A[2]) * (0.55 + 0.45 * Math.sin(db * A[3] - t * 2.4)); }
    default: return 0;
  }
}

// Draws a scene into a 2D canvas context at one pixel per cell. `stage` is [x, y, w, h] in cells
// (defaults to the whole canvas). Used for the no-WebGL fallback, the share card and the dashboard.
export function drawField(ctx, cols, rows, sc, t = 0, stage = null, gainMul = 1) {
  const img = ctx.createImageData(cols, rows);
  const out = new Uint32Array(img.data.buffer);
  const pal = RAMPS[sc.ramp].map((h) => abgr(h));
  const [sx, sy, sw, sh] = stage || [0, 0, cols, rows];
  const asp = sw / sh, cx = (sc.c[0] - 0.5) * asp, cy = sc.c[1] - 0.5;
  const q = sc.quiet, soft = sc.soft, gain = sc.gain * gainMul;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      let fx = x, fy = y;
      let stx = (fx + 0.5 - sx) / sw, sty = (fy + 0.5 - sy) / sh;
      const inside = stx >= 0 && stx <= 1 && sty >= 0 && sty <= 1;
      if (!inside) { fx = Math.floor(x / 2) * 2 + 0.5; fy = Math.floor(y / 2) * 2 + 0.5; stx = (fx + 0.5 - sx) / sw; sty = (fy + 0.5 - sy) / sh; }
      let v = fieldAt(sc, (stx - 0.5) * asp, sty - 0.5, stx, sty, fx, fy, cx, cy, t, asp) * gain;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      let th;
      if (inside) {
        if (q) { const m = smooth(q[0] - soft, q[0], sty) * (1 - smooth(q[1], q[1] + soft, sty)); v *= 1 + (sc.floor - 1) * m; }
        v *= smooth(sc.top, sc.top + 0.05, sty);
        th = bayer(x, y);
      } else { v *= 0.24; th = bayer(x >> 1, y >> 1); }
      const s = v * 4, i = Math.min(Math.floor(s), 3);
      out[y * cols + x] = pal[i + (s - i >= th ? 1 : 0)];
    }
  }
  ctx.putImageData(img, 0, 0);
}

// ---- The live background -------------------------------------------------------------------

export class Field {
  constructor(canvas, { cpu = false } = {}) {
    this.canvas = canvas;
    this.sc = scene('void', 'slick');
    this.pulse = 0;
    this.cols = 1; this.rows = 1; this.stage = [0, 0, 1, 1];
    this.gl = null;
    if (!cpu) this.initGL();
    if (!this.gl) this.ctx = canvas.getContext('2d');
    this.webgl = !!this.gl;
  }

  initGL() {
    let gl = null;
    try {
      gl = this.canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'low-power', preserveDrawingBuffer: false });
    } catch { gl = null; }
    if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : (console.warn(gl.getShaderInfoLog(s)), null); };
    const vs = sh(gl.VERTEX_SHADER, VERT), fs = sh(gl.FRAGMENT_SHADER, FRAG);
    if (!vs || !fs) return;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs); gl.attachShader(prog, fs); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {};
    for (const n of ['uRes', 'uStage', 'uT', 'uMode', 'uP0', 'uP1', 'uP2', 'uP3', 'uP4', 'uC', 'uA', 'uGain', 'uQuiet', 'uSeed', 'uTop']) this.u[n] = gl.getUniformLocation(prog, n);
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; });
    this.canvas.addEventListener('webglcontextrestored', () => { this.lost = false; this.gl = null; this.initGL(); });
  }

  // viewW/viewH and the stage rect are in CSS px.
  resize(viewW, viewH, stage) {
    const cell = cellCss();
    this.cols = Math.max(1, Math.ceil(viewW / cell));
    this.rows = Math.max(1, Math.ceil(viewH / cell));
    this.canvas.width = this.cols; this.canvas.height = this.rows;
    this.canvas.style.width = this.cols * cell + 'px';
    this.canvas.style.height = this.rows * cell + 'px';
    this.stage = [stage.x / cell, stage.y / cell, stage.w / cell, stage.h / cell];
    if (this.gl) this.gl.viewport(0, 0, this.cols, this.rows);
  }

  set(sc) { this.sc = sc; }

  draw(t) {
    const sc = this.sc;
    const gain = sc.gain * (1 + this.pulse);
    const time = t * sc.speed;
    if (!this.gl || this.lost) {
      if (this.ctx) drawField(this.ctx, this.cols, this.rows, sc, time, this.stage, 1 + this.pulse);
      return;
    }
    const gl = this.gl, u = this.u, pal = RAMPS[sc.ramp];
    gl.uniform2f(u.uRes, this.cols, this.rows);
    gl.uniform4fv(u.uStage, this.stage);
    gl.uniform1f(u.uT, time);
    gl.uniform1i(u.uMode, MODES[sc.mode] || 0);
    for (let i = 0; i < 5; i++) { const [r, g, b] = rgb(pal[i]); gl.uniform3f(u['uP' + i], r / 255, g / 255, b / 255); }
    gl.uniform2f(u.uC, sc.c[0], sc.c[1]);
    gl.uniform4fv(u.uA, sc.a);
    gl.uniform1f(u.uGain, gain);
    const q = sc.quiet;
    gl.uniform4f(u.uQuiet, q ? q[0] : 2, q ? q[1] : 3, sc.soft, sc.floor);
    gl.uniform1f(u.uTop, sc.top);
    gl.uniform1f(u.uSeed, sc.seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

// ---- The wipe between cards ----------------------------------------------------------------
// A 2D canvas over the stage. Cells switch on in Bayer order, mixed with a sweep from the tap
// point, until the stage is covered; the card is swapped; then they switch off the same way.

// What a wipe shows `t` ms after it starts: how far the cells have switched, and whether they are
// switching on (the cover) or off (the reveal). The live wipe and the saved frames both use this.
export function wipeStep(t, cover, reveal, steps = 16) {
  const half = steps / 2;
  if (t < cover) return { p: (Math.ceil((t / cover) * half) / half) * 1.08, hide: false, done: false };
  const r = Math.min(1, (t - cover) / reveal);
  return { p: (Math.floor(r * half) / half) * 1.08, hide: true, done: r >= 1 };
}

export class Wipe {
  constructor(canvas) { this.canvas = canvas; this.ctx = canvas.getContext('2d'); this.busy = false; }

  resize(w, h) {
    const cell = cellCss();
    this.cols = Math.max(1, Math.ceil(w / cell)); this.rows = Math.max(1, Math.ceil(h / cell));
    this.canvas.width = this.cols; this.canvas.height = this.rows;
    this.canvas.style.width = this.cols * cell + 'px'; this.canvas.style.height = this.rows * cell + 'px';
    this.th = null;
  }

  thresholds(ox, oy) {
    const { cols, rows } = this;
    const th = new Float32Array(cols * rows);
    const asp = cols / rows;
    const far = Math.max(Math.hypot(ox * asp, oy), Math.hypot((1 - ox) * asp, oy), Math.hypot(ox * asp, 1 - oy), Math.hypot((1 - ox) * asp, 1 - oy));
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const sweep = Math.hypot((x / cols - ox) * asp, y / rows - oy) / far;
      th[y * cols + x] = bayer(x, y) * 0.4 + sweep * 0.6;
    }
    return th;
  }

  paint(th, p, hide, a, b) {
    const { cols, rows, ctx } = this;
    const img = ctx.createImageData(cols, rows);
    const out = new Uint32Array(img.data.buffer);
    for (let i = 0; i < th.length; i++) {
      const on = hide ? th[i] >= p : th[i] < p;
      if (on) out[i] = Math.abs(th[i] - p) < 0.07 ? b : a;
    }
    ctx.putImageData(img, 0, 0);
  }

  // origin in 0..1 of the stage. `mid` runs while the stage is fully covered.
  run({ origin = [0.5, 0.5], color, edge, mid, cover = 180, reveal = 240, steps = 16 }) {
    this.busy = true;
    const a = abgr(color), b = abgr(edge || color);
    const th = this.thresholds(origin[0], origin[1]);
    this.canvas.style.display = 'block';
    return new Promise((done) => {
      const t0 = performance.now();
      let swapped = false, last = -1;
      const frame = (now) => {
        const t = now - t0;
        if (t >= cover && !swapped) { swapped = true; this.paint(th, 2, false, a, a); mid?.(); last = -1; }
        const st = wipeStep(t, cover, reveal, steps);
        if (st.done) { this.ctx.clearRect(0, 0, this.cols, this.rows); this.canvas.style.display = 'none'; this.busy = false; done(); return; }
        if (st.p !== last) { last = st.p; this.paint(th, st.p, st.hide, a, b); }
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }
}

// ---- Small dithered drawings inside cards ---------------------------------------------------

export class Px {
  constructor(cols, rows) {
    const cell = cellCss();
    this.cols = Math.max(1, Math.round(cols)); this.rows = Math.max(1, Math.round(rows));
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'px';
    this.canvas.width = this.cols; this.canvas.height = this.rows;
    this.canvas.style.width = this.cols * cell + 'px';
    this.canvas.style.height = this.rows * cell + 'px';
    this.ctx = this.canvas.getContext('2d');
    this.img = this.ctx.createImageData(this.cols, this.rows);
    this.buf = new Uint32Array(this.img.data.buffer);
  }
  clear() { this.buf.fill(0); return this; }
  rect(x, y, w, h, hex) {
    const col = abgr(hex), { cols, rows, buf } = this;
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0), x1 = Math.min(cols, (x + w) | 0), y1 = Math.min(rows, (y + h) | 0);
    for (let yy = y0; yy < y1; yy++) buf.fill(col, yy * cols + x0, yy * cols + x1);
    return this;
  }
  // level 0..1 along `ramp` (hex strings, dark to light), dithered between neighbouring stops.
  // `level` may be a function of (x, y) inside the rect, both 0..1.
  dither(x, y, w, h, level, ramp) {
    const pal = ramp.map((c) => (c ? abgr(c) : 0)), n = pal.length - 1, { cols, rows, buf } = this;
    const x0 = Math.max(0, x | 0), y0 = Math.max(0, y | 0), x1 = Math.min(cols, (x + w) | 0), y1 = Math.min(rows, (y + h) | 0);
    const fn = typeof level === 'function' ? level : null;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) {
      let v = fn ? fn((xx - x0) / Math.max(1, w - 1), (yy - y0) / Math.max(1, h - 1)) : level;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      const s = v * n, i = Math.min(Math.floor(s), n - 1);
      buf[yy * cols + xx] = pal[i + (s - i >= bayer(xx, yy) ? 1 : 0)];
    }
    return this;
  }
  outline(x, y, w, h, hex) { return this.rect(x, y, w, 1, hex).rect(x, y + h - 1, w, 1, hex).rect(x, y, 1, h, hex).rect(x + w - 1, y, 1, h, hex); }
  flush() { this.ctx.putImageData(this.img, 0, 0); return this; }
}
