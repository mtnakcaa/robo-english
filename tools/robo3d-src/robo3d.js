// Robo 3B — hafif, prosedürel (harici model dosyası yok) çizgi-film robotu.
// API: createRobo() -> {mount(el), unmount(), react(name), talk(on), setColor(hex), setWear({hat,eyes,pet}), dispose()}
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshToonMaterial, MeshBasicMaterial,
  CapsuleGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, CircleGeometry, ConeGeometry, BoxGeometry, PlaneGeometry,
  Shape, ExtrudeGeometry, Points, PointsMaterial, BufferGeometry, Float32BufferAttribute,
  HemisphereLight, DirectionalLight, DataTexture, RedFormat, NearestFilter, BackSide, Color, InstancedMesh,
  Object3D, Sprite, SpriteMaterial, CanvasTexture, SRGBColorSpace, DoubleSide
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
const ease = p => p < 0 ? 0 : p > 1 ? 1 : p * p * (3 - 2 * p);
const bump = p => (p <= 0 || p >= 1) ? 0 : Math.sin(Math.PI * p);
const lerp = (a, b, t) => a + (b - a) * t;

function toonGradient() {
  const d = new Uint8Array([90, 170, 255]);
  const t = new DataTexture(d, 3, 1, RedFormat);
  t.minFilter = t.magFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
  return t;
}

function emojiSprite(ch, px = 128) {
  const c = document.createElement('canvas'); c.width = c.height = px;
  const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `${px * 0.8}px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`;
  g.fillText(ch, px / 2, px / 2 + px * 0.05);
  const tx = new CanvasTexture(c); tx.colorSpace = SRGBColorSpace;
  return new Sprite(new SpriteMaterial({ map: tx, transparent: true, depthWrite: false }));
}

export function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; }
}

