/* Huevo 3D interactivo (Three.js). Se empaqueta en js/egg3d.js con esbuild. */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, LatheGeometry, SphereGeometry, TubeGeometry, CatmullRomCurve3,
  Vector2, Vector3, Color, ShaderMaterial, MeshStandardMaterial, MeshBasicMaterial, BackSide, FrontSide, DoubleSide,
  AmbientLight, DirectionalLight, SRGBColorSpace
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const H = 1.3;
const eggR = y => { const c = clamp(y / H, -1, 1); return Math.sqrt(1 - c * c) * (1 + .13 * c); }; // extremo ancho arriba

function lathe(scale) {
  const pts = [];
  for (let i = 0; i <= 56; i++) { const y = -Math.cos(i / 56 * Math.PI) * H; pts.push(new Vector2(Math.max(eggR(y), 1e-4) * scale, y * scale)); }
  return new LatheGeometry(pts, 72);
}

const VERT = `varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`;
const NOISE = `float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5453);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

export class Egg3D {
  constructor(base = '') {
    const cv = this.canvas = document.createElement('canvas');
    cv.className = 'egg3d-canvas';
    this.r = new WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'low-power' });
    this.r.outputColorSpace = SRGBColorSpace;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    this.scene = new Scene();
    this.cam = new PerspectiveCamera(28, 1, .1, 30);
    this.cam.position.set(0, .12, 6.5); this.cam.lookAt(0, 0, 0);
    this.scene.add(new AmbientLight('#ffd9b8', 1.5));
    const k = new DirectionalLight('#fff0dc', 2.4); k.position.set(-2, 3, 4); this.scene.add(k);
    this.root = new Group(); this.scene.add(this.root);
    this.day = this.dayT = 0; this.lamp = this.lampT = 1; this.brown = this.brownT = 0;
    this.rotY = .3; this.rotX = 0; this.vy = 0; this.wob = 0; this.running = false;
    this.build();
    new GLTFLoader().load(base + 'models/embryo.glb', g => this.addEmbryo(g.scene), undefined, () => {});
    this.pointer();
    this.io = new IntersectionObserver(es => { this.visible = es[es.length - 1].isIntersecting; this.kick(); });
    this.io.observe(cv);
    this.ro = new ResizeObserver(() => this.resize());
    document.addEventListener('visibilitychange', () => this.kick());
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; cv.dispatchEvent(new CustomEvent('egg3d-lost', { bubbles: true })); });
  }

  build() {
    this.u = { lamp: { value: 1 }, brown: { value: 0 }, day: { value: 0 }, air: { value: .8 }, tilt: { value: 0 } };
    // Resplandor interior: lo que se ve «detrás» del embrión al trasluz.
    const glow = new ShaderMaterial({
      uniforms: this.u, side: BackSide, vertexShader: VERT,
      fragmentShader: NOISE + `varying vec3 vN,vV,vP; uniform float lamp,brown,day,air,tilt;
      void main(){ float f = clamp(abs(dot(normalize(vN),normalize(vV))),0.,1.);
        vec3 c = mix(vec3(.84,.27,.06), vec3(1.,.66,.28), pow(f,.8));
        c = mix(c, c*vec3(.86,.60,.45), brown*.75);
        float dark = smoothstep(8.,19.,day); float y = vP.y + tilt*vP.x*.3;
        float below = 1.-smoothstep(air-.05,air+.03,y);
        c *= 1. - vec3(.30,.60,.72)*dark*below;                       // el pollito tapa la luz
        c = mix(vec3(1.,.84,.55)*mix(1.,.80,brown), c, mix(.35,1.,below));
        gl_FragColor = vec4(mix(vec3(.55,.40,.32), c, lamp),1.); 
        #include <colorspace_fragment>
      }` });
    this.root.add(new Mesh(lathe(.985), glow));
    // Yema
    this.yolk = new Mesh(new SphereGeometry(.62, 40, 28), new MeshBasicMaterial({ color: '#f08a24', transparent: true, opacity: .4, depthWrite: false }));
    this.yolk.renderOrder = 1; this.root.add(this.yolk);
    // Venas: ramas que nacen del embrión y recorren la pared interior
    this.veinMat = new MeshBasicMaterial({ color: '#a3200f', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide });
    this.veins = new Group(); this.root.add(this.veins);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const onWall = (a, y, k = .93) => new Vector3(Math.cos(a) * eggR(y) * k, y * k, Math.sin(a) * eggR(y) * k);
    const branch = (a, y, dir, len, rad, depth, delay = 0) => {
      const p = []; let A = a, Y = y, D = dir;
      for (let i = 0; i <= 9; i++) { p.push(onWall(A, Y)); D += (rnd() - .5) * .75; if (Y > .5) D = -Math.abs(D) * .6; if (Y < -.95) D = Math.abs(D) * .6; A += Math.cos(D) * len / 9 / Math.max(eggR(Y), .35); Y = clamp(Y + Math.sin(D) * len / 9, -1.16, .66);
        if (depth && i > 1 && i % 3 === 0) branch(A, Y, D + (rnd() > .5 ? .8 : -.8), len * .55, rad * .55, depth - 1, delay + (1 - delay) * (i / 9) * .7); }
      const curve = new CatmullRomCurve3(p), g = new TubeGeometry(curve, 26, rad, 5), P = g.attributes.position, c = new Vector3(), v = new Vector3();
      for (let s = 0; s <= 26; s++) { curve.getPointAt(s / 26, c); const k = 1 - .72 * s / 26; for (let q = 0; q <= 5; q++) { const j = s * 6 + q; v.fromBufferAttribute(P, j).sub(c).multiplyScalar(k).add(c); P.setXYZ(j, v.x, v.y, v.z); } } const m = new Mesh(g, this.veinMat); m.renderOrder = 2; m.userData.n = g.index.count; m.userData.delay = delay; this.veins.add(m);
    };
    for (let i = 0; i < 9; i++) branch(Math.PI / 2 + (rnd() - .5) * .3, -.05 + (rnd() - .5) * .2, i / 9 * Math.PI * 2, 1.5, .0105, 2);
    // Cáscara: opaca con luz normal, translúcida con la linterna
    this.shell = new Mesh(lathe(1), new ShaderMaterial({
      uniforms: this.u, transparent: true, side: FrontSide, depthWrite: false, vertexShader: VERT,
      fragmentShader: NOISE + `varying vec3 vN,vV,vP; uniform float lamp,brown,day;
      void main(){ vec3 N=normalize(vN),V=normalize(vV); float f=clamp(dot(N,V),0.,1.);
        float gr=n3(vP*42.)*.5+n3(vP*90.)*.5, sp=smoothstep(.70,.82,n3(vP*17.))*brown;
        vec3 base=mix(vec3(.90,.80,.66),vec3(.58,.31,.17),brown)*(.92+.12*gr); base*=1.-sp*.28;
        vec3 L=normalize(vec3(-.5,.75,.75)); float dif=.42+.66*max(dot(N,L),0.); float sheen=pow(max(dot(reflect(-L,N),V),0.),26.)*.22;
        vec3 lit=base*dif+sheen;
        vec3 rim=mix(vec3(.98,.50,.20),vec3(.66,.24,.09),brown);
        float edge=pow(1.-f,1.7); float a=mix(1.,mix(.10+brown*.13,.94,edge)+(gr-.5)*.10+sp*.10,lamp);
        vec3 c=mix(lit,rim*(.75+.5*f)+sheen*1.4,lamp);
        gl_FragColor=vec4(c,clamp(a,0.,1.));
        #include <colorspace_fragment>
      }` }));
    this.shell.renderOrder = 5; this.root.add(this.shell);
  }

  addEmbryo(s) {
    this.emb = new Group(); this.stage = {}; this.root.add(this.emb);
    const cols = { flesh: '#7d2413', eye: '#120403', horn: '#6b3013', heart: '#e0301c', down: '#9a4a26', wing: '#b8622f' };
    ['early', 'mid', 'late'].forEach(n => {
      const g = s.getObjectByName(n); if (!g) return;
      const w = new Group(); w.add(g); g.position.set(0, 0, 0); this.stage[n] = w; this.emb.add(w); w.userData.mats = [];
      g.traverse(o => { if (!o.isMesh) return;
        const name = o.material.name; const m = new MeshStandardMaterial({ color: cols[name] || cols.flesh, roughness: .55, transparent: true, emissive: name === 'heart' ? '#a01208' : '#2c0803' });
        o.material = m; o.renderOrder = 3; w.userData.mats.push(m); if (name === 'heart') w.userData.heart = o, o.userData.s = o.scale.clone(); });
    });
    this.kick();
  }

  set(o) {
    if (o.day != null) this.dayT = clamp(o.day, 0, 21);
    if (o.lamp != null) this.lampT = o.lamp ? 1 : 0;
    if (o.breed) this.brownT = o.breed === 'ponedora' ? 1 : 0;
    if (o.now) { this.day = this.dayT; this.lamp = this.lampT; this.brown = this.brownT; }
    this.kick();
  }
  knock() { this.wob = 1; this.kick(); }

  mount(el) { this.ro.disconnect(); el.appendChild(this.canvas); this.ro.observe(el); this.resize(); this.visible = true; this.kick(); }
  resize() {
    const p = this.canvas.parentElement; if (!p) return;
    const w = p.clientWidth, h = p.clientHeight; if (!w || !h) return;
    this.r.setSize(w, h, false); this.cam.aspect = w / h;
    this.cam.position.z = 6.5 * Math.max(1, .84 / (w / h)); this.cam.updateProjectionMatrix(); this.kick();
  }

  pointer() {
    let x = null, moved = 0; const c = this.canvas;
    c.addEventListener('pointerdown', e => { x = e.clientX; moved = 0; this.vy = 0; try { c.setPointerCapture(e.pointerId); } catch (_) {} });
    c.addEventListener('pointermove', e => { if (x === null) return; const d = e.clientX - x; x = e.clientX; moved += Math.abs(d); this.rotY += d * .011; this.vy = d * .011; this.kick(); });
    const up = () => { x = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('click', e => { if (moved > 6) e.stopPropagation(); else this.knock(); });
    this.dragging = () => x !== null;
  }

  kick() { if (this.running || this.lost) return; this.running = true; this.last = 0; requestAnimationFrame(t => this.frame(t)); }

  frame(t) {
    if (!this.canvas.isConnected || !this.visible || document.hidden) { this.running = false; return; }
    const dt = Math.min(.05, this.last ? (t - this.last) / 1000 : .016); this.last = t;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.update(dt, t / 1000, still);
    this.r.render(this.scene, this.cam);
    requestAnimationFrame(q => this.frame(q));
  }

  update(dt, T, still) {
    const e = 1 - Math.exp(-dt * 5);
    this.day = lerp(this.day, this.dayT, e); this.lamp = lerp(this.lamp, this.lampT, e); this.brown = lerp(this.brown, this.brownT, e);
    const d = this.day;
    if (!this.dragging()) { this.rotY += this.vy; this.vy *= .93; }
    this.wob *= Math.exp(-dt * 2.6);
    this.root.rotation.set(0, this.rotY + (still ? 0 : Math.sin(T * .45) * .22), (still ? 0 : Math.sin(T * 1.1) * .025) + Math.sin(T * 17) * this.wob * .13);
    const u = this.u; u.lamp.value = this.lamp; u.brown.value = this.brown; u.day.value = d;
    u.air.value = 1.02 - d * .024 - smooth(17, 20, d) * .10; u.tilt.value = smooth(16, 19, d);
    this.yolk.scale.setScalar(1 - smooth(9, 20, d) * .55); this.yolk.position.y = -.1 - smooth(8, 18, d) * .35; this.yolk.material.opacity = .42 * (1 - smooth(10, 19, d)) + .04;
    const grow = smooth(1.5, 9, d); this.veinMat.opacity = smooth(1.2, 3.5, d) * lerp(.9, .45, smooth(14, 20, d)) * lerp(.12, 1, this.lamp);
    this.veins.children.forEach(m => m.geometry.setDrawRange(0, Math.floor(m.userData.n * clamp((grow - m.userData.delay) / (1 - m.userData.delay), 0, 1) / 30) * 30));
    if (!this.emb) return;
    const w = { early: smooth(1, 2.4, d) * (1 - smooth(6, 7, d)), mid: smooth(6, 7, d) * (1 - smooth(13, 14.5, d)), late: smooth(13, 14.5, d) };
    const sc = { early: lerp(.14, .56, smooth(1, 7, d)), mid: lerp(.48, 1.05, smooth(6, 14, d)), late: lerp(.92, 1.12, smooth(13, 20, d)) };
    const z = lerp(.52, 0, smooth(6, 14, d));
    for (const n in this.stage) { const g = this.stage[n]; g.visible = w[n] > .01; if (!g.visible) continue;
      g.scale.setScalar(sc[n]); g.userData.mats.forEach(m => { m.opacity = w[n]; m.depthWrite = w[n] > .5; });
      const h = g.userData.heart; if (h) { const q = (T * 2.1) % 1; h.scale.copy(h.userData.s).multiplyScalar(1 + (still ? 0 : .28 * Math.exp(-q * 6))); } }
    this.emb.position.set(0, -.08 - smooth(12, 20, d) * .06 + (still ? 0 : Math.sin(T * .9) * .025 * (1 - smooth(12, 18, d))), z);
    this.emb.rotation.set(still ? 0 : Math.sin(T * .7) * .05, still ? 0 : Math.sin(T * .5) * .15 * (1 - smooth(13, 18, d)), still ? 0 : Math.sin(T * 1.3) * .07 * (1 - smooth(13, 18, d)));
  }
}
let shared = null;
export function get(base) { if (shared && !shared.lost) return shared; shared = new Egg3D(base); return shared; }
