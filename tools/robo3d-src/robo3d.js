// Robo 3B — hafif, prosedürel (harici model dosyası yok) çizgi-film robotu.
// API: createRobo() -> {mount(el), unmount(), react(name), talk(on), setColor(hex), setWear({hat,eyes,pet}), dispose()}
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshToonMaterial, MeshBasicMaterial,
  CapsuleGeometry, SphereGeometry, CylinderGeometry, TorusGeometry, CircleGeometry, ConeGeometry, BoxGeometry, PlaneGeometry,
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
  const acc = { hat: null, eyes: null, pet: null };
  function setWear(w = {}) {
    for (const k of ['hat', 'eyes', 'pet']) {
      if (acc[k]) { acc[k].parent.remove(acc[k]); acc[k].material.map.dispose(); acc[k].material.dispose(); acc[k] = null; }
      const ch = w[k]; if (!ch) continue;
      const sp = emojiSprite(ch);
      if (k === 'hat') { sp.scale.set(0.95, 0.95, 1); sp.position.set(0, 1.2, 0.1); head.add(sp); }
      if (k === 'eyes') { sp.scale.set(0.95, 0.95, 1); sp.position.set(0, 0.56, 0.62); head.add(sp); }
      if (k === 'pet') { sp.scale.set(0.62, 0.62, 1); sp.position.set(0.88, 0.34, 0.35); root.add(sp); }
      acc[k] = sp;
    }
  }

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
  const DUR = { ok: 1.3, clap: 1.7, win: 2.8, no: 1.8, hint: 2.6, wave: 1.8, dance: 3.2, hop: 0.7 };
  let act = null, t0 = 0, talking = false, talkT = 0;
  let blinkAt = 2, blinkT = -1, lookX = 0, lookY = 0, lookTX = 0, lookTY = 0, lookAt = 1.5;
  function react(name) {
    if (!DUR[name]) return;
    act = name; t0 = clock;
    if (name === 'win' || name === 'clap' || name === 'dance') confetti();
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
      } else if (act === 'win' || act === 'dance') {
        const pj = (e % 0.9) / 0.9;
        y = 0.45 * bump(pj); sq = 1 + 0.07 * bump(pj);
        if (act === 'win') spin = e < 1.1 ? ease(e / 1.1) * TAU : 0;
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
    if (acc.pet) acc.pet.position.y = 0.38 + Math.abs(Math.sin(t * 3)) * 0.08;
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

  // ---------- çizim döngüsü ----------
  let host = null, raf = 0, last = 0, running = false, slow = 0, ro = null, w = 0, h = 0;
  function size() {
    if (!host) return;
    const r = host.getBoundingClientRect(); w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false); cam.aspect = w / h;
    // robotun tamamı (zıplama payıyla) görünsün
    const H = 3.75, dist = (H / 2) / Math.tan(cam.fov * Math.PI / 360) / Math.min(1, cam.aspect * 1.25);
    cam.position.set(0, 1.6, dist); cam.lookAt(0, 1.45, 0); cam.updateProjectionMatrix();
  }
  function frame(now) {
    raf = 0; if (!running) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now;
    // yavaş cihaz: çözünürlüğü düşür
    if (dt > 0.034) { if (++slow > 40 && dpr > 1) { dpr = 1; renderer.setPixelRatio(1); size(); } } else slow = Math.max(0, slow - 1);
    pose(dt); renderer.render(scene, cam);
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
    ok: true, canvas, mount, unmount, react, setWear,
    talk(on) { talking = !!on; if (!on) talkT = 0; kick(); },
    setColor(c) { body.color.set(c); },
    get host() { return host; },
    dispose() { clearInterval(visIv); unmount(); renderer.dispose(); }
  };
}