export function createRobo(opt = {}) {
  if (!webglOK()) return null;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch (e) { return null; }
  const maxDpr = opt.maxDpr || 1.75;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  const canvas = renderer.domElement;
  canvas.className = 'robo3d';
  canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:manipulation';

  const scene = new Scene();
  const cam = new PerspectiveCamera(28, 1, 0.1, 50);
  scene.add(new HemisphereLight(0xffffff, 0x7a8bb5, 1.35));
  const sun = new DirectionalLight(0xffffff, 1.7); sun.position.set(2.5, 4, 4); scene.add(sun);

  const grad = toonGradient();
  const M = (c) => new MeshToonMaterial({ color: c, gradientMap: grad });
  const body = M(opt.color || '#4aa3ff');
  const light = M('#eef4ff');
  const dark = M('#2b3445');
  const gold = M('#ffc233');
  const red = new MeshBasicMaterial({ color: '#ff5a4e' });
  const glow = new MeshBasicMaterial({ color: '#7ff3ff' });
  const visorM = new MeshBasicMaterial({ color: '#15203a' });
  const white = new MeshBasicMaterial({ color: '#ffffff' });
  const cheekM = new MeshBasicMaterial({ color: '#ff8fb3', transparent: true, opacity: 0.75 });
  const lineM = new MeshBasicMaterial({ color: '#17202e', side: BackSide });

  const outline = (mesh, k = 1.06) => { const o = new Mesh(mesh.geometry, lineM); o.scale.setScalar(k); mesh.add(o); return mesh; };
  const mk = (geo, mat, x = 0, y = 0, z = 0, line) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); if (line) outline(m, line); return m; };

  // ---------- model ----------
  const root = new Group(); scene.add(root);           // zıplama / dönme
  const rig = new Group(); root.add(rig);               // squash & stretch
  const shadow = new Mesh(new CircleGeometry(0.62, 32), new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.16, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.005; scene.add(shadow);

  // bacaklar ve ayaklar
  const legs = [];
  for (const s of [-1, 1]) {
    const leg = new Group(); leg.position.set(0.22 * s, 0.42, 0); rig.add(leg);
    leg.add(mk(new CapsuleGeometry(0.12, 0.16, 6, 12), dark, 0, -0.12, 0));
    leg.add(mk(new RoundedBoxGeometry(0.34, 0.16, 0.42, 3, 0.07), light, 0, -0.33, 0.05, 1.07));
    legs.push(leg);
  }
  // gövde
  const torso = new Group(); torso.position.y = 0.86; rig.add(torso);
  torso.add(mk(new RoundedBoxGeometry(1.0, 0.78, 0.72, 4, 0.24), body, 0, 0, 0, 1.045));
  torso.add(mk(new RoundedBoxGeometry(0.66, 0.5, 0.1, 3, 0.12), light, 0, -0.02, 0.33));
  const badge = mk(new CylinderGeometry(0.13, 0.13, 0.06, 24), gold, 0, 0.0, 0.39); badge.rotation.x = Math.PI / 2; torso.add(badge);
  const badgeIn = mk(new CylinderGeometry(0.06, 0.06, 0.07, 20), red, 0, 0.0, 0.4); badgeIn.rotation.x = Math.PI / 2; torso.add(badgeIn);
  // kollar
  const arms = [];
  for (const s of [-1, 1]) {
    const p = new Group(); p.position.set(0.56 * s, 0.22, 0); torso.add(p);
    p.add(mk(new CapsuleGeometry(0.11, 0.3, 6, 12), body, 0, -0.24, 0, 1.08));
    p.add(mk(new SphereGeometry(0.15, 20, 14), light, 0, -0.5, 0, 1.08));
    p.userData.s = s; arms.push(p);
  }
  // baş
  const neck = mk(new CylinderGeometry(0.13, 0.16, 0.12, 16), dark, 0, 1.3, 0); rig.add(neck);
  const head = new Group(); head.position.y = 1.34; rig.add(head);
  head.add(mk(new RoundedBoxGeometry(1.36, 1.02, 1.0, 5, 0.34), body, 0, 0.5, 0, 1.04));
  head.add(mk(new RoundedBoxGeometry(1.1, 0.74, 0.12, 4, 0.22), visorM, 0, 0.48, 0.46));
  const shine = mk(new RoundedBoxGeometry(0.5, 0.09, 0.02, 2, 0.04), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.35 }), -0.18, 0.95, 0.43);
  head.add(shine);
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new Group(); e.position.set(0.25 * s, 0.56, 0.535); head.add(e);
    e.add(mk(new CapsuleGeometry(0.085, 0.1, 6, 12), glow));
    e.add(mk(new SphereGeometry(0.03, 10, 8), white, 0.03, 0.05, 0.07));
    eyes.push(e);
  }
  const mouth = mk(new TorusGeometry(0.12, 0.026, 8, 24, Math.PI), glow, 0, 0.32, 0.535);
  mouth.rotation.z = Math.PI; head.add(mouth);
  for (const s of [-1, 1]) head.add(mk(new CircleGeometry(0.075, 20), cheekM, 0.42 * s, 0.38, 0.53));
  for (const s of [-1, 1]) {
    const ear = mk(new CylinderGeometry(0.17, 0.17, 0.12, 20), dark, 0.71 * s, 0.5, 0); ear.rotation.z = Math.PI / 2; head.add(ear);
    const cap = mk(new CylinderGeometry(0.11, 0.11, 0.06, 20), body, 0.79 * s, 0.5, 0); cap.rotation.z = Math.PI / 2; head.add(cap);
  }
  const ant = new Group(); ant.position.y = 1.0; head.add(ant);
  ant.add(mk(new CylinderGeometry(0.025, 0.03, 0.3, 8), dark, 0, 0.15, 0));
  const ball = mk(new SphereGeometry(0.09, 16, 12), red, 0, 0.33, 0, 1.12); ant.add(ball);
  // ipucu ampulü
  const bulb = new Group(); bulb.position.set(0.62, 1.28, 0.25); bulb.scale.setScalar(0.001); head.add(bulb);
  const bulbM = new MeshBasicMaterial({ color: '#ffe26b' });
  bulb.add(mk(new SphereGeometry(0.17, 20, 16), bulbM, 0, 0.08, 0, 1.08));
  bulb.add(mk(new CylinderGeometry(0.08, 0.08, 0.12, 14), dark, 0, -0.13, 0));
  const rays = new Group(); bulb.add(rays);
  for (let i = 0; i < 6; i++) { const r = mk(new BoxGeometry(0.04, 0.13, 0.02), bulbM); const a = i / 6 * TAU; r.position.set(Math.cos(a) * 0.32, 0.08 + Math.sin(a) * 0.32, 0); r.rotation.z = a - Math.PI / 2; rays.add(r); }

  // aksesuarlar (emoji sprite): şapka, gözlük, evcil hayvan
  const acc = { hat: null, eyes: null, pet: null }, petA = {};
  const C = (c) => M(c);
  function buildHat(id) {
    const g = new Group();
    if (id === 'cap') {
      const dome = mk(new SphereGeometry(0.5, 28, 14, 0, TAU, 0, Math.PI / 2), C('#ff5a4e'), 0, 0, 0, 1.05); dome.scale.set(1.2, 0.72, 1.08); g.add(dome);
      const brim = mk(new CylinderGeometry(0.46, 0.46, 0.05, 28), C('#ff5a4e'), 0, 0.02, 0.42, 1.06); brim.scale.set(1, 1, 0.75); g.add(brim);
      g.add(mk(new SphereGeometry(0.07, 12, 10), C('#ffffff'), 0, 0.36, 0));
      g.rotation.x = -0.08;
    } else if (id === 'tophat') {
      const blk = C('#20242e');
      g.add(mk(new CylinderGeometry(0.66, 0.66, 0.06, 30), blk, 0, 0.02, 0, 1.05));
      g.add(mk(new CylinderGeometry(0.38, 0.4, 0.62, 30), blk, 0, 0.34, 0, 1.05));
      g.add(mk(new CylinderGeometry(0.405, 0.405, 0.11, 30), C('#ff5a4e'), 0, 0.12, 0));
      g.rotation.z = 0.12;
    } else if (id === 'crown') {
      g.add(mk(new CylinderGeometry(0.47, 0.5, 0.26, 28, 1, true), new MeshToonMaterial({ color: '#ffc233', gradientMap: grad, side: DoubleSide }), 0, 0.13, 0));
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.add(mk(new ConeGeometry(0.09, 0.24, 10), C('#ffc233'), Math.sin(a) * 0.46, 0.37, Math.cos(a) * 0.46)); g.add(mk(new SphereGeometry(0.045, 10, 8), C('#ffe9a0'), Math.sin(a) * 0.46, 0.5, Math.cos(a) * 0.46)); }
      [['#ff5a4e', 0], ['#2ec4a0', 0.55], ['#4aa3ff', -0.55]].forEach(([c, a]) => g.add(mk(new SphereGeometry(0.06, 12, 10), new MeshBasicMaterial({ color: c }), Math.sin(a) * 0.5, 0.13, Math.cos(a) * 0.5)));
    } else if (id === 'grad') {
      const blk = C('#1e2535');
      g.add(mk(new CylinderGeometry(0.42, 0.44, 0.24, 28), blk, 0, 0.1, 0, 1.05));
      const board = mk(new BoxGeometry(1.1, 0.05, 1.1), blk, 0, 0.25, 0, 1.04); board.rotation.y = Math.PI / 4; g.add(board);
      g.add(mk(new SphereGeometry(0.05, 10, 8), C('#ffc233'), 0, 0.29, 0));
      const tas = new Group(); tas.position.set(0.55, 0.27, 0.2); g.add(tas);
      tas.add(mk(new CylinderGeometry(0.012, 0.012, 0.4, 6), C('#ffc233'), 0, -0.2, 0));
      tas.add(mk(new CylinderGeometry(0.05, 0.03, 0.12, 10), C('#ffc233'), 0, -0.42, 0));
      petA.tassel = tas;
    } else return null;
    g.position.set(0, 1.0, 0);
    return g;
  }
  function buildEyes(id) {
    const g = new Group();
    if (id === 'sun') {
      const blk = new MeshBasicMaterial({ color: '#101522' });
      for (const s of [-1, 1]) { g.add(mk(new RoundedBoxGeometry(0.4, 0.27, 0.06, 3, 0.09), blk, 0.25 * s, 0, 0, 1.08)); g.add(mk(new BoxGeometry(0.14, 0.035, 0.01), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .5 }), 0.25 * s - 0.06, 0.06, 0.035)); }
      g.add(mk(new BoxGeometry(0.16, 0.04, 0.04), blk, 0, 0.05, 0));
    } else if (id === 'glass') {
      const fr = C('#6b3f1d');
      for (const s of [-1, 1]) { g.add(mk(new TorusGeometry(0.155, 0.028, 10, 28), fr, 0.25 * s, 0, 0)); g.add(mk(new CircleGeometry(0.15, 24), new MeshBasicMaterial({ color: '#cfefff', transparent: true, opacity: .25 }), 0.25 * s, 0, -0.005)); }
      g.add(mk(new BoxGeometry(0.17, 0.03, 0.03), fr, 0, 0.03, 0));
    } else return null;
    g.position.set(0, 0.56, 0.6);
    return g;
  }
  function eye2(g, x, y, z, r = 0.035) { g.add(mk(new SphereGeometry(r, 10, 8), new MeshBasicMaterial({ color: '#111' }), x, y, z)); }
  function buildPet(id) {
    const g = new Group(); const m = new Group(); g.add(m);
    const P = { k: id, m };
    if (id === 'dog' || id === 'cat') {
      const fur = C(id === 'dog' ? '#c98b4f' : '#f2a65a'), lite = C(id === 'dog' ? '#f3d9b1' : '#fff1de'), dk = C(id === 'dog' ? '#6e4426' : '#c46a26');
      const bd = mk(new CapsuleGeometry(0.15, 0.26, 6, 14), fur, 0, 0.27, 0, 1.07); bd.rotation.z = Math.PI / 2; m.add(bd);
      for (const [x, z] of [[0.13, 0.09], [0.13, -0.09], [-0.13, 0.09], [-0.13, -0.09]]) m.add(mk(new CapsuleGeometry(0.05, 0.1, 4, 8), fur, x, 0.1, z, 1.08));
      const hd = new Group(); hd.position.set(0.27, 0.44, 0); m.add(hd); P.head = hd;
      hd.add(mk(new SphereGeometry(0.17, 20, 16), fur, 0, 0, 0, 1.06));
      hd.add(mk(new SphereGeometry(0.09, 14, 12), lite, 0.13, -0.04, 0));
      hd.add(mk(new SphereGeometry(0.035, 10, 8), new MeshBasicMaterial({ color: '#111' }), 0.215, -0.02, 0));
      eye2(hd, 0.12, 0.06, 0.08); eye2(hd, 0.12, 0.06, -0.08);
      if (id === 'dog') for (const z of [0.13, -0.13]) { const e = mk(new SphereGeometry(0.08, 12, 10), dk, -0.02, 0.02, z); e.scale.set(0.6, 1.4, 0.5); e.rotation.x = z > 0 ? -0.4 : 0.4; hd.add(e); }
      else for (const z of [0.09, -0.09]) hd.add(mk(new ConeGeometry(0.07, 0.15, 8), fur, -0.02, 0.17, z, 1.08));
      const tail = new Group(); tail.position.set(-0.27, 0.33, 0); m.add(tail); P.tail = tail;
      if (id === 'dog') { const t = mk(new CapsuleGeometry(0.035, 0.16, 4, 8), fur, -0.05, 0.08, 0); t.rotation.z = 0.7; tail.add(t); }
      else { const t = mk(new TorusGeometry(0.16, 0.035, 8, 20, Math.PI * 1.1), dk, -0.02, 0.15, 0); t.rotation.z = Math.PI * 0.35; tail.add(t); }
      g.position.set(1.02, 0, 0.45); g.rotation.y = -2.1; g.scale.setScalar(1.05); root.add(g);
    } else if (id === 'turtle') {
      const sh = mk(new SphereGeometry(0.26, 22, 14, 0, TAU, 0, Math.PI / 2), C('#3c9a4b'), 0, 0.07, 0, 1.05); sh.scale.set(1, 0.75, 1.05); m.add(sh);
      for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; const p = mk(new CircleGeometry(0.06, 6), new MeshBasicMaterial({ color: '#2a7437' }), Math.cos(a) * 0.12, 0.2, Math.sin(a) * 0.12); p.rotation.x = -Math.PI / 2 + 0.35 * Math.sin(a); m.add(p); }
      const skin = C('#8fd36a');
      for (const [x, z] of [[0.16, 0.16], [0.16, -0.16], [-0.16, 0.16], [-0.16, -0.16]]) { const l = mk(new SphereGeometry(0.07, 10, 8), skin, x, 0.06, z, 1.08); l.scale.set(1.3, 0.6, 1); m.add(l); }
      const hd = new Group(); hd.position.set(0.3, 0.12, 0); m.add(hd); P.head = hd;
      hd.add(mk(new SphereGeometry(0.09, 14, 12), skin, 0, 0, 0, 1.08)); eye2(hd, 0.06, 0.04, 0.05, 0.022); eye2(hd, 0.06, 0.04, -0.05, 0.022);
      g.position.set(1.02, 0, 0.5); g.rotation.y = -2.0; g.scale.setScalar(1.15); root.add(g);
    } else if (id === 'parrot') {
      const red = C('#ff4b3e');
      const bd = mk(new CapsuleGeometry(0.1, 0.14, 6, 12), red, 0, 0.14, 0, 1.08); bd.rotation.x = 0.25; m.add(bd);
      const hd = new Group(); hd.position.set(0, 0.33, 0.04); m.add(hd); P.head = hd;
      hd.add(mk(new SphereGeometry(0.1, 16, 12), red, 0, 0, 0, 1.08));
      const bk = mk(new ConeGeometry(0.045, 0.12, 10), C('#ffc233'), 0, -0.02, 0.12); bk.rotation.x = Math.PI / 2 + 0.5; hd.add(bk);
      eye2(hd, 0.055, 0.03, 0.075, 0.022); eye2(hd, -0.055, 0.03, 0.075, 0.022);
      const wing = new Group(); wing.position.set(0.1, 0.18, 0); m.add(wing); P.wing = wing;
      const wm = mk(new SphereGeometry(0.09, 12, 10), C('#2ec45a'), 0.02, -0.05, 0, 1.08); wm.scale.set(0.45, 1.2, 0.9); wing.add(wm);
      const tl = mk(new BoxGeometry(0.06, 0.22, 0.03), C('#3a7bff'), 0, -0.06, -0.13); tl.rotation.x = 0.7; m.add(tl);
      g.position.set(-0.66, 0.36, 0.18); g.rotation.y = 0.5; g.scale.setScalar(1.35); torso.add(g);
    } else return null;
    Object.assign(petA, P);
    return g;
  }
  function clearAcc(k) {
    const o = acc[k]; if (!o) return;
    o.parent && o.parent.remove(o);
    if (o.isSprite) { o.material.map.dispose(); o.material.dispose(); }
    acc[k] = null;
    if (k === 'pet') ['k', 'm', 'head', 'tail', 'wing'].forEach(q => delete petA[q]);
    if (k === 'hat') delete petA.tassel;
  }
  function setWear(w = {}, emo = {}) {
    for (const k of ['hat', 'eyes', 'pet']) {
      clearAcc(k);
      const id = w[k]; if (!id) continue;
      let o = k === 'hat' ? buildHat(id) : k === 'eyes' ? buildEyes(id) : buildPet(id);
      if (!o && emo[k]) {
        o = emojiSprite(emo[k]);
        if (k === 'hat') { o.scale.set(0.95, 0.95, 1); o.position.set(0, 1.2, 0.1); head.add(o); }
        if (k === 'eyes') { o.scale.set(0.95, 0.95, 1); o.position.set(0, 0.56, 0.62); head.add(o); }
        if (k === 'pet') { o.scale.set(0.62, 0.62, 1); o.position.set(0.88, 0.34, 0.35); root.add(o); }
      } else if (o && (k === 'hat' || k === 'eyes')) head.add(o);
      acc[k] = o;
    }
    ant.visible = !acc.hat;
    size();
  }
  // seviye yıldızı
  const starG = (() => { const sh = new Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.2 : 0.46, a = i / 10 * TAU + Math.PI / 2; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? sh.lineTo(x, y) : sh.moveTo(x, y); } sh.closePath(); return new ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2 }); })();
  starG.center();
  const bigStar = mk(starG, M('#ffcf3a'), 0, 2.6, 0.7, 1.06); bigStar.visible = false; scene.add(bigStar);

  // konfeti
  const N = 70, conf = new InstancedMesh(new PlaneGeometry(0.07, 0.11), new MeshBasicMaterial({ side: DoubleSide }), N);
  conf.visible = false; scene.add(conf);
  const cols = ['#ff5a4e', '#ffc233', '#2ec4a0', '#4aa3ff', '#ff7eb6', '#a77bff'];
  const parts = []; const dummy = new Object3D(); const tmpC = new Color();
  for (let i = 0; i < N; i++) { conf.setColorAt(i, tmpC.set(cols[i % cols.length])); parts.push({ p: [0, 0, 0], v: [0, 0, 0], r: [0, 0, 0], w: [0, 0, 0] }); }
  let confT = -1;
  function confetti() {
    confT = 0; conf.visible = true;
    for (const q of parts) {
      q.p = [(Math.random() - .5) * 0.4, 1.6, (Math.random() - .5) * 0.4];
      const a = Math.random() * TAU, sp = 1.2 + Math.random() * 1.6;
      q.v = [Math.cos(a) * sp, 3 + Math.random() * 2.5, Math.sin(a) * sp * 0.5 + 0.6];
      q.r = [Math.random() * TAU, Math.random() * TAU, 0]; q.w = [(Math.random() - .5) * 14, (Math.random() - .5) * 14, 0];
    }
  }

  // ---------- animasyon durumu ----------
  const DUR = { ok: 1.3, clap: 1.7, win: 2.8, no: 1.8, hint: 2.6, wave: 1.8, dance: 3.2, hop: 0.7, levelup: 3.2 };
  let act = null, t0 = 0, talking = false, talkT = 0;
  let blinkAt = 2, blinkT = -1, lookX = 0, lookY = 0, lookTX = 0, lookTY = 0, lookAt = 1.5;
  function react(name) {
    if (!DUR[name]) return;
    act = name; t0 = clock;
    if (name === 'win' || name === 'clap' || name === 'dance' || name === 'levelup') confetti();
    kick();
  }

  // ---------- poz ----------
  let clock = 0;
  function pose(dt) {
    clock += dt;
    const t = clock;
    // varsayılanlar
    let y = 0, spin = 0, sq = 1, headRX = Math.sin(t * 0.9) * 0.04, headRY = Math.sin(t * 0.55) * 0.14, headRZ = 0;
    let mouthS = 1, mouthSad = false, eyeS = 1, bulbS = 0;
    const armZ = [-0.16, 0.16], armX = [Math.sin(t * 1.6) * 0.05, -Math.sin(t * 1.6) * 0.05];
    let legX = [0, 0];
    // bakış
    if (t > lookAt) { lookTX = (Math.random() - .5) * 0.6; lookTY = (Math.random() - .5) * 0.25; lookAt = t + 1.5 + Math.random() * 3; }
    lookX = lerp(lookX, lookTX, Math.min(1, dt * 3)); lookY = lerp(lookY, lookTY, Math.min(1, dt * 3));
    headRY += lookX * 0.5; headRX += lookY * 0.4;
    // nefes
    const breath = Math.sin(t * 2.2) * 0.018;

    if (act) {
      const d = DUR[act], e = t - t0, p = e / d;
      if (p >= 1) act = null;
      else if (act === 'ok' || act === 'hop') {
        const pj = Math.min(1, e / 0.7);
        y = 0.42 * bump(pj); sq = pj < 0.12 ? 1 - 0.1 * bump(pj / 0.12) : 1 + 0.06 * bump(pj);
        armZ[0] = -lerp(0.16, 2.5, bump(Math.min(1, e / 0.9))); armZ[1] = -armZ[0];
        mouthS = 1.35; headRX -= 0.15 * bump(pj);
      } else if (act === 'clap') {
        const amt = ease(Math.min(1, e / 0.25)) * (1 - ease((e - (d - 0.25)) / 0.25));
        armX[0] = armX[1] = -1.35 * amt;
        const c = Math.abs(Math.sin(e * 13));
        armZ[0] = lerp(-0.16, 0.55 - 0.35 * c, amt); armZ[1] = -armZ[0];
        y = 0.12 * Math.abs(Math.sin(e * 6.5)) * amt; mouthS = 1.35; headRX -= 0.1;
      } else if (act === 'win' || act === 'dance' || act === 'levelup') {
        const pj = (e % 0.9) / 0.9;
        y = (act === 'levelup' ? 0.15 : 0.45) * bump(pj); sq = 1 + 0.07 * bump(pj);
        if (act === 'win' || act === 'levelup') spin = e < 1.1 ? ease(e / 1.1) * TAU : 0;
        armZ[0] = -(1.6 + Math.sin(e * 9) * 0.9); armZ[1] = -armZ[0];
        if (act === 'dance') { root.rotation.z = Math.sin(e * 6) * 0.12; legX = [Math.sin(e * 12) * 0.4, -Math.sin(e * 12) * 0.4]; }
        mouthS = 1.4; headRZ = Math.sin(e * 6) * 0.15;
      } else if (act === 'no') {
        // nazik: başını yana eğer, sonra başparmak yukarı gibi kolunu kaldırır
        const a = ease(Math.min(1, e / 0.35)), b = ease((e - 0.8) / 0.4);
        headRZ = 0.22 * a * (1 - b); headRX += 0.15 * a * (1 - b); eyeS = 1 - 0.35 * a * (1 - b); mouthSad = e < 0.9;
        sq = 1 - 0.04 * a * (1 - b);
        armZ[1] = lerp(0.16, 2.3, b * (1 - ease((e - 1.5) / 0.3))); armX[1] = -0.4 * b;
        if (e > 0.8) headRX += Math.sin((e - 0.8) * 12) * 0.08 * (1 - ease((e - 0.8) / 0.8));
      } else if (act === 'hint') {
        const a = ease(Math.min(1, e / 0.4)), out = ease((e - (d - 0.35)) / 0.35), k = a * (1 - out);
        armX[1] = -2.1 * k; armZ[1] = lerp(0.16, -0.75, k);
        headRZ = -0.18 * k; headRX -= 0.18 * k; headRY += 0.25 * k;
        bulbS = ease(Math.min(1, (e - 0.25) / 0.35)) * (1 - out);
      } else if (act === 'wave') {
        const a = ease(Math.min(1, e / 0.3)) * (1 - ease((e - (d - 0.3)) / 0.3));
        armZ[0] = -lerp(0.16, 2.7, a) + Math.sin(e * 13) * 0.35 * a; headRZ = 0.12 * a; mouthS = 1.25;
      }
    }
    if (act !== 'dance') root.rotation.z = lerp(root.rotation.z, 0, Math.min(1, dt * 8));

    // göz kırpma
    if (t > blinkAt) { blinkT = t; blinkAt = t + 2 + Math.random() * 3.5; }
    const bk = blinkT > 0 && t - blinkT < 0.14 ? 0.12 : 1;
    // konuşma
    if (talking) { talkT += dt; mouthS *= 0.55 + Math.abs(Math.sin(talkT * 17)) * 0.9 * (0.6 + 0.4 * Math.sin(talkT * 5.3)); }

    root.position.y = y; root.rotation.y = spin;
    rig.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    torso.scale.set(1 + breath * 0.5, 1 + breath, 1 + breath * 0.5);
    head.rotation.set(headRX, headRY, headRZ);
    arms.forEach((a, i) => { a.rotation.z = lerp(a.rotation.z, armZ[i], Math.min(1, dt * 14)); a.rotation.x = lerp(a.rotation.x, armX[i], Math.min(1, dt * 14)); });
    legs.forEach((l, i) => { l.rotation.x = legX[i]; });
    eyes.forEach(e => { e.scale.y = eyeS * bk; });
    mouth.rotation.z = mouthSad ? 0 : Math.PI; mouth.position.y = mouthSad ? 0.26 : 0.32;
    mouth.scale.set(1 + (mouthS - 1) * 0.4, mouthS, 1);
    ant.rotation.z = Math.sin(t * 3) * 0.12 + (y > 0.05 ? -0.25 : 0);
    ball.material.color.setHSL(0.01, 1, 0.6 + 0.08 * Math.sin(t * 4));
    bulb.scale.setScalar(Math.max(0.001, bulbS)); rays.rotation.z = t * 1.5;
    bulbM.color.setHSL(0.14, 1, 0.65 + 0.1 * Math.sin(t * 10));
    shadow.scale.setScalar(1 - y * 0.5); shadow.material.opacity = 0.16 * (1 - y * 0.6);
    // seviye yıldızı
    if (act === 'levelup') { const e = t - t0; bigStar.visible = true; const k = ease(Math.min(1, e / 0.8)); bigStar.position.y = lerp(2.2, 2.78, k); bigStar.rotation.y = Math.sin(e * 2.5) * 0.6; const sc = (0.2 + 0.7 * k) * (1 - ease((e - 2.6) / 0.5)); bigStar.scale.setScalar(Math.max(0.001, sc)); } else bigStar.visible = false;
    // aksesuar ve evcil hayvan
    if (acc.pet && acc.pet.isSprite) acc.pet.position.y = 0.38 + Math.abs(Math.sin(t * 3)) * 0.08;
    if (petA.m) {
      const happy = act === 'ok' || act === 'clap' || act === 'win' || act === 'dance' || act === 'levelup' || act === 'hop';
      const hp = happy ? Math.abs(Math.sin((t - t0) * 7)) * 0.18 : 0;
      petA.m.position.y = hp + (petA.k === 'parrot' ? Math.abs(Math.sin(t * 2)) * 0.02 : 0);
      if (petA.tail) petA.tail.rotation.y = petA.k === 'dog' ? Math.sin(t * (happy ? 22 : 12)) * 0.6 : Math.sin(t * 1.6) * 0.35;
      if (petA.head) { petA.head.rotation.z = Math.sin(t * 1.3) * 0.12; if (petA.k === 'turtle') petA.head.position.x = 0.3 + Math.sin(t * 0.8) * 0.04; }
      if (petA.wing) petA.wing.rotation.z = happy || (t % 4 < 0.6) ? Math.sin(t * 30) * 0.7 : 0.1;
    }
    if (petA.tassel) petA.tassel.rotation.z = Math.sin(t * 2.2) * 0.25 + (y > 0.05 ? 0.4 : 0);

    // konfeti
    if (confT >= 0) {
      confT += dt;
      for (let i = 0; i < N; i++) {
        const q = parts[i]; q.v[1] -= 6 * dt; q.v[0] *= 0.99;
        q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt; q.r[0] += q.w[0] * dt; q.r[1] += q.w[1] * dt;
        dummy.position.set(q.p[0], q.p[1], q.p[2]); dummy.rotation.set(q.r[0], q.r[1], 0); dummy.updateMatrix(); conf.setMatrixAt(i, dummy.matrix);
      }
      conf.instanceMatrix.needsUpdate = true;
      if (confT > 2.4) { confT = -1; conf.visible = false; }
    }
  }

  // ---------- roket sahnesi ----------
  let mode = 'main', RK = null;
  function buildRocket() {
    const sc = new Scene(); sc.background = new Color('#7cc8ff');
    sc.add(new HemisphereLight(0xffffff, 0x7a8bb5, 1.3)); const dl = new DirectionalLight(0xffffff, 1.6); dl.position.set(3, 5, 4); sc.add(dl);
    const ground = mk(new CircleGeometry(30, 40), M('#5cc96a')); ground.rotation.x = -Math.PI / 2; sc.add(ground);
    sc.add(mk(new CylinderGeometry(1.3, 1.5, 0.3, 30), M('#8892a6'), 0, 0.15, 0, 1.03));
    const rk = new Group(); sc.add(rk);
    const wht = M('#f4f7ff'), rd = M('#ff5a4e'), bl = M('#4aa3ff');
    rk.add(mk(new CylinderGeometry(0.55, 0.6, 2.2, 32), wht, 0, 1.6, 0, 1.03));
    rk.add(mk(new ConeGeometry(0.55, 0.9, 32), rd, 0, 3.15, 0, 1.04));
    rk.add(mk(new CylinderGeometry(0.565, 0.575, 0.18, 32), bl, 0, 1.0, 0));
    rk.add(mk(new CylinderGeometry(0.35, 0.45, 0.3, 24), M('#3b4252'), 0, 0.42, 0, 1.04));
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; const fin = mk(new BoxGeometry(0.08, 0.8, 0.6), rd, Math.sin(a) * 0.62, 0.85, Math.cos(a) * 0.62, 1.06); fin.rotation.y = a; rk.add(fin); }
    const win = new Group(); win.position.set(0, 2.05, 0.57); rk.add(win);
    win.add(mk(new TorusGeometry(0.26, 0.05, 10, 28), M('#ffc233')));
    win.add(mk(new CircleGeometry(0.25, 24), visorM, 0, 0, -0.01));
    const pe = []; for (const s of [-1, 1]) { const e = mk(new CapsuleGeometry(0.035, 0.05, 4, 8), glow, 0.08 * s, 0.03, 0.01); e.visible = false; win.add(e); pe.push(e); }
    const fl = new Group(); fl.position.y = 0.25; rk.add(fl);
    const f1 = mk(new ConeGeometry(0.35, 1.2, 20), new MeshBasicMaterial({ color: '#ff8a1c', transparent: true, opacity: .9 }), 0, -0.6, 0); f1.rotation.x = Math.PI; fl.add(f1);
    const f2 = mk(new ConeGeometry(0.2, 0.8, 16), new MeshBasicMaterial({ color: '#ffe66b' }), 0, -0.4, 0); f2.rotation.x = Math.PI; fl.add(f2);
    fl.scale.setScalar(0.001);
    const smoke = []; const smG = new SphereGeometry(0.3, 10, 8);
    for (let i = 0; i < 34; i++) { const p = new Mesh(smG, new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .8, depthWrite: false })); p.visible = false; sc.add(p); smoke.push({ m: p, t: -1, v: [0, 0, 0] }); }
    const n = 400, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 60; pos[i * 3 + 1] = 4 + Math.random() * 140; pos[i * 3 + 2] = -10 - Math.random() * 30; }
    const sg = new BufferGeometry(); sg.setAttribute('position', new Float32BufferAttribute(pos, 3));
    const stars = new Points(sg, new PointsMaterial({ color: '#ffffff', size: 0.25, transparent: true, opacity: 0 })); sc.add(stars);
    const cm = new PerspectiveCamera(45, 1, 0.1, 300);
    return { sc, rk, fl, smoke, stars, cm, pe, t: 0, si: 0 };
  }
  let rkDone = null, rkCount = null, rkLast = -1;
  const SKY0 = new Color('#7cc8ff'), SKY1 = new Color('#0b1030');
  function rocketPose(dt) {
    const k = RK; k.t += dt; const t = k.t;
    // robo: el sallar, sonra roketin penceresine zıplar
    let rx = -1.7, ry = 0, rs = 1;
    if (t < 0.05 && act !== 'wave') react('wave');
    if (t >= 1.5 && t < 2.3) { const p = (t - 1.5) / 0.8; rx = lerp(-1.7, 0, ease(p)); ry = bump(p) * 1.5 + ease(p) * 1.9; rs = Math.max(0.001, 1 - ease(p)); if (p > 0.85) k.pe.forEach(e => e.visible = true); }
    else if (t >= 2.3) rs = 0.001;
    pose(dt);
    root.position.set(rx, root.position.y + ry, t >= 1.5 ? 0.6 * Math.min(1, (t - 1.5) / 0.8) : 0); root.scale.setScalar(rs);
    // geri sayım
    const cnt = t < 2.5 ? -1 : t < 3.2 ? 3 : t < 3.9 ? 2 : t < 4.6 ? 1 : 0;
    if (cnt !== rkLast) { rkLast = cnt; rkCount && rkCount(cnt); }
    // ateşleme ve kalkış
    const ign = ease((t - 2.7) / 1.2);
    k.fl.scale.setScalar(Math.max(0.001, ign * (0.85 + 0.25 * Math.sin(t * 40))));
    const lift = Math.max(0, t - 4.6);
    k.rk.position.y = 1.9 * lift * lift;
    k.rk.position.x = (t > 3 && t < 5.2) ? Math.sin(t * 30) * 0.02 : 0;
    // duman
    if (ign > 0.05 && (k.si += dt) > 0.05) { k.si = 0; const q = k.smoke.find(z => z.t < 0); if (q) { q.t = 0; q.m.visible = true; q.m.position.set(k.rk.position.x, k.rk.position.y + 0.1, 0); const a = Math.random() * TAU; q.v = [Math.cos(a) * (1.2 + Math.random()), 0.2 + Math.random() * 0.4, Math.sin(a) * 0.8]; } }
    for (const q of k.smoke) { if (q.t < 0) continue; q.t += dt; q.m.position.x += q.v[0] * dt; q.m.position.y += q.v[1] * dt; q.m.position.z += q.v[2] * dt; q.m.scale.setScalar(1 + q.t * 2.2); q.m.material.opacity = Math.max(0, 0.8 - q.t * 0.45); if (q.t > 1.8) { q.t = -1; q.m.visible = false; } }
    // gökyüzü kararır, yıldızlar çıkar
    const dark = ease((t - 5.2) / 1.5);
    k.sc.background.copy(SKY0).lerp(SKY1, dark); k.stars.material.opacity = dark;
    const cy = Math.max(2.2, k.rk.position.y * 0.75 + 1.6);
    const sh = (t > 3.4 && t < 5.6) ? 0.05 : 0;
    k.cm.position.set(Math.sin(t * 31) * sh - 0.6 * (1 - ease((t - 1.2) / 1.6)), cy + Math.cos(t * 27) * sh, lerp(6.2, 9.5, ease((t - 1.2) / 2.5))); k.cm.lookAt(0, cy + 0.3, 0);
    k.stars.position.y = k.rk.position.y * 0.55;
    if (t > 7.4 && rkDone) { const d = rkDone; rkDone = null; endRocket(); d(); }
  }
  function endRocket() {
    mode = 'main'; scene.add(root); root.position.set(0, 0, 0); root.scale.setScalar(1); root.rotation.set(0, 0, 0); act = null;
    if (RK) { RK.rk.position.set(0, 0, 0); RK.fl.scale.setScalar(0.001); RK.smoke.forEach(q => { q.t = -1; q.m.visible = false; }); RK.pe.forEach(e => e.visible = false); RK.t = 0; RK.stars.material.opacity = 0; }
    size();
  }
  function playRocket(el, o = {}) {
    if (!RK) RK = buildRocket();
    RK.t = 0; rkLast = -1; rkDone = o.onDone || (() => { }); rkCount = o.onCount || null;
    RK.sc.add(root); mode = 'rocket';
    mount(el); size();
    return { skip() { if (rkDone) { const d = rkDone; rkDone = null; endRocket(); d(); } } };
  }

  // ---------- çizim döngüsü ----------
  let host = null, raf = 0, last = 0, running = false, slow = 0, ro = null, w = 0, h = 0;
  function size() {
    if (!host) return;
    const r = host.getBoundingClientRect(); w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false); cam.aspect = w / h; if (RK) { RK.cm.aspect = w / h; RK.cm.updateProjectionMatrix(); }
    // robotun tamamı (zıplama payıyla) görünsün
    const H = acc.hat ? 4.05 : 3.75, dist = (H / 2) / Math.tan(cam.fov * Math.PI / 360) / Math.min(1, cam.aspect * 1.25);
    cam.position.set(0, acc.hat ? 1.75 : 1.6, dist); cam.lookAt(0, acc.hat ? 1.6 : 1.45, 0); cam.updateProjectionMatrix();
  }
  function frame(now) {
    raf = 0; if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    // yavaş cihaz: çözünürlüğü düşür
    if (dt > 0.034) { if (++slow > 40 && dpr > 1) { dpr = 1; renderer.setPixelRatio(1); size(); } } else slow = Math.max(0, slow - 1);
    if (mode === 'rocket' && RK) { rocketPose(dt); renderer.render(RK.sc, RK.cm); } else { pose(dt); renderer.render(scene, cam); }
    raf = requestAnimationFrame(frame);
  }
  function kick() { if (running && !raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function vis() { const on = !!host && document.visibilityState === 'visible' && host.offsetParent !== null; if (on && !running) { running = true; kick(); } else if (!on) { running = false; } }
  document.addEventListener('visibilitychange', vis);
  const visIv = setInterval(vis, 700);

  function mount(el) {
    if (!el) return;
    if (host === el && canvas.parentNode === el) { vis(); return; }
    host = el; el.appendChild(canvas);
    if (ro) ro.disconnect();
    if (window.ResizeObserver) { ro = new ResizeObserver(size); ro.observe(el); }
    size(); vis(); kick();
  }
  function unmount() { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); host = null; running = false; }
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); running = false; if (opt.onLost) opt.onLost(); });

  return {
    ok: true, canvas, mount, unmount, react, setWear, playRocket,
    talk(on) { talking = !!on; if (!on) talkT = 0; kick(); },
    setColor(c) { body.color.set(c); },
    get host() { return host; },
    dispose() { clearInterval(visIv); unmount(); renderer.dispose(); }
  };
}
