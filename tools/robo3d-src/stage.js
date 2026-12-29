// Robo Sahnesi — Buddy tarzı tam ekran 3B ders sahnesi (prototip)
// Karakter: RobotExpressive (Tomás Laulhé / Quaternius, CC0 1.0)
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, MeshStandardMaterial, MeshBasicMaterial, MeshPhysicalMaterial,
  SphereGeometry, CylinderGeometry, TorusGeometry, CircleGeometry, PlaneGeometry, LatheGeometry, Vector2, Vector3,
  HemisphereLight, DirectionalLight, Color, AnimationMixer, LoopOnce, LoopRepeat, PMREMGenerator, SRGBColorSpace,
  ACESFilmicToneMapping, CanvasTexture, BackSide, Raycaster, InstancedMesh, Object3D, DoubleSide, BufferAttribute
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
const ease = p => p <= 0 ? 0 : p >= 1 ? 1 : p * p * (3 - 2 * p);
const back = p => { const c = 1.7; p = Math.min(1, Math.max(0, p)); return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };

export async function createStage(el, opt = {}) {
  const renderer = new WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
  let dpr = Math.min(window.devicePixelRatio || 1, opt.maxDpr || 2);
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  el.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:manipulation';

  const scene = new Scene();
  const pm = new PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new PerspectiveCamera(34, 1, 0.1, 200);

  // --- gökyüzü kubbesi (dikey renk geçişi) ---
  const skyG = new SphereGeometry(80, 32, 16);
  const cols = []; const pos = skyG.attributes.position; const top = new Color(opt.skyTop || '#5ab8ff'), mid = new Color(opt.skyMid || '#bfe6ff'), bot = new Color(opt.skyBot || '#ffe9c7');
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 80; const c = y > 0 ? mid.clone().lerp(top, Math.pow(y, 0.7)) : mid.clone().lerp(bot, Math.min(1, -y * 3)); cols.push(c.r, c.g, c.b); }
  skyG.setAttribute('color', new BufferAttribute(new Float32Array(cols), 3));
  scene.add(new Mesh(skyG, new MeshBasicMaterial({ vertexColors: true, side: BackSide, depthWrite: false })));

  scene.add(new HemisphereLight('#ffffff', '#c9b18a', 0.9));
  const sun = new DirectionalLight('#fff3df', 2.2); sun.position.set(4, 8, 6); scene.add(sun);

  // --- ada sahnesi ---
  const world = new Group(); scene.add(world);
  const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12; pts.push(new Vector2(4.2 * Math.sin(a * Math.PI / 2) + 0.01, -0.5 + 0.5 * Math.cos(a * Math.PI / 2) * (1 - a * 0.2))); }
  const islandTop = new Mesh(new CylinderGeometry(4.3, 4.6, 0.5, 64), new MeshStandardMaterial({ color: '#7ed36f', roughness: 0.8 }));
  islandTop.position.y = -0.25; world.add(islandTop);
  const sand = new Mesh(new CylinderGeometry(4.65, 4.1, 0.9, 64), new MeshStandardMaterial({ color: '#f3cf86', roughness: 0.9 }));
  sand.position.y = -0.85; world.add(sand);
  const water = new Mesh(new CircleGeometry(60, 64), new MeshStandardMaterial({ color: '#3aa7f0', roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.05; world.add(water);
  const rings = []; for (let i = 0; i < 3; i++) { const r = new Mesh(new TorusGeometry(4.9 + i * 0.6, 0.04, 6, 80), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.5 })); r.rotation.x = Math.PI / 2; r.position.y = -1.02; world.add(r); rings.push(r); }
  const shadow = new Mesh(new CircleGeometry(0.9, 32), new MeshBasicMaterial({ color: '#1d4d1a', transparent: true, opacity: 0.25, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.011; world.add(shadow);
  // palmiyeler ve çiçekler
  const palm = (x, z, s) => {
    const g = new Group(); g.position.set(x, 0, z); g.scale.setScalar(s); world.add(g);
    for (let i = 0; i < 6; i++) { const seg = new Mesh(new CylinderGeometry(0.12 - i * 0.008, 0.14 - i * 0.008, 0.45, 10), new MeshStandardMaterial({ color: i % 2 ? '#a0703f' : '#8b5e34', roughness: 0.9 })); seg.position.set(Math.sin(i * 0.25) * 0.25, 0.22 + i * 0.42, 0); seg.rotation.z = -0.12; g.add(seg); }
    const crown = new Group(); crown.position.set(0.42, 2.7, 0); g.add(crown);
    for (let i = 0; i < 7; i++) { const lf = new Mesh(new SphereGeometry(0.5, 16, 8), new MeshStandardMaterial({ color: i % 2 ? '#3cb85a' : '#2fa04c', roughness: 0.7 })); lf.scale.set(1.6, 0.12, 0.45); const a = i / 7 * TAU; lf.position.set(Math.cos(a) * 0.75, -0.15, Math.sin(a) * 0.75); lf.rotation.y = -a; lf.rotation.z = -0.45; crown.add(lf); }
    return crown;
  };
  const crowns = [palm(-3.1, -1.6, 1.0), palm(3.3, -2.0, 0.85)];
  const flower = (x, z, c) => { const g = new Group(); g.position.set(x, 0, z); world.add(g); const st = new Mesh(new CylinderGeometry(0.03, 0.03, 0.35, 6), new MeshStandardMaterial({ color: '#2f9e4a' })); st.position.y = 0.17; g.add(st); for (let i = 0; i < 5; i++) { const p = new Mesh(new SphereGeometry(0.09, 10, 8), new MeshStandardMaterial({ color: c, roughness: 0.5 })); const a = i / 5 * TAU; p.position.set(Math.cos(a) * 0.1, 0.38, Math.sin(a) * 0.1); g.add(p); } const ce = new Mesh(new SphereGeometry(0.07, 10, 8), new MeshStandardMaterial({ color: '#ffd23f' })); ce.position.y = 0.39; g.add(ce); };
  [[-1.9, 1.4, '#ff7eb6'], [-2.4, 0.6, '#ffffff'], [2.1, 1.2, '#ff5a4e'], [2.6, 0.4, '#a77bff'], [1.6, 2.1, '#ffd23f'], [-1.2, 2.3, '#4aa3ff']].forEach(f => flower(...f));
  // bulutlar
  const clouds = []; for (let i = 0; i < 6; i++) { const c = new Group(); const m = new MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#ffffff', emissiveIntensity: 0.35 }); [[0, 0, 1], [0.9, -0.1, 0.8], [-0.9, -0.15, 0.75], [0.4, 0.4, 0.7]].forEach(([x, y, r]) => { const b = new Mesh(new SphereGeometry(r, 16, 12), m); b.position.set(x, y, 0); c.add(b); }); c.position.set(-25 + i * 10, 7 + (i % 3) * 2.2, -22 - (i % 2) * 8); c.scale.setScalar(1 + (i % 3) * 0.3); scene.add(c); clouds.push(c); }
  // süzülen ışık tozları
  const N = 40, motes = new InstancedMesh(new SphereGeometry(0.05, 8, 6), new MeshBasicMaterial({ color: '#fff7c2', transparent: true, opacity: 0.8 }), N);
  const mp = []; const d0 = new Object3D(); for (let i = 0; i < N; i++) mp.push([(Math.random() - .5) * 9, Math.random() * 4, (Math.random() - .5) * 5, Math.random() * TAU]);
  scene.add(motes);

  // --- karakter ---
  const gltf = await new GLTFLoader().loadAsync(opt.model || 'robot.glb');
  const robot = gltf.scene; robot.scale.setScalar(0.62); world.add(robot);
  robot.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material && o.material.name === 'Main') { o.material = o.material.clone(); o.material.color.set(opt.color || '#4aa3ff'); o.material.roughness = 0.35; o.material.metalness = 0.15; } } });
  let face = null; robot.traverse(o => { if (o.morphTargetDictionary && o.morphTargetDictionary.Surprised !== undefined) face = o; });
  const mixer = new AnimationMixer(robot);
  const clips = {}; gltf.animations.forEach(c => clips[c.name] = mixer.clipAction(c));
  let base = clips.Idle; base.play();
  let cur = base;
  function fade(to, t = 0.3) { if (cur === to) return; to.reset().setEffectiveWeight(1).fadeIn(t).play(); cur.fadeOut(t); cur = to; }
  function play(name, { loop = false, after = 'Idle' } = {}) {
    const a = clips[name]; if (!a) return Promise.resolve();
    a.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1); a.clampWhenFinished = !loop;
    fade(a, 0.25);
    if (loop) return Promise.resolve();
    return new Promise(res => { const f = e => { if (e.action === a) { mixer.removeEventListener('finished', f); if (after) fade(clips[after], 0.35); res(); } }; mixer.addEventListener('finished', f); });
  }
  // ifade (morph): Angry, Surprised, Sad
  const mood = { Surprised: 0, Sad: 0, Angry: 0 }, moodT = { Surprised: 0, Sad: 0, Angry: 0 };
  function setMood(m, v = 1) { for (const k in moodT) moodT[k] = 0; if (m) moodT[m] = v; }
  let talking = false, talkT = 0;
  // bakış: kafa kemiği
  let headBone = null; robot.traverse(o => { if (o.isBone && o.name === 'Head') headBone = o; });
  let lookTarget = new Vector3(0, 1.5, 6);

  // --- kart (kelime) ---
  const cards = [];
  function cardTexture({ emoji, word, sub, color = '#ffffff' }) {
    const W = 512, H = 640, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const r = 56; g.fillStyle = color; g.beginPath(); g.roundRect(8, 8, W - 16, H - 16, r); g.fill();
    g.lineWidth = 10; g.strokeStyle = '#ffffff'; g.stroke();
    const gr = g.createLinearGradient(0, 0, 0, H * 0.62); gr.addColorStop(0, '#eaf6ff'); gr.addColorStop(1, '#cfeaff'); g.fillStyle = gr; g.beginPath(); g.roundRect(36, 36, W - 72, H * 0.58, 40); g.fill();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `260px "Noto Color Emoji","Apple Color Emoji","Segoe UI Emoji",sans-serif`; g.fillText(emoji || '❓', W / 2, 36 + H * 0.29 + 10);
    if (word) { g.fillStyle = '#16212e'; g.font = `800 ${word.length > 10 ? 64 : 84}px "Baloo 2","Nunito",sans-serif`; g.fillText(word, W / 2, H * 0.77); }
    if (sub) { g.fillStyle = '#5b6b80'; g.font = `700 40px "Nunito",sans-serif`; g.fillText(sub, W / 2, H * 0.88); }
    const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function showCard(o) {
    const geo = new RoundedBoxGeometry(1.6, 2.0, 0.08, 4, 0.12);
    const front = new MeshStandardMaterial({ map: cardTexture(o), roughness: 0.35 });
    const side = new MeshStandardMaterial({ color: o.edge || '#ffd23f', roughness: 0.4 });
    const m = new Mesh(geo, [side, side, side, side, front, side]);
    m.position.set(o.x ?? 1.6, o.y ?? 1.6, o.z ?? 0.6); m.userData = { born: clock, from: new Vector3((o.x ?? 1.6) + 3, 4, -2), to: m.position.clone(), id: o.id, rot: o.rot ?? -0.25, s: o.s ?? 1 };
    m.scale.setScalar(0.001); scene.add(m); cards.push(m); return m;
  }
  function clearCards() { const now = clock; cards.forEach(c => { c.userData.die = now; }); }
  function flashCard(id, ok) { const c = cards.find(x => x.userData.id === id); if (c) { c.userData.flash = clock; c.userData.ok = ok; } }

  // konfeti
  const CN = 90, conf = new InstancedMesh(new PlaneGeometry(0.08, 0.13), new MeshBasicMaterial({ side: DoubleSide }), CN); conf.visible = false; scene.add(conf);
  const cc = ['#ff5a4e', '#ffc233', '#2ec4a0', '#4aa3ff', '#ff7eb6', '#a77bff']; const tmp = new Color(); const parts = [];
  for (let i = 0; i < CN; i++) { conf.setColorAt(i, tmp.set(cc[i % cc.length])); parts.push({ p: [0, 0, 0], v: [0, 0, 0], r: [0, 0], w: [0, 0] }); }
  let confT = -1;
  function confetti() { confT = 0; conf.visible = true; parts.forEach(q => { q.p = [(Math.random() - .5), 2.4, 0.5]; const a = Math.random() * TAU, s = 1.5 + Math.random() * 2.5; q.v = [Math.cos(a) * s, 3.5 + Math.random() * 3, Math.sin(a) * s * .6 + 1]; q.r = [Math.random() * TAU, Math.random() * TAU]; q.w = [(Math.random() - .5) * 14, (Math.random() - .5) * 14]; }); }

  // dokunma: kart seçimi
  const ray = new Raycaster(), ndc = new Vector2();
  renderer.domElement.addEventListener('pointerdown', e => {
    if (!opt.onCard) return; const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, cam);
    const hit = ray.intersectObjects(cards.filter(c => !c.userData.die), false)[0]; if (hit) opt.onCard(hit.object.userData.id, hit.object);
  });

  // --- kamera, boyut ---
  let W = 1, H = 1, camZoom = 0;
  function size() { const r = el.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); }
  new ResizeObserver(size).observe(el); size();

  let clock = 0, last = 0, slow = 0;
  function frame(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; clock += dt;
    if (dt > 0.036) { if (++slow > 50 && dpr > 1) { dpr = Math.max(1, dpr - 0.5); renderer.setPixelRatio(dpr); size(); slow = 0; } } else slow = Math.max(0, slow - 1);
    mixer.update(dt);
    // ifade ve konuşma
    for (const k in mood) mood[k] += (moodT[k] - mood[k]) * Math.min(1, dt * 8);
    if (face) { const d = face.morphTargetDictionary, inf = face.morphTargetInfluences; let s = mood.Surprised; if (talking) { talkT += dt; s = Math.max(s, (0.25 + 0.55 * Math.abs(Math.sin(talkT * 13))) * (0.65 + 0.35 * Math.sin(talkT * 4.1))); } inf[d.Surprised] = s; inf[d.Sad] = mood.Sad; inf[d.Angry] = mood.Angry; }
    if (headBone && talking) headBone.rotation.x += Math.sin(talkT * 7) * 0.04;
    // kamera: hafif nefes alan, karaktere odaklı
    const portrait = H > W;
    const tz = (portrait ? 11.5 : 8.2) - camZoom, ty = portrait ? 2.2 : 1.9;
    cam.position.set(Math.sin(clock * 0.15) * 0.35 + (portrait ? 0 : 0.6), ty + Math.sin(clock * 0.21) * 0.08, tz);
    cam.lookAt(portrait ? 0 : 0.6, portrait ? 1.6 : 1.25, 0);
    // dünya animasyonu
    rings.forEach((r, i) => { const k = (clock * 0.25 + i / 3) % 1; r.scale.setScalar(1 + k * 0.35); r.material.opacity = 0.5 * (1 - k); });
    crowns.forEach((c, i) => { c.rotation.z = Math.sin(clock * 1.2 + i) * 0.05; c.rotation.x = Math.sin(clock * 0.9 + i) * 0.04; });
    clouds.forEach((c, i) => { c.position.x += dt * (0.3 + i * 0.05); if (c.position.x > 32) c.position.x = -32; });
    for (let i = 0; i < N; i++) { const m = mp[i]; d0.position.set(m[0] + Math.sin(clock * 0.4 + m[3]) * 0.3, (m[1] + clock * 0.15) % 4, m[2]); d0.scale.setScalar(0.6 + 0.4 * Math.sin(clock * 2 + m[3])); d0.updateMatrix(); motes.setMatrixAt(i, d0.matrix); }
    motes.instanceMatrix.needsUpdate = true;
    // kartlar
    for (let i = cards.length - 1; i >= 0; i--) {
      const c = cards[i], u = c.userData, e = clock - u.born;
      const k = back(e / 0.6);
      c.position.lerpVectors(u.from, u.to, ease(Math.min(1, e / 0.6)));
      c.position.y += Math.sin(clock * 1.6 + i) * 0.04;
      c.rotation.set(Math.sin(clock * 1.1 + i) * 0.04, u.rot + Math.sin(clock * 0.8 + i) * 0.06 + (1 - ease(Math.min(1, e / 0.6))) * 2.5, 0);
      let s = u.s * Math.max(0.001, k);
      if (u.flash) { const f = clock - u.flash; if (u.ok) s *= 1 + 0.15 * Math.sin(Math.min(1, f / 0.4) * Math.PI); else c.position.x += Math.sin(f * 40) * 0.05 * Math.max(0, 1 - f / 0.5); }
      if (u.die) { const f = (clock - u.die) / 0.35; s *= Math.max(0.001, 1 - ease(f)); c.position.y += f * 0.6; if (f >= 1) { scene.remove(c); c.geometry.dispose(); cards.splice(i, 1); continue; } }
      c.scale.setScalar(s);
    }
    if (confT >= 0) { confT += dt; parts.forEach((q, i) => { q.v[1] -= 7 * dt; q.p[0] += q.v[0] * dt; q.p[1] += q.v[1] * dt; q.p[2] += q.v[2] * dt; q.r[0] += q.w[0] * dt; q.r[1] += q.w[1] * dt; d0.position.set(...q.p); d0.rotation.set(q.r[0], q.r[1], 0); d0.scale.setScalar(1); d0.updateMatrix(); conf.setMatrixAt(i, d0.matrix); }); conf.instanceMatrix.needsUpdate = true; if (confT > 2.6) { confT = -1; conf.visible = false; } }
    renderer.render(scene, cam);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return {
    play, setMood, confetti, showCard, clearCards, flashCard,
    talk(v) { talking = !!v; if (!v) talkT = 0; },
    zoom(z) { camZoom = z; },
    robotTo(x) { robot.position.x = x; shadow.position.x = x; },
    get clock() { return clock; }
  };
}
